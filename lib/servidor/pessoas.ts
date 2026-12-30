import { env } from 'cloudflare:workers';
import { sql, type SQL } from 'drizzle-orm';
import { DIA, preparar, textoPublico, type Escrita, type Leitura } from './comunidade-base';
import { bordaSql, comBorda } from './borda';
import { marcarConferindo, valendo } from './apoiadores';
import { listarMensagens } from './conversas';
import { encerrarSuspensoes, podeAgir } from './moderacao';
import { equipeAtiva, exigirModeracao, loteAtomico, type Db, type Usuario } from './permissoes';
import { ErroApi, identificador, inteiro, texto } from './validacao';

export const FRASE_APAGAR = 'APAGAR TUDO';
const POR_PAGINA = 40;
const nome = sql`case when instr(u.nome,'@')>0 then 'Membro Yokira' else u.nome end`;
const autoresDenunciados = sql`select p.autor_id from publicacoes p where p.id in (select alvo_id from denuncias where resolvida=0 and alvo_tipo='publicacao')
 union select r.autor_id from respostas r where r.id in (select alvo_id from denuncias where resolvida=0 and alvo_tipo='resposta')
 union select m.autor_id from chat_mensagens m where m.id in (select alvo_id from denuncias where resolvida=0 and alvo_tipo='chat')
 union select m.autor_id from sala_mensagens m where m.id in (select alvo_id from denuncias where resolvida=0 and alvo_tipo='sala')
 union select m.autor_id from clube_mensagens m where m.id in (select alvo_id from denuncias where resolvida=0 and alvo_tipo='clube')
 union select m.autor_id from comentarios_episodio m where m.id in (select alvo_id from denuncias where resolvida=0 and alvo_tipo='episodio')
 union select m.autor_id from recados m where m.id in (select alvo_id from denuncias where resolvida=0 and alvo_tipo='mural')
 union select alvo_id from denuncias where resolvida=0 and alvo_tipo='perfil'`;
const FILTROS: Record<string, () => SQL> = {
 todas: () => sql`1=1`, equipe: () => sql`u.papel<>'membro'`, suspensas: () => sql`u.suspenso=1`, novas: () => sql`u.criado_em>=${Date.now() - 7 * DIA}`,
 denuncia: () => sql`u.id in (${autoresDenunciados})`, advertencia: () => sql`u.id in (select usuario_id from advertencias)`,
 apoio: () => sql`u.id in (select usuario_id from apoiadores where avisou_em is not null or ${valendo()})`,
};
const visita = sql`(select max(dia) from presencas where usuario_id=u.id)`;
const ORDENS: Record<string, SQL> = { recentes: sql`u.criado_em desc,u.id`, visita: sql`${visita} desc,u.id`, nivel: sql`u.xp desc,u.id`, nome: sql`lower(${nome}),u.id` };
const escolher = <T>(opcoes: Record<string, T>, valor: string | null, padrao: string) => {
 const chave = valor || padrao;
 if (!Object.hasOwn(opcoes, chave)) throw new ErroApi('Escolha uma opção da lista.');
 return opcoes[chave];
};
type Linha = { id: string; nome: string; handle: string; avatar: string; papel: string; suspenso: number; nivel: number; criadoEm: number; visita: string | null; borda?: string };
const colunas = sql`u.id,${nome} nome,coalesce(p.handle,'') handle,coalesce(p.avatar,'') avatar,u.papel,u.suspenso,cast(max(0,u.xp)/100 as integer)+1 nivel,u.criado_em criadoEm,${visita} visita,${bordaSql(sql`u.id`)} borda`;

