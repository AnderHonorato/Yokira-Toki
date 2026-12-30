import { env } from 'cloudflare:workers';
import { sql, type SQL } from 'drizzle-orm';
import { exibicoes, type Horario } from '../agenda';
import { obterAcervo } from './catalogo-administrativo';
import { DIA, type Escrita, type Leitura } from './comunidade-base';
import { planoSql } from './apoiadores';
import { equipeAtiva, loteAtomico, podeVideos, type Db, type Usuario } from './permissoes';
import { ErroApi, identificador, inteiro, texto } from './validacao';
import { comoEsta, guardarVersao } from './versoes';

const FUSO = 3 * 3_600_000, POR_PAGINA = 40;
const diaBr = (em: number) => new Date(em - FUSO).toISOString().slice(0, 10), comecoDoDia = (em: number) => Date.parse(diaBr(em) + 'T03:00:00Z');
const nome = (a = 'u') => sql.raw(`case when instr(${a}.nome,'@')>0 then 'Membro Yokira' else ${a}.nome end`);
function dono(u: Usuario | null) { if (!u || u.suspenso || u.papel !== 'administrador') throw new ErroApi('Só administradores podem fazer isso.', 403); return u; }
const cursor = (q: URLSearchParams) => { const [em, id = ''] = (q.get('cursor') || '').split('~'); return em ? { em: inteiro(Number(em), 'Página', 0, Number.MAX_SAFE_INTEGER), id: id.slice(0, 80) } : null; };
const pagina = <T extends { id: string; criadoEm: number }>(l: T[]) => ({ itens: l.slice(0, POR_PAGINA), proximo: l.length > POR_PAGINA ? `${l[POR_PAGINA - 1].criadoEm}~${l[POR_PAGINA - 1].id}` : null });
const parecido = (t: string) => `%${t.replace(/[\\%_]/g, '')}%`;

