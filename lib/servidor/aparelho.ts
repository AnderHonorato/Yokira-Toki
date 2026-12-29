import { sql } from 'drizzle-orm';
import * as plataforma from 'cloudflare:workers';
import { entrar, preparar, type Escrita, type Leitura } from './comunidade-base';
import { obterAcervo } from './catalogo-administrativo';
import { loteAtomico, type Db } from './permissoes';
import { ErroApi, texto } from './validacao';

/** Chave que identifica o Yōkira nos serviços de aviso dos navegadores. Fica só no servidor. */
type Chave = { x: string; y: string; d: string };
const chave = (): Chave | null => { try { const c = JSON.parse(String((plataforma.env as unknown as Record<string, unknown>).AVISOS_CHAVE || 'null')) as Chave | null; return c?.x && c.y && c.d ? c : null; } catch { return null; } };
const b64 = (b: ArrayBuffer | Uint8Array | string) => btoa(typeof b === 'string' ? b : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
/** Só os serviços oficiais dos navegadores: o servidor nunca chama um endereço qualquer. */
const SERVICOS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/];
function enderecoValido(valor: unknown) {
 const e = texto(valor, 'Aparelho', 20, 1000);
 try { const u = new URL(e); if (u.protocol === 'https:' && !u.port && !u.username && SERVICOS.some(s => s.test(u.hostname))) return e; } catch { /* Cai no erro abaixo. */ }
 throw new ErroApi('Este navegador não aceita avisos do Yōkira.');
}
async function assinatura(c: Chave, origem: string) {
 const k = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: c.x, y: c.y, d: c.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
 const corpo = `${b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))}.${b64(JSON.stringify({ aud: origem, exp: Math.floor(Date.now() / 1000) + 43200, sub: 'https://yokira.yokira.workers.dev' }))}`;
 return `${corpo}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, new TextEncoder().encode(corpo)))}`;
}
/** O toque vai vazio: o aparelho busca o texto direto no Yōkira, e nada pessoal passa pelo serviço do navegador. */
async function tocar(db: Db, enderecos: string[]) {
 const c = chave(); if (!c || !enderecos.length) return;
 const publica = b64(new Uint8Array([4, ...deB64(c.x), ...deB64(c.y)])), assinaturas = new Map<string, Promise<string>>(), mortos: string[] = [];
 await Promise.allSettled(enderecos.slice(0, 40).map(async e => {
  const origem = new URL(e).origin; if (!assinaturas.has(origem)) assinaturas.set(origem, assinatura(c, origem));
  const r = await fetch(e, { method: 'POST', redirect: 'manual', headers: { TTL: '86400', Urgency: 'normal', Authorization: `vapid t=${await assinaturas.get(origem)}, k=${publica}`, 'Content-Length': '0' } });
  if (r.status === 404 || r.status === 410) mortos.push(e);
 }));
 if (mortos.length) await loteAtomico(db, mortos.map(e => sql`delete from aparelhos_aviso where endereco=${e}`));
}
const AVISAM = new Set(['privada-enviar', 'responder', 'recado', 'amizade', 'chat-global-enviar', 'comentar-episodio', 'playlist', 'sala-convidar', 'comunicado']);
/** Depois de uma ação que avisa alguém, toca o aparelho de quem recebeu e não está com o site aberto. */
export function avisarAparelhos(db: Db, autor: string, acao: string, inicio: number) {
 if (!AVISAM.has(acao) || !chave()) return;
 const tarefa = db.all<{ endereco: string }>(sql`select a.endereco from aparelhos_aviso a where a.usuario_id<>${autor} and a.usuario_id in (
   select usuario_id from avisos where autor_id=${autor} and criado_em>=${inicio} union select usuario_id from notificacoes_sociais where autor_id=${autor} and criado_em>=${inicio}
   union select para_id from mensagens_privadas where autor_id=${autor} and criado_em>=${inicio})
  and not exists(select 1 from presenca_viva v where v.usuario_id=a.usuario_id and v.em>${Date.now() - 60_000}) limit 40`).then(l => tocar(db, l.map(x => x.endereco))).catch(() => {});
 (plataforma as unknown as { waitUntil?: (p: Promise<unknown>) => void }).waitUntil?.(tarefa);
}
/** Toca os aparelhos destas pessoas agora. */
export async function tocarPessoas(db: Db, ids: string[]) {
 const linhas = await db.all<{ endereco: string }>(sql`select endereco from aparelhos_aviso where usuario_id in (${sql.join(ids.map(i => sql`${i}`), sql`,`)}) limit 40`);
 await tocar(db, linhas.map(l => l.endereco));
}
/** De tempos em tempos: toca quem salvou um anime que acabou de ganhar episódio. */
export async function avisarEpisodios(db: Db, agora: number, janela: number) {
 if (!chave()) return;
 const linhas = await db.all<{ endereco: string }>(sql`select distinct a.endereco from aparelhos_aviso a join (select usuario_id,titulo_id from lista union select usuario_id,titulo_id from favoritos) l on l.usuario_id=a.usuario_id
  join episodios e on e.titulo_id=l.titulo_id left join temporadas t on t.id=e.temporada_id
  where e.publicado=1 and e.arquivado=0 and e.video_url<>'' and (e.temporada_id is null or t.arquivado=0) and max(e.criado_em,coalesce(e.estreia_em,0))>${agora - janela} and max(e.criado_em,coalesce(e.estreia_em,0))<=${agora}
  and not exists(select 1 from catalogo_disponibilidade d where d.titulo_id=e.titulo_id and d.oculto=1) limit 40`);
 await tocar(db, linhas.map(l => l.endereco));
}
const lerChave: Leitura = async () => { const c = chave(); return { chave: c ? b64(new Uint8Array([4, ...deB64(c.x), ...deB64(c.y)])) : null }; };
/** O aparelho pergunta o que mostrar logo depois do toque. */
const ultimo: Leitura = async (db, visitante) => {
 const eu = entrar(visitante).id, desde = Date.now() - 3_600_000;
 const [l] = await db.all<{ tipo: string; titulo: string; descricao: string; destino: string }>(sql`select * from (
   select 'aviso' tipo,titulo,case when autor_id is null then descricao else (select case when instr(nome,'@')>0 then 'Alguém' else nome end from usuarios where id=autor_id)||' '||descricao end descricao,destino,criado_em em from avisos where usuario_id=${eu} and lida_em is null and apagada=0 and criado_em>${desde}
   union all select 'amizade',case tipo when 'pedido-amizade' then 'Pedido de amizade' else 'Amizade aceita' end,'Toque para ver quem é.','/?p=amizades',criado_em from notificacoes_sociais where usuario_id=${eu} and lida_em is null and apagada=0 and criado_em>${desde}
   union all select 'privada',(select case when instr(nome,'@')>0 then 'Um amigo' else nome end from usuarios where id=m.autor_id),'Mandou uma mensagem para você.','/?p=chat&com='||(select handle from perfis_sociais where usuario_id=m.autor_id),criado_em from mensagens_privadas m where para_id=${eu} and lida_em is null and criado_em>${desde}
  ) order by em desc limit 1`);
 if (l) return { aviso: { titulo: l.titulo, corpo: l.descricao, destino: l.destino } };
 const [e] = await db.all<{ tituloId: string; id: string; numero: number }>(sql`select e.titulo_id tituloId,e.id,e.numero from episodios e where e.publicado=1 and e.arquivado=0 and e.video_url<>'' and max(e.criado_em,coalesce(e.estreia_em,0)) between ${desde} and ${Date.now()}
  and e.titulo_id in (select titulo_id from lista where usuario_id=${eu} union select titulo_id from favoritos where usuario_id=${eu}) order by max(e.criado_em,coalesce(e.estreia_em,0)) desc limit 1`);
 const nome = e && (await obterAcervo(db)).catalogo.find(t => t.id === e.tituloId)?.nome;
 return { aviso: nome ? { titulo: `Episódio novo de ${nome}`, corpo: `O episódio ${e.numero} já está no ar.`, destino: `/?p=player&id=${e.tituloId}&episodio=${e.id}` } : null };
};
const ligar: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const e = enderecoValido(p.endereco);
 await loteAtomico(db, [sql`insert into aparelhos_aviso(endereco,usuario_id,criado_em) values(${e},${usuario.id},${Date.now()}) on conflict(endereco) do update set usuario_id=excluded.usuario_id,criado_em=excluded.criado_em`,
  sql`delete from aparelhos_aviso where usuario_id=${usuario.id} and endereco not in (select endereco from aparelhos_aviso where usuario_id=${usuario.id} order by criado_em desc limit 5)`]);
 return { ok: true };
};
const desligar: Escrita = async (db, usuario, p) => { await loteAtomico(db, [sql`delete from aparelhos_aviso where usuario_id=${usuario.id} and endereco=${texto(p.endereco, 'Aparelho', 1, 1000)}`]); return { ok: true }; };
export const leituras: Record<string, Leitura> = { 'aparelho-chave': lerChave, 'aparelho-aviso': ultimo };
export const escritas: Record<string, Escrita> = { 'aparelho-ligar': ligar, 'aparelho-desligar': desligar };