const lerPessoas: Leitura = async (db, usuario, q) => {
 exigirModeracao(usuario!); await encerrarSuspensoes(db);
 const termo = texto(q.get('busca') || '', 'Busca', 0, 80).toLowerCase().replace(/^@/, ''), pagina = inteiro(Number(q.get('pagina') || 0), 'Página', 0, 5000);
 const linhas = await db.all<Linha & { advertencias: number; avisouApoio: number }>(sql`select ${colunas},exists(select 1 from apoiadores where usuario_id=u.id and avisou_em is not null) avisouApoio,(select count(*) from advertencias a where a.usuario_id=u.id) advertencias
  from usuarios u left join perfis_sociais p on p.usuario_id=u.id where ${escolher(FILTROS, q.get('filtro'), 'todas')()}
  ${termo ? sql`and ((instr(u.nome,'@')=0 and instr(lower(u.nome),${termo})>0) or instr(coalesce(p.handle,''),${termo})>0 or u.id=${termo})` : sql``}
  order by ${escolher(ORDENS, q.get('ordem'), 'recentes')} limit ${POR_PAGINA + 1} offset ${pagina * POR_PAGINA}`);
 return { pessoas: linhas.slice(0, POR_PAGINA).map(l => ({ ...comBorda(l), suspenso: !!l.suspenso, avisouApoio: !!l.avisouApoio })), mais: linhas.length > POR_PAGINA };
};
/** Só o bastante para reconhecer a conta: primeira letra e o provedor. */
export const mascarar = (email: string) => email.replace(/^(.).*@/, '$1•••@');
const lerPessoa: Leitura = async (db, usuario, q) => {
 exigirModeracao(usuario!);
 const id = identificador(q.get('id')), eu = usuario!, admin = eu.papel === 'administrador', agora = Date.now();
 await encerrarSuspensoes(db, id);
 if (admin) await loteAtomico(db, [marcarConferindo(id)]);
 const [[pessoa], denuncias, advertencias, notas, historico, recentes, conta] = await Promise.all([
  db.all<Linha & { bio: string; xp: number; silencio: number | null; suspensao: string | null; pode: number; numeros: string; apoio: string | null }>(sql`select ${colunas},u.xp,coalesce(p.bio,'') bio,${podeAgir(eu.id, id)} pode,
   (select json_object('ate',ate,'avisouEm',avisou_em,'plano',plano,'avisouPlano',avisou_plano,'depois',depois,'vale',${valendo()}) from apoiadores where usuario_id=u.id) apoio,
   (select ate from chat_silenciados where usuario_id=u.id and ate>${agora}) silencio,
   (select json_object('ate',ate,'motivo',motivo,'criadoEm',criado_em) from suspensoes where usuario_id=u.id) suspensao,
   json_object('chat',(select coalesce(sum(total),0) from chat_contagem where usuario_id=u.id),'publicacoes',(select count(*) from publicacoes where autor_id=u.id),'respostas',(select count(*) from respostas where autor_id=u.id),
    'comentarios',(select count(*) from comentarios_episodio where autor_id=u.id),'recados',(select count(*) from recados where autor_id=u.id),'clubes',(select count(*) from clube_mensagens where autor_id=u.id),
    'episodios',(select count(*) from episodio_vistos where usuario_id=u.id),'amigos',(select count(*) from amizades where (usuario_a=u.id or usuario_b=u.id) and estado='aceita')) numeros
   from usuarios u left join perfis_sociais p on p.usuario_id=u.id where u.id=${id}`),
  db.all<{ id: string; lugar: string; alvoId: string; motivo: string; resolvida: number; criadoEm: number; trecho: string }>(sql`select d.id,d.alvo_tipo lugar,d.alvo_id alvoId,d.motivo,d.resolvida,d.criado_em criadoEm,substr(x.corpo,1,140) trecho
   from denuncias d join (select id,corpo from publicacoes where autor_id=${id} union all select id,corpo from respostas where autor_id=${id}) x on x.id=d.alvo_id order by d.resolvida,d.criado_em desc limit 20`),
  db.all(sql`select a.id,a.motivo,a.criado_em criadoEm,a.lida_em lidaEm,(select ${nome} from usuarios u where u.id=a.autor_id) autor from advertencias a where a.usuario_id=${id} order by a.criado_em desc limit 20`),
  db.all(sql`select n.id,n.corpo,n.criado_em criadoEm,n.autor_id autorId,(select ${nome} from usuarios u where u.id=n.autor_id) autor from notas_equipe n where n.usuario_id=${id} and ${podeAgir(eu.id, id)} order by n.criado_em desc limit 30`),
  db.all(sql`select r.id,r.acao,r.motivo,r.criado_em criadoEm,${nome} autor from registros_moderacao r join usuarios u on u.id=r.autor_id where r.alvo_id=${id} order by r.criado_em desc limit 40`),
  listarMensagens(db, { pessoa: id, limite: 8 }),
  admin && id.startsWith('conta:') ? db.all<{ email: string; sessoes: number; entradas: string }>(sql`select email,(select count(*) from auth_sessoes where usuario_id=c.id and expira_em>${agora}) sessoes,
   (select json_group_array(distinct provedor_id) from auth_credenciais where usuario_id=c.id) entradas from auth_usuarios c where c.id=${id.slice(6)}`) : [],
 ]);
 if (!pessoa) throw new ErroApi('Essa pessoa não está mais por aqui.', 404);
 const { pode, numeros, suspensao, apoio, ...dados } = pessoa, [acesso] = conta;
 return { pessoa: { ...comBorda(dados), suspenso: !!dados.suspenso }, suspensao: dados.suspenso && suspensao ? JSON.parse(suspensao) as unknown : null, numeros: JSON.parse(numeros) as Record<string, number>,
  apoio: apoio ? JSON.parse(apoio) as unknown : null,
  denuncias: denuncias.map(d => ({ ...d, resolvida: !!d.resolvida })), advertencias, notas, historico, recentes: recentes.mensagens, pode: !!pode,
  conta: acesso ? { email: mascarar(acesso.email), sessoes: acesso.sessoes, entradas: JSON.parse(acesso.entradas) as string[] } : null };
};
/** Toda ação leva o registro junto; se a condição falhar, nada muda. */
const registrar = (agente: string, acao: string, alvo: string, motivo: string, condicao: SQL) => sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em)
 select ${crypto.randomUUID()},${agente},${acao},'usuario',${alvo},${motivo},${Date.now()} where ${condicao}`;
const NEGADO = 'Você não pode fazer isso com esta pessoa.';
function exigirAdministrador(usuario: Usuario) {
 exigirModeracao(usuario);
 if (usuario.papel !== 'administrador') throw new ErroApi('Só administradores podem fazer isso.', 403);
}
const advertir: Escrita = async (db, usuario, p) => {
 exigirModeracao(usuario);
 const alvo = identificador(p.usuarioId), motivo = textoPublico(p.motivo, 'Motivo', 500);
 if (motivo.length < 3) throw new ErroApi('Explique o motivo em poucas palavras.');
 const [r] = await loteAtomico(db, [
  sql`insert into advertencias(id,usuario_id,autor_id,motivo,criado_em) select ${crypto.randomUUID()},${alvo},${usuario.id},${motivo},${Date.now()} where ${podeAgir(usuario.id, alvo)} returning id`,
  registrar(usuario.id, 'advertir', alvo, motivo, sql`changes()>0`),
 ]);
 if (!r.results.length) throw new ErroApi(NEGADO, 403);
 return { ok: true };
};
const anotar: Escrita = async (db, usuario, p) => {
 exigirModeracao(usuario);
 const alvo = identificador(p.usuarioId), corpo = texto(p.corpo, 'Nota', 1, 600);
 const [r] = await loteAtomico(db, [
  sql`insert into notas_equipe(id,usuario_id,autor_id,corpo,criado_em) select ${crypto.randomUUID()},${alvo},${usuario.id},${corpo},${Date.now()} where ${podeAgir(usuario.id, alvo)} returning id`,
  registrar(usuario.id, 'anotar', alvo, 'Nota interna adicionada.', sql`changes()>0`),
 ]);
 if (!r.results.length) throw new ErroApi(NEGADO, 403);
 return { ok: true };
};
const apagarNota: Escrita = async (db, usuario, p) => {
 exigirModeracao(usuario);
 const id = identificador(p.id), [nota] = await db.all<{ alvo: string }>(sql`select usuario_id alvo from notas_equipe where id=${id}`);
 if (!nota) throw new ErroApi('Essa nota já não existe.', 404);
 const [r] = await loteAtomico(db, [
  sql`delete from notas_equipe where id=${id} and ((autor_id=${usuario.id} and ${equipeAtiva(usuario.id)}) or ${equipeAtiva(usuario.id, true)}) returning id`,
  registrar(usuario.id, 'apagar-nota', nota.alvo, 'Nota interna apagada.', sql`changes()>0`),
 ]);
 if (!r.results.length) throw new ErroApi('Só quem escreveu ou um administrador apaga esta nota.', 403);
 return { ok: true };
};
/** Conversas saem de vez. No fórum o texto fica oculto, para não levar junto as respostas de outras pessoas. */
const apagarEscritos: Escrita = async (db, usuario, p) => {
 exigirAdministrador(usuario);
 if (typeof p.frase !== 'string' || p.frase.trim().toUpperCase() !== FRASE_APAGAR) throw new ErroApi(`Digite exatamente: ${FRASE_APAGAR}`);
 const alvo = identificador(p.usuarioId), pode = podeAgir(usuario.id, alvo);
 const [[permitido], fotos] = await Promise.all([db.all(sql`select 1 where ${equipeAtiva(usuario.id, true)} and ${pode}`),
  db.all<{ chave: string }>(sql`select chave from chat_imagens where usuario_id=${alvo} and finalidade='chat'`)]);
 if (!permitido) throw new ErroApi(NEGADO, 403);
 const agora = sql`${equipeAtiva(usuario.id, true)} and ${pode}`;
 await loteAtomico(db, [
  sql`delete from chat_mensagens where (autor_id=${alvo} or imagem_id in (select id from chat_imagens where usuario_id=${alvo} and finalidade='chat')) and ${agora}`,
  sql`delete from chat_imagens where usuario_id=${alvo} and finalidade='chat' and ${agora}`,
  ...['sala_mensagens', 'clube_mensagens', 'comentarios_episodio', 'recados'].map(t => sql`delete from ${sql.raw(t)} where autor_id=${alvo} and ${agora}`),
  sql`update publicacoes set oculto=1 where autor_id=${alvo} and ${agora}`,
  sql`update respostas set oculto=1 where autor_id=${alvo} and ${agora}`,
  sql`update perfis_sociais set bio='' where usuario_id=${alvo} and ${agora}`,
  registrar(usuario.id, 'apagar-escritos', alvo, 'Tudo que a pessoa escreveu foi apagado.', agora),
 ]);
 const bucket = (env as unknown as { BUCKET?: R2Bucket }).BUCKET;
 if (bucket) await Promise.allSettled(fotos.filter(f => !f.chave.startsWith('d1:')).map(f => bucket.delete(f.chave)));
 return { ok: true };
};
const encerrarSessoes: Escrita = async (db, usuario, p) => {
 exigirAdministrador(usuario);
 const alvo = identificador(p.usuarioId);
 if (!alvo.startsWith('conta:')) throw new ErroApi('Esta pessoa entra por fora do site; não há sessão para encerrar aqui.', 409);
 const pode = sql`${equipeAtiva(usuario.id, true)} and ${podeAgir(usuario.id, alvo)}`;
 const [registro, r] = await loteAtomico(db, [
  sql`${registrar(usuario.id, 'encerrar-sessoes', alvo, 'Sessões abertas encerradas.', pode)} returning id`,
  sql`delete from auth_sessoes where usuario_id=${alvo.slice(6)} and ${pode} returning id`,
 ]);
 if (!registro.results.length) throw new ErroApi(NEGADO, 403);
 return { ok: true, encerradas: r.results.length };
};
/** O que a equipe tem a dizer para a própria pessoa: advertência por ler e suspensão em curso. */
const lerRecado: Leitura = async (db, usuario) => {
 if (!usuario) return { recado: null, pausa: null };
 if (usuario.suspenso) {
  const [pausa] = await db.all<{ ate: number; motivo: string }>(sql`select ate,motivo from suspensoes where usuario_id=${usuario.id}`);
  return { recado: null, pausa: pausa || { ate: 0, motivo: '' } };
 }
 const [recado] = await db.all(sql`select id,motivo,criado_em criadoEm from advertencias where usuario_id=${usuario.id} and lida_em is null order by criado_em limit 1`);
 return { recado: recado || null, pausa: null };
};
const confirmarRecado: Escrita = async (db: Db, usuario, p) => {
 await preparar(db, usuario);
 await loteAtomico(db, [sql`update advertencias set lida_em=${Date.now()} where id=${identificador(p.id)} and usuario_id=${usuario.id} and lida_em is null`]);
 return lerRecado(db, usuario, new URLSearchParams());
};
/** Ações da equipe. Quem não é da equipe recebe a mesma resposta de uma ação que não existe. */
export const leiturasEquipe: Record<string, Leitura> = { pessoas: lerPessoas, pessoa: lerPessoa };
export const escritasEquipe: Record<string, Escrita> = {
 'pessoa-advertir': advertir, 'pessoa-nota': anotar, 'pessoa-nota-apagar': apagarNota, 'pessoa-apagar-escritos': apagarEscritos, 'pessoa-encerrar-sessoes': encerrarSessoes,
};
/** Ações abertas a visitantes ou membros. */
export const leituras: Record<string, Leitura> = { 'recado-pessoal': lerRecado };
export const escritas: Record<string, Escrita> = { 'recado-pessoal-lido': confirmarRecado };