export const GRUPOS_HISTORICO: Record<string, string[]> = {
 pessoas: ['suspender-usuario', 'alterar-papel', 'editar-usuario', 'advertir', 'anotar', 'apagar-nota', 'encerrar-sessoes', 'link-senha', 'administrador-configurado'],
 conversas: ['apagar-mensagem', 'restaurar-mensagem', 'apagar-escritos', 'moderar-conteudo', 'editar-conteudo', 'resolver-denuncia', 'editar-chat-global', 'ocultar-chat-global', 'restaurar-chat-global', 'silenciar-chat', 'liberar-chat', 'apagar-chat-pessoa', 'apagar', 'ocultar-mensagem-sala', 'restaurar-mensagem-sala', 'editar-mensagem-sala', 'configurar-chat', 'apagar-chat', 'limpar-chat'],
 acervo: ['salvar-acervo', 'salvar-episodio', 'salvar-temporada', 'agendar-episodios', 'moderar-catalogo', 'limpar-acervo', 'restaurar-acervo', 'enviar-midia'],
 planos: ['apoiador', 'corrigir-valor'],
};
const historico: Leitura = async (db, _usuario, q) => {
 const grupo = q.get('grupo') || '', busca = texto(q.get('busca') || '', 'Busca', 0, 80), c = cursor(q);
 if (grupo && grupo !== 'site' && !Object.hasOwn(GRUPOS_HISTORICO, grupo)) throw new ErroApi('Escolha um filtro da lista.');
 const lista = (l: string[]) => sql.join(l.map(x => sql`${x}`), sql`,`);
 const filtro = !grupo ? sql`1=1` : grupo === 'site' ? sql`r.acao not in (${lista(Object.values(GRUPOS_HISTORICO).flat())})` : sql`r.acao in (${lista(GRUPOS_HISTORICO[grupo])})`;
 const linhas = await db.all<{ id: string; criadoEm: number; alvoTipo: string; alvoId: string; alvoNome: string | null }>(sql`select r.id,r.acao,r.motivo,r.alvo_tipo alvoTipo,r.alvo_id alvoId,r.criado_em criadoEm,${nome()} autor,r.autor_id autorId,
  case when r.alvo_tipo='usuario' or r.acao in ('silenciar-chat','liberar-chat','apagar-chat-pessoa') then (select ${nome('a')} from usuarios a where a.id=r.alvo_id) when r.alvo_tipo='episodio' then (select 'Episódio '||numero||': '||titulo from episodios where id=r.alvo_id)
   when r.alvo_tipo='temporada' then (select nome from temporadas where id=r.alvo_id) when r.alvo_tipo='publicacao' then (select titulo from publicacoes where id=r.alvo_id) end alvoNome,
  case r.alvo_tipo when 'episodio' then (select titulo_id from episodios where id=r.alvo_id) when 'temporada' then (select titulo_id from temporadas where id=r.alvo_id) end tituloId
  from registros_moderacao r join usuarios u on u.id=r.autor_id where ${filtro} ${busca ? sql`and (r.motivo like ${parecido(busca)} or ${nome()} like ${parecido(busca)} or (r.alvo_tipo='usuario' and exists(select 1 from usuarios a where a.id=r.alvo_id and instr(a.nome,'@')=0 and a.nome like ${parecido(busca)})))` : sql``}
  ${c ? sql`and (r.criado_em<${c.em} or (r.criado_em=${c.em} and r.id<${c.id}))` : sql``} order by r.criado_em desc,r.id desc limit ${POR_PAGINA + 1}`) as ({ id: string; criadoEm: number; alvoTipo: string; alvoId: string; alvoNome: string | null; tituloId: string | null })[];
 const p = pagina(linhas), animes = p.itens.some(l => l.tituloId || ['titulo', 'catalogo', 'banner', 'editorial'].includes(l.alvoTipo)) ? await obterAcervo(db, true) : null;
 const nomeTitulo = (id: string | null) => animes?.catalogo.find(t => t.id === id)?.nome || animes?.editoriais.find(e => e.id === id)?.titulo || null;
 return { ...p, itens: p.itens.map(({ tituloId, ...l }) => ({ ...l, alvoNome: tituloId ? [nomeTitulo(tituloId), l.alvoNome].filter(Boolean).join(' · ') : l.alvoNome || nomeTitulo(l.alvoId) })) };
};
const denuncias: Leitura = async (db, _usuario, q) => {
 const resolvida = q.get('estado') === 'resolvidas' ? 1 : 0, tipo = q.get('tipo') || '', busca = texto(q.get('busca') || '', 'Busca', 0, 80), c = cursor(q);
 if (tipo && !/^[a-z]{3,12}$/.test(tipo)) throw new ErroApi('Escolha um filtro da lista.');
 const tipos = tipo === 'forum' ? sql`d.alvo_tipo in ('publicacao','resposta')` : tipo ? sql`d.alvo_tipo=${tipo}` : sql`1=1`;
 const [linhas, contagem] = await Promise.all([db.all<{ id: string; criadoEm: number }>(sql`select d.id,d.alvo_tipo alvoTipo,d.alvo_id alvoId,d.motivo,d.resolvida,d.criado_em criadoEm,d.autor_id autorId,${nome()} autor,
   coalesce(p.titulo,(select titulo from publicacoes where id=r.publicacao_id)) alvoTitulo,coalesce(p.corpo,r.corpo) alvoCorpo,coalesce(p.oculto,r.oculto,0) alvoOculto,
   (select count(*) from denuncias x where x.alvo_tipo=d.alvo_tipo and x.alvo_id=d.alvo_id) vezes
   from denuncias d join usuarios u on u.id=d.autor_id left join publicacoes p on d.alvo_tipo='publicacao' and p.id=d.alvo_id left join respostas r on d.alvo_tipo='resposta' and r.id=d.alvo_id
   where d.resolvida=${resolvida} and ${tipos} ${busca ? sql`and (d.motivo like ${parecido(busca)} or p.corpo like ${parecido(busca)} or r.corpo like ${parecido(busca)})` : sql``}
   ${c ? sql`and (d.criado_em<${c.em} or (d.criado_em=${c.em} and d.id<${c.id}))` : sql``} order by d.criado_em desc,d.id desc limit ${POR_PAGINA + 1}`),
  db.all<{ n: number }>(sql`select count(*) n from denuncias where resolvida=0`)]);
 return { ...pagina(linhas), pendentes: contagem[0]?.n || 0 };
};
const audiencia: Leitura = async (db, usuario) => {
 dono(usuario);
 const agora = Date.now(), hoje = diaBr(agora), semana = diaBr(agora - 6 * DIA), mes = diaBr(agora - 29 * DIA), dias = Array.from({ length: 14 }, (_, i) => diaBr(agora - (13 - i) * DIA));
 const [vistos, cadastros, [gente], { catalogo }] = await Promise.all([
  db.all<{ tituloId: string; numero: number; titulo: string; total: number }>(sql`select e.titulo_id tituloId,e.numero,e.titulo,count(*) total from episodio_vistos v join episodios e on e.id=v.episodio_id where v.criado_em>${agora - 30 * DIA} group by e.id order by total desc,e.id limit 10`),
  db.all<{ dia: string; total: number }>(sql`select strftime('%Y-%m-%d',(criado_em-${FUSO})/1000,'unixepoch') dia,count(*) total from usuarios where criado_em>=${Date.parse(dias[0] + 'T03:00:00Z')} group by dia`),
  db.all<{ semana: number; mes: number; frequentes: number; chegaram: number; voltaram: number }>(sql`select (select count(distinct usuario_id) from presencas where dia>=${semana}) semana,(select count(distinct usuario_id) from presencas where dia>=${mes}) mes,
   (select count(*) from (select usuario_id from presencas where dia>=${semana} group by usuario_id having count(*)>=3)) frequentes,
   (select count(*) from usuarios where criado_em>=${agora - 30 * DIA} and criado_em<${agora - DIA}) chegaram,
   (select count(*) from usuarios u where criado_em>=${agora - 30 * DIA} and criado_em<${agora - DIA} and exists(select 1 from presencas p where p.usuario_id=u.id and p.dia>strftime('%Y-%m-%d',(u.criado_em-${FUSO})/1000,'unixepoch'))) voltaram`),
  obterAcervo(db, true),
 ]);
 return { hoje, vistos: vistos.map(v => ({ ...v, anime: catalogo.find(t => t.id === v.tituloId)?.nome || 'Anime' })), cadastros: dias.map(dia => ({ dia, total: cadastros.find(c => c.dia === dia)?.total || 0 })), ...gente };
};
/** Tabela, pessoa e data de cada recurso. Só contagens: nada do que foi escrito sai daqui. */
const USOS: [nome: string, tabela: string, pessoa: string, data: string][] = [
 ['Assistir', 'atividade_perfis', 'usuario_id', 'atualizado_em'], ['Minha lista', 'lista', 'usuario_id', 'atualizado_em'], ['Favoritos', 'favoritos', 'usuario_id', 'criado_em'], ['Coleções', 'playlists', 'dono_id', 'atualizado_em'],
 ['Comentários nos episódios', 'comentarios_episodio', 'autor_id', 'criado_em'], ['Chat', 'chat_mensagens', 'autor_id', 'criado_em'], ['Conversas privadas', 'mensagens_privadas', 'autor_id', 'criado_em'], ['Salas', 'sala_membros', 'usuario_id', 'entrou_em'],
 ['Clubes', 'clube_mensagens', 'autor_id', 'criado_em'], ['Fórum', 'publicacoes', 'autor_id', 'criado_em'], ['Recados no perfil', 'recados', 'autor_id', 'criado_em'], ['Jogos', 'jogos', 'usuario_id', 'atualizado_em'], ['Tier lists', 'tier_lists', 'usuario_id', 'atualizado_em'],
 ['Bolão', 'bolao_palpites', 'usuario_id', 'criado_em'], ['Anime da semana', 'semana_votos', 'usuario_id', 'criado_em'], ['Mata-mata', 'mata_votos', 'usuario_id', 'criado_em'], ['Missões', 'missoes_concluidas', 'usuario_id', 'criado_em'], ['Desafio da temporada', 'desafios_temporada', 'usuario_id', 'criado_em'], ['Pedir anime', 'pedidos_votos', 'usuario_id', 'criado_em'],
];
const usoAreas: Leitura = async (db, usuario) => {
 dono(usuario);
 const desde = Date.now() - 30 * DIA, partes = USOS.map(([nome, tabela, pessoa, data]) => sql`select ${nome} nome,count(*) vezes,count(distinct ${sql.raw(pessoa)}) pessoas from ${sql.raw(tabela)} where ${sql.raw(data)}>${desde}`);
 const lotes = await Promise.all([0, 5, 10, 15].map(i => db.all<{ nome: string; vezes: number; pessoas: number }>(sql.join(partes.slice(i, i + 5), sql` union all `))));
 const [{ ativas }] = await db.all<{ ativas: number }>(sql`select count(distinct usuario_id) ativas from presencas where dia>=${diaBr(Date.now() - 29 * DIA)}`);
 return { ativas, areas: lotes.flat().sort((a, b) => a.pessoas - b.pessoas || a.vezes - b.vezes) };
};
/** Estreias de hoje e episódios da agenda que ainda não têm vídeo no ar. */
const publicarHoje: Leitura = async db => {
 const agora = Date.now(), inicio = comecoDoDia(agora), fim = inicio + DIA, atras = inicio - 2 * DIA;
 const [marcados, horarios, noAr, { catalogo }] = await Promise.all([
  db.all<{ id: string; tituloId: string; numero: number; quando: number }>(sql`select e.id,e.titulo_id tituloId,e.numero,e.estreia_em quando from episodios e left join temporadas t on t.id=e.temporada_id where e.publicado=1 and e.arquivado=0 and coalesce(t.arquivado,0)=0 and e.estreia_em>=${inicio} and e.estreia_em<${fim} order by e.estreia_em limit 60`),
  db.all<Omit<Horario, 'semanal'>>(sql`select titulo_id tituloId,proximo_em quando,episodio,ultimo from horarios`),
  db.all<{ tituloId: string; numero: number; publicado: number }>(sql`select titulo_id tituloId,numero,max(publicado) publicado from episodios where arquivado=0 and titulo_id in (select titulo_id from horarios) group by titulo_id,numero`),
  obterAcervo(db, true),
 ]);
 const anime = (id: string) => catalogo.find(t => t.id === id), feitos = new Map(noAr.map(e => [`${e.tituloId}:${e.numero}`, e.publicado]));
 const faltam = exibicoes(horarios.map(h => ({ ...h, semanal: true })), atras, fim).filter(x => feitos.get(`${x.tituloId}:${x.episodio}`) !== 1 && anime(x.tituloId));
 return { agora, itens: [...marcados.filter(m => anime(m.tituloId)).map(m => ({ tituloId: m.tituloId, numero: m.numero, quando: m.quando, estado: m.quando <= agora ? 'no-ar' : 'agendado' })),
  ...faltam.map(f => ({ tituloId: f.tituloId, numero: f.episodio, quando: f.quando, estado: feitos.has(`${f.tituloId}:${f.episodio}`) ? 'rascunho' : 'falta' }))]
  .sort((a, b) => a.quando - b.quando).map(i => ({ ...i, anime: anime(i.tituloId)!.nome, poster: anime(i.tituloId)!.poster })) };
};
/** Um episódio por vez, no mesmo horário, com o intervalo escolhido. */
const agendar: Escrita = async (db, usuario, p) => {
 const ids = Array.isArray(p.ids) ? [...new Set(p.ids.map(identificador))] : [], agora = Date.now(), inicio = inteiro(p.inicio, 'Primeira estreia', agora - DIA, agora + 800 * DIA), passo = inteiro(p.intervaloDias, 'Intervalo', 0, 60), juntos = inteiro(p.porVez ?? 1, 'Episódios por vez', 1, 30);
 if (!ids.length || ids.length > 60) throw new ErroApi('Escolha de 1 a 60 episódios.');
 const linhas = await db.all<{ id: string; tituloId: string; video: string }>(sql`select e.id,e.titulo_id tituloId,e.video_url video from episodios e left join temporadas t on t.id=e.temporada_id where e.id in (select value from json_each(${JSON.stringify(ids)})) order by coalesce(t.ordem,0),coalesce(t.numero,0),e.numero`);
 if (linhas.length !== ids.length || new Set(linhas.map(l => l.tituloId)).size !== 1) throw new ErroApi('Algum episódio mudou. Atualize a página.', 409);
 if (linhas.some(l => !l.video)) throw new ErroApi('Todos os escolhidos precisam ter vídeo.');
 const antes = linhas.length <= 12 ? await Promise.all(linhas.map(l => comoEsta(db, 'episodio', l.id))) : [];
 const r = await loteAtomico(db, [
  ...linhas.map((l, i) => sql`update episodios set publicado=1,arquivado=0,estreia_em=${inicio + Math.floor(i / juntos) * passo * DIA},atualizado_em=${agora} where id=${l.id} and ${podeVideos(usuario.id)} returning id`),
  sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) select ${crypto.randomUUID()},${usuario.id},'agendar-episodios','titulo',${linhas[0].tituloId},${`${linhas.length} episódios agendados.`},${agora} where ${podeVideos(usuario.id)}`,
  ...antes.flatMap((a, i) => a ? guardarVersao('episodio', linhas[i].id, a, usuario.id) : []),
 ]);
 if (!r[0].results?.length) throw new ErroApi('Sua conta não pode agendar episódios.', 403);
 return { ok: true, total: linhas.length };
};
export const LIMITE_BANCO = 500_000_000;
/** Vídeos e imagens que nenhum lugar do site cita. Dois dias de folga para o que ainda está sendo editado. */
const semUso = (agora: number) => sql`m.criado_em<${agora - 2 * DIA} and (m.status<>'pronto' or not (exists(select 1 from episodios where instr(video_url,m.id)>0 or instr(poster,m.id)>0) or exists(select 1 from episodio_fontes where instr(url,m.id)>0)
 or exists(select 1 from sobreposicoes_conteudo where instr(dados,m.id)>0) or exists(select 1 from banners where arquivado=0 and (instr(imagem,m.id)>0 or instr(personagem,m.id)>0)) or exists(select 1 from configuracoes where instr(valor,m.id)>0)
 or exists(select 1 from comunicados where instr(imagem,m.id)>0) or exists(select 1 from versoes_conteudo where instr(dados,m.id)>0)))`;
const fotoSolta = (agora: number) => sql`c.finalidade='chat' and c.criado_em<${agora - 2 * DIA} and not exists(select 1 from chat_mensagens x where x.imagem_id=c.id)`;
/** Só contadores e sobras: nada que uma pessoa escreveu ou ganhou. */
export const tecnicos = (agora: number): [string, SQL][] => [
 ['limites', sql`(cast(substr(janela,instr(janela,':')+1) as integer) between 1000000 and ${Math.floor(agora / 60000) - 1440}) or (substr(janela,-10) like '20__-__-__' and substr(janela,-10)<${diaBr(agora - 7 * DIA)})`],
 ['paginas_prontas', sql`criado_em<${agora - 3 * DIA}`], ['falhas_site', sql`ultima_em<${agora - 30 * DIA}`], ['links_senha', sql`expira_em<${agora}`], ['auth_sessoes', sql`expira_em<${agora}`],
 ['edicoes_abertas', sql`em<${agora - DIA}`], ['versoes_conteudo', sql`criado_em<${agora - 90 * DIA}`], ['problemas_video', sql`resolvido_em is not null and resolvido_em<${agora - 90 * DIA}`], ['avisos', sql`(lida_em is not null or apagada=1) and criado_em<${agora - 120 * DIA}`],
];
export async function limparTecnico(db: Db, agora = Date.now()) {
 const r = await loteAtomico(db, tecnicos(agora).map(([t, onde]) => sql`delete from ${sql.raw(t)} where ${onde} returning 1 x`));
 return r.reduce((n, x) => n + (x.results?.length || 0), 0);
}
const espaco: Leitura = async (db, usuario) => {
 dono(usuario);
 const agora = Date.now(), t = tecnicos(agora);
 const [[midia], [fotos], [linhas], medida] = await Promise.all([
  db.all<{ n: number; bytes: number }>(sql`select count(*) n,coalesce(sum(tamanho),0) bytes from midia m where ${semUso(agora)}`),
  db.all<{ n: number; bytes: number }>(sql`select count(*) n,coalesce(sum(tamanho),0) bytes from chat_imagens c where ${fotoSolta(agora)}`),
  db.all<{ n: number }>(sql`select ${sql.join(t.map(([tab, onde]) => sql`(select count(*) from ${sql.raw(tab)} where ${onde})`), sql`+`)} n`),
  db.$client.prepare('select 1').all(),
 ]);
 return { usado: Number((medida.meta as { size_after?: number }).size_after) || 0, limite: LIMITE_BANCO, midia, fotos, registros: linhas.n };
};
const faxina: Escrita = async (db, u) => {
 const usuario = dono(u), agora = Date.now(), [ok] = await db.all(sql`select 1 where ${equipeAtiva(usuario.id, true)}`);
 if (!ok) throw new ErroApi('Só administradores podem fazer isso.', 403);
 const [arquivos, fotos] = await loteAtomico(db, [
  sql`delete from midia where id in (select m.id from midia m where ${semUso(agora)} limit 500) returning chave`,
  sql`delete from chat_imagens where id in (select c.id from chat_imagens c where ${fotoSolta(agora)} limit 500) returning chave`,
 ]);
 const chaves = [...(arquivos.results || []), ...(fotos.results || [])].map(l => (l as { chave: string }).chave), bucket = (env as unknown as { BUCKET?: R2Bucket }).BUCKET;
 if (bucket && chaves.length) await bucket.delete(chaves).catch(() => { console.error('IMAGEM-03 faxina'); });
 const registros = await limparTecnico(db, agora);
 await loteAtomico(db, [sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) values(${crypto.randomUUID()},${usuario.id},'faxina','site','global',${`${chaves.length} arquivos e ${registros} registros sem uso.`},${agora})`]);
 return { ok: true, arquivos: chaves.length, registros };
};
const exportar: Leitura = async (db, usuario, q) => {
 dono(usuario);
 const o = q.get('o'), apos = inteiro(Number(q.get('apos') || 0), 'Ponto', 0, Number.MAX_SAFE_INTEGER), LOTE = 300;
 if (o === 'acervo') {
  const [{ catalogo }, eps] = await Promise.all([obterAcervo(db, true), db.all<{ id: string; total: number; ar: number }>(sql`select titulo_id id,count(*) total,sum(publicado) ar from episodios where arquivado=0 group by titulo_id`)]), n = new Map(eps.map(e => [e.id, e]));
  return { linhas: catalogo.map(t => ({ Anime: t.nome, Formato: t.tipo, Ano: t.ano, Gêneros: t.generos.join(', '), Status: t.status, 'No site': t.oculto ? 'Não' : 'Sim', Episódios: n.get(t.id)?.total || 0, 'No ar': n.get(t.id)?.ar || 0 })), proximo: null };
 }
 const linhas = o === 'pessoas' ? await db.all<Record<string, unknown>>(sql`select u.rowid _p,${nome()} Nome,coalesce(p.handle,'') Usuário,u.papel Papel,cast(max(0,u.xp)/100 as integer)+1 Nível,strftime('%d/%m/%Y',(u.criado_em-${FUSO})/1000,'unixepoch') Entrou,(select max(dia) from presencas where usuario_id=u.id) "Última visita",case u.suspenso when 1 then 'Sim' else 'Não' end Suspensa,coalesce(${planoSql(sql`u.id`)},'') Plano
   from usuarios u left join perfis_sociais p on p.usuario_id=u.id where u.rowid>${apos} order by u.rowid limit ${LOTE}`)
  : o === 'planos' ? await db.all<Record<string, unknown>>(sql`select g.rowid _p,${nome()} Nome,g.plano Plano,g.estado Situação,g.dias Dias,case when g.valor is null then '' else printf('%.2f',g.valor/100.0) end Valor,strftime('%d/%m/%Y',(g.criado_em-${FUSO})/1000,'unixepoch') Avisou,coalesce(strftime('%d/%m/%Y',(g.resolvido_em-${FUSO})/1000,'unixepoch'),'') Conferido,coalesce((select ${nome('a')} from usuarios a where a.id=g.autor_id),'') Quem
   from pagamentos g join usuarios u on u.id=g.usuario_id where g.rowid>${apos} order by g.rowid limit ${LOTE}`) : null;
 if (!linhas) throw new ErroApi('Escolha uma planilha da lista.');
 return { linhas: linhas.map(({ _p, ...l }) => { void _p; return l; }), proximo: linhas.length === LOTE ? Number(linhas[LOTE - 1]._p) : null };
};
export const leiturasEquipe: Record<string, Leitura> = { historico, 'denuncias-equipe': denuncias, audiencia, 'uso-areas': usoAreas, 'publicar-hoje': publicarHoje, espaco, exportar };
export const escritasEquipe: Record<string, Escrita> = { 'episodios-agendar': agendar, faxina };
export const leituras: Record<string, Leitura> = {};
export const escritas: Record<string, Escrita> = {};
