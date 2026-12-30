import { sql, type SQL } from 'drizzle-orm';
import type { Autor, Dados, Escrita, Leitura } from './comunidade-base';
import { bordaSql, comBorda } from './borda';
import { lerRegras, limiteChat } from './chat-regras';
import { acertarXp } from './moderacao';
import { autorPermitido, equipeAtiva, exigirModeracao, loteAtomico, type Db, type Usuario } from './permissoes';
import { ErroApi, identificador, texto } from './validacao';

export const LUGARES = ['chat', 'sala', 'clube', 'episodio', 'mural', 'publicacao', 'resposta', 'privada'] as const;
export type Lugar = typeof LUGARES[number];
export type AutorEquipe = Autor & { papel: string; suspenso: boolean };
export type Mensagem = {
 lugar: Lugar; id: string; criadoEm: number; corpo: string; oculto: boolean; grupo: string; denuncias: string[]; autor: AutorEquipe;
 titulo?: string; tituloId?: string; numero?: number; dono?: string; imagemId?: string; convite?: boolean; spoiler?: boolean;
};
type Bruta = Omit<Mensagem, 'autor' | 'denuncias' | 'oculto'> & { autor: string; denuncias: string; extra: string; oculto: number };
type Fonte = { nome: string; tabela: SQL; grupo: SQL; extra: SQL; junta: SQL; busca: SQL; /** Some da tela e pode voltar; os outros são apagados de verdade. */ volta: boolean };

