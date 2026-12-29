import { sql } from 'drizzle-orm';
import { AREAS, lerAreasTexto, type AreaEquipe } from '../areas-equipe';
import type { Escrita, Leitura } from './comunidade-base';
import { equipeAtiva, exigirModeracao, loteAtomico, type Db, type Usuario } from './permissoes';
import { ErroApi, identificador } from './validacao';

/** Uma consulta a mais, e só para quem tem papel de editor ou moderador. Nulo: sem restrição própria. */
export async function lerAreas(db: Db, usuario: Usuario | null): Promise<AreaEquipe[] | null> {
 if (!usuario || !['editor', 'moderador'].includes(usuario.papel)) return null;
 const [l] = await db.all<{ areas: string }>(sql`select areas from equipe_areas where usuario_id=${usuario.id}`);
 return l ? lerAreasTexto(l.areas) : null;
}
/** Avisa no sino de cada administrador ativo, uma vez por `evento`. */
export const avisarAdministradores = (evento: string, titulo: string, descricao: string, destino: string, autor: string | null = null) => sql`insert or ignore into avisos(id,usuario_id,evento,titulo,descricao,destino,autor_id,criado_em)
 select lower(hex(randomblob(16))),id,${evento},${titulo},${descricao},${destino},${autor},${Date.now()} from usuarios where papel='administrador' and suspenso=0 and id is not ${autor}`;
const lerEquipe: Leitura = async (db, usuario, q) => {
 exigirModeracao(usuario!);
 const [l] = await db.all<{ papel: string; areas: string | null }>(sql`select papel,(select areas from equipe_areas where usuario_id=u.id) areas from usuarios u where id=${identificador(q.get('id'))}`);
 if (!l) throw new ErroApi('Essa pessoa não está mais por aqui.', 404);
 return { papel: l.papel, areas: l.areas ? lerAreasTexto(l.areas) : null };
};
/** Papel e áreas mudam juntos, para ninguém ficar um instante com acesso a mais. */
const definirEquipe: Escrita = async (db, usuario, p) => {
 const alvo = identificador(p.usuarioId), nome = String(p.papel), papel = nome === 'editor-videos' ? 'editor' : nome;
 if (!['membro', 'editor', 'editor-videos', 'moderador', 'administrador'].includes(nome)) throw new ErroApi('Papel inválido.');
 const pedidas = Array.isArray(p.areas) ? (Object.keys(AREAS) as AreaEquipe[]).filter(a => (p.areas as unknown[]).includes(a)) : null;
 if (nome === 'moderador' && pedidas && !pedidas.length) throw new ErroApi('Escolha ao menos uma área.');
 const areas = nome === 'editor-videos' ? ['videos'] : nome === 'moderador' && pedidas && pedidas.length < Object.keys(AREAS).length ? pedidas : null;
 const motivo = typeof p.motivo === 'string' && p.motivo.trim().length >= 3 ? p.motivo.trim().slice(0, 300) : 'Equipe atualizada.', registro = crypto.randomUUID(), agora = Date.now();
 const pode = sql`${equipeAtiva(usuario.id, true)} and exists(select 1 from usuarios where id=${alvo})`, feito = sql`exists(select 1 from registros_moderacao where id=${registro})`;
 const detalhe = `${nome}${areas && nome === 'moderador' ? ` (${areas.map(a => AREAS[a as AreaEquipe]).join(', ')})` : ''}: ${motivo}`;
 try {
  const [r] = await loteAtomico(db, [
   sql`update usuarios set papel=${papel} where id=${alvo} and ${pode} returning id`,
   sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) select ${registro},${usuario.id},'alterar-papel','usuario',${alvo},${detalhe},${agora} where changes()>0`,
   sql`delete from equipe_areas where usuario_id=${alvo} and ${feito}`,
   ...(areas ? [sql`insert into equipe_areas(usuario_id,areas,atualizado_em) select ${alvo},${JSON.stringify(areas)},${agora} where ${feito}`] : []),
  ]);
  if (!r.results?.length) throw new ErroApi('Só administradores mudam a equipe.', 403);
 } catch (e) {
  for (let c: unknown = e, i = 0; c instanceof Error && i < 5; i++, c = c.cause) if (c.message.includes('ultimo_administrador')) throw new ErroApi('Não é possível remover o último administrador ativo.', 409);
  throw e;
 }
 return { ok: true };
};
export const leiturasEquipe: Record<string, Leitura> = { 'equipe-pessoa': lerEquipe };
export const escritasEquipe: Record<string, Escrita> = { 'equipe-definir': definirEquipe };
export const leituras: Record<string, Leitura> = {};
export const escritas: Record<string, Escrita> = {};