const nada = sql``, corpo = sql`m.corpo`, seguro = (coluna: SQL) => sql`case when instr(${coluna},'@')>0 then 'Membro Yokira' else ${coluna} end`;
const FONTES: Record<Lugar, Fonte> = {
 chat: { nome: 'Chat global', tabela: sql`chat_mensagens`, grupo: sql`'global'`, extra: sql`json_object('imagemId',m.imagem_id,'convite',m.sala_id is not null)`, junta: nada, busca: corpo, volta: true },
 sala: { nome: 'Sala', tabela: sql`sala_mensagens`, grupo: sql`m.sala_id`, extra: sql`json_object('tituloId',l.titulo_id)`, junta: sql`left join salas l on l.id=m.sala_id`, busca: corpo, volta: true },
 clube: { nome: 'Clube', tabela: sql`clube_mensagens`, grupo: sql`m.titulo_id`, extra: sql`json_object('tituloId',m.titulo_id)`, junta: nada, busca: corpo, volta: false },
 episodio: { nome: 'Episódio', tabela: sql`comentarios_episodio`, grupo: sql`m.episodio_id`, extra: sql`json_object('tituloId',l.titulo_id,'numero',l.numero,'spoiler',m.spoiler=1)`, junta: sql`left join episodios l on l.id=m.episodio_id`, busca: corpo, volta: false },
 mural: { nome: 'Mural', tabela: sql`recados`, grupo: sql`m.alvo_id`, extra: sql`json_object('dono',${seguro(sql`l.nome`)})`, junta: sql`left join usuarios l on l.id=m.alvo_id`, busca: corpo, volta: false },
 publicacao: { nome: 'Fórum', tabela: sql`publicacoes`, grupo: sql`m.id`, extra: sql`json_object('titulo',m.titulo)`, junta: nada, busca: sql`(m.titulo||' '||m.corpo)`, volta: true },
 privada: { nome: 'Conversa privada', tabela: sql`mensagens_privadas`, grupo: sql`m.id`, extra: sql`json_object('dono',${seguro(sql`l.nome`)})`, junta: sql`left join usuarios l on l.id=m.para_id`, busca: corpo, volta: false },
 resposta: { nome: 'Fórum', tabela: sql`respostas`, grupo: sql`m.publicacao_id`, extra: sql`json_object('titulo',l.titulo)`, junta: sql`left join publicacoes l on l.id=m.publicacao_id`, busca: corpo, volta: true },
};
const doForum = (lugar: Lugar): lugar is 'publicacao' | 'resposta' => lugar === 'publicacao' || lugar === 'resposta';
const oculta = (lugar: Lugar) => FONTES[lugar].volta ? sql`m.oculto` : sql`0`;
function lugarValido(valor: unknown): Lugar {
 if (!LUGARES.includes(valor as Lugar)) throw new ErroApi('Esse lugar não existe.');
 return valor as Lugar;
}
function selecionar(lugar: Lugar, onde: SQL, ordem: SQL, limite: number, curto: boolean) {
 const f = FONTES[lugar];
 return sql`select ${lugar} lugar,m.id,m.criado_em criadoEm,${curto ? sql`substr(m.corpo,1,240)` : corpo} corpo,${oculta(lugar)} oculto,${f.grupo} grupo,${f.extra} extra,
  (select json_group_array(d.motivo) from denuncias d where d.resolvida=0 and d.alvo_tipo=${lugar} and d.alvo_id=m.id) denuncias,
  json_object('id',u.id,'nome',${seguro(sql`u.nome`)},'handle',coalesce(p.handle,''),'avatar',coalesce(p.avatar,''),'nivel',cast(max(0,u.xp)/100 as integer)+1,'papel',u.papel,'suspenso',u.suspenso=1,'borda',${bordaSql(sql`u.id`)}) autor
  from ${f.tabela} m join usuarios u on u.id=m.autor_id left join perfis_sociais p on p.usuario_id=u.id ${f.junta}
  where ${onde} order by ${ordem} limit ${limite}`;
}
function montar({ extra, ...l }: Bruta): Mensagem {
 const limpo = Object.fromEntries(Object.entries(JSON.parse(extra) as Record<string, unknown>).filter(([, v]) => v !== null && v !== 0));
 const autor = comBorda(JSON.parse(l.autor) as AutorEquipe & { suspenso: unknown; borda?: unknown });
 return { ...l, ...limpo, oculto: !!l.oculto, denuncias: JSON.parse(l.denuncias) as string[], autor: { ...autor, suspenso: !!autor.suspenso } };
}
const RECENTE = sql`m.criado_em desc,m.id desc`, ANTIGA = sql`m.criado_em,m.id`;
const cursor = (m?: Mensagem) => m ? `${m.criadoEm}:${m.id}` : null;
function aposCursor(valor: string | null, sentido: 'antes' | 'depois', inclusive = false) {
 if (!valor) return sql`1=1`;
 const corte = valor.indexOf(':'), em = Number(valor.slice(0, corte)), id = valor.slice(corte + 1);
 if (corte < 1 || !Number.isSafeInteger(em) || !id || id.length > 160) throw new ErroApi('Não deu para continuar a lista. Atualize e tente de novo.');
 if (sentido === 'antes') return sql`m.criado_em<=${em} and (m.criado_em<${em} or m.id${inclusive ? sql`<=` : sql`<`}${id})`;
 return sql`m.criado_em>=${em} and (m.criado_em>${em} or m.id>${id})`;
}
/** O que já passou da duração do chat não existe para ninguém, nem para a equipe. */
const vigente = async (db: Db, lugares: Lugar[]) => {
 const limite = lugares.includes('chat') ? limiteChat(await lerRegras(db)) : 0;
 // Conversa privada é privada: a equipe só alcança a mensagem que foi denunciada.
 return (lugar: Lugar) => lugar === 'privada' ? sql`m.id in (select alvo_id from denuncias where alvo_tipo='privada')` : lugar === 'chat' && limite ? sql`m.criado_em>=${limite}` : sql`1=1`;
};
type Filtro = { lugar?: string | null; pessoa?: string | null; busca?: string | null; denuncia?: boolean; cursor?: string | null; limite?: number };
export async function listarMensagens(db: Db, filtro: Filtro) {
 const pedido = filtro.lugar === 'forum' ? ['publicacao', 'resposta'] as Lugar[] : filtro.lugar ? [lugarValido(filtro.lugar)] : [...LUGARES];
 const lugares = pedido;
 const limite = filtro.limite || 30, termo = texto(filtro.busca || '', 'Busca', 0, 80).toLowerCase(), pessoa = filtro.pessoa ? identificador(filtro.pessoa) : '';
 const noPrazo = await vigente(db, lugares), depois = aposCursor(filtro.cursor || null, 'antes');
 const partes = await Promise.all(lugares.map(lugar => db.all<Bruta>(selecionar(lugar, sql`${noPrazo(lugar)} and ${depois}
  ${pessoa ? sql`and m.autor_id=${pessoa}` : nada}
  ${termo ? sql`and (instr(lower(${FONTES[lugar].busca}),${termo})>0 or (instr(u.nome,'@')=0 and instr(lower(u.nome),${termo})>0) or instr(coalesce(p.handle,''),${termo.replace(/^@/, '')})>0)` : nada}
  ${filtro.denuncia ? sql`and m.id in (select alvo_id from denuncias where resolvida=0 and alvo_tipo=${lugar})` : nada}`, RECENTE, limite + 1, true))));
 const todas = partes.flat().map(montar).sort((a, b) => b.criadoEm - a.criadoEm || (a.id < b.id ? 1 : -1)), mensagens = todas.slice(0, limite);
 return { mensagens, proximo: todas.length > limite ? cursor(mensagens.at(-1)) : null };
}
const lerLista: Leitura = async (db, usuario, q) => {
 exigirModeracao(usuario!);
 return listarMensagens(db, { lugar: q.get('lugar'), pessoa: q.get('pessoa'), busca: q.get('busca'), denuncia: q.get('denuncia') === '1', cursor: q.get('cursor') });
};
/** A conversa inteira de um lugar: abre em volta de uma mensagem e cresce para os dois lados. */
const lerConversa: Leitura = async (db, usuario, q) => {
 exigirModeracao(usuario!);
 const lugar = lugarValido(q.get('lugar')), id = identificador(q.get('id')), noPrazo = await vigente(db, [lugar]);
 const [alvo] = (await db.all<Bruta>(selecionar(lugar, sql`m.id=${id} and ${noPrazo(lugar)}`, RECENTE, 1, false))).map(montar);
 if (!alvo) throw new ErroApi('Essa mensagem já não existe.', 404);
 // No fórum, a publicação fica no alto e a conversa são as respostas.
 const fio: Lugar = lugar === 'publicacao' ? 'resposta' : lugar, noGrupo = fio === 'chat' ? sql`1=1` : sql`${FONTES[fio].grupo}=${alvo.grupo}`;
 const pagina = async (sentido: 'antes' | 'depois', de: string | null, limite: number, inclusive = false) => {
  const linhas = (await db.all<Bruta>(selecionar(fio, sql`${noPrazo(fio)} and ${noGrupo} and ${aposCursor(de, sentido, inclusive)}`, sentido === 'antes' ? RECENTE : ANTIGA, limite + 1, false))).map(montar);
  const itens = linhas.slice(0, limite), mais = linhas.length > limite ? cursor(itens.at(-1)) : null;
  return { itens: sentido === 'antes' ? itens.reverse() : itens, mais };
 };
 const sentido = q.get('sentido'), de = q.get('cursor');
 if (sentido === 'antes' || sentido === 'depois') {
  const p = await pagina(sentido, de, 30);
  return { mensagens: p.itens, [sentido]: p.mais };
 }
 if (lugar === 'publicacao') { const p = await pagina('depois', null, 40); return { cabeca: alvo, mensagens: p.itens, antes: null, depois: p.mais }; }
 const [antes, depois, cabeca] = await Promise.all([pagina('antes', cursor(alvo), 20, true), pagina('depois', cursor(alvo), 20),
  lugar === 'resposta' ? db.all<Bruta>(selecionar('publicacao', sql`m.id=${alvo.grupo}`, RECENTE, 1, false)) : []]);
 return { cabeca: cabeca[0] ? montar(cabeca[0]) : null, mensagens: [...antes.itens, ...depois.itens], antes: antes.mais, depois: depois.mais };
};
const listaIds = (ids: string[]) => sql.join(ids.map(id => sql`${id}`), sql`,`);
function itensPedidos(valor: unknown) {
 if (!Array.isArray(valor) || !valor.length || valor.length > 50) throw new ErroApi('Escolha de 1 a 50 mensagens.');
 const grupos = new Map<Lugar, Set<string>>();
 for (const item of valor as Dados[]) { const lugar = lugarValido(item?.lugar); grupos.set(lugar, (grupos.get(lugar) || new Set()).add(identificador(item.id))); }
 return [...grupos].map(([lugar, ids]) => ({ lugar, ids: [...ids] }));
}
/** O registro sai na mesma transação e antes da remoção, para guardar um trecho do que foi escrito. */
function anotar(usuario: Usuario, lugar: Lugar, onde: SQL, acao: string, motivo: string) {
 return sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em)
  select lower(hex(randomblob(16))),${usuario.id},${acao},'usuario',m.autor_id,
  ${FONTES[lugar].nome}||': “'||case when trim(m.corpo)='' then 'foto ou convite' else substr(m.corpo,1,160) end||'”'||${motivo ? ` ${motivo}` : ''},${Date.now()} from ${FONTES[lugar].tabela} m where ${onde}`;
}
async function mexer(db: Db, usuario: Usuario, p: Dados, apagar: boolean) {
 exigirModeracao(usuario);
 const grupos = itensPedidos(p.itens), motivo = texto(p.motivo ?? '', 'Motivo', 0, 300);
 if (!apagar && grupos.some(g => !FONTES[g.lugar].volta)) throw new ErroApi('Esta mensagem foi apagada de vez e não volta.');
 const comandos = grupos.flatMap(({ lugar, ids }) => {
  const { tabela, volta } = FONTES[lugar];
  const onde = sql`${lugar === 'privada' ? sql`m.id in (select alvo_id from denuncias where alvo_tipo='privada') and ` : nada}m.id in (${listaIds(ids)}) and m.autor_id in (${autorPermitido(usuario.id)}) ${volta ? sql`and m.oculto=${apagar ? 0 : 1}` : nada}`;
  const escolha = sql`id in (select m.id from ${tabela} m where ${onde})`;
  return [doForum(lugar) ? acertarXp(tabela, onde, apagar) : sql`select 1`, anotar(usuario, lugar, onde, apagar ? 'apagar-mensagem' : 'restaurar-mensagem', motivo),
   volta ? sql`update ${tabela} set oculto=${apagar ? 1 : 0} where ${escolha} returning id` : sql`delete from ${tabela} where ${escolha} returning id`];
 });
 const feitos = (await loteAtomico(db, comandos)).filter((_, i) => i % 3 === 2).flatMap(r => (r.results as { id: string }[]).map(l => l.id));
 if (!feitos.length) throw new ErroApi(apagar ? 'Nada foi apagado: a mensagem já saiu ou é de alguém da equipe.' : 'Não deu para trazer esta mensagem de volta.', 403);
 return { ok: true, feitos, recusados: grupos.reduce((n, g) => n + g.ids.length, 0) - feitos.length };
}
/** Ações da equipe. Quem não é da equipe recebe a mesma resposta de uma ação que não existe. */
export const leiturasEquipe: Record<string, Leitura> = { conversas: lerLista, conversa: lerConversa };
export const escritasEquipe: Record<string, Escrita> = {
 'conversas-apagar': (db, usuario, p) => mexer(db, usuario, p, true),
 'conversas-restaurar': (db, usuario, p) => mexer(db, usuario, p, false),
};
/** Ações abertas a visitantes ou membros. */
export const leituras: Record<string, Leitura> = {};
export const escritas: Record<string, Escrita> = {};
