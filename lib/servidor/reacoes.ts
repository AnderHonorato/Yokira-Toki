import { sql, type SQL } from 'drizzle-orm';
import { REACOES_MENSAGEM } from '../comunidade';
import { preparar, visivelPara, type Escrita, type Leitura } from './comunidade-base';
import { loteAtomico } from './permissoes';
import { ErroApi, identificador } from './validacao';

export type LugarReacao = 'chat' | 'clube' | 'episodio' | 'privada';
/** Contagem por tipo em JSON, com a marca da própria pessoa. */
export const reacoesSql = (lugar: LugarReacao, alvo: SQL, eu: string) => sql`(select json_group_array(json_object('tipo',tipo,'total',total,'minha',minha)) from
 (select tipo,count(*) total,max(usuario_id=${eu}) minha from reacoes where lugar=${lugar} and alvo_id=${alvo} group by tipo order by total desc,tipo)) reacoes`;
export type Reacao = { tipo: string; total: number; minha: number };
export const comReacoes = <T extends { reacoes: string }>(l: T) => ({ ...l, reacoes: JSON.parse(l.reacoes || '[]') as Reacao[] });
const ALCANCE: Record<LugarReacao, (id: string, eu: string) => SQL> = {
 chat: (id, eu) => sql`select 1 from chat_mensagens m join usuarios u on u.id=m.autor_id where m.id=${id} and m.oculto=0 and ${visivelPara(eu)}`,
 clube: (id, eu) => sql`select 1 from clube_mensagens m join usuarios u on u.id=m.autor_id where m.id=${id} and ${visivelPara(eu)} and exists(select 1 from clube_membros where titulo_id=m.titulo_id and usuario_id=${eu})`,
 episodio: (id, eu) => sql`select 1 from comentarios_episodio m join usuarios u on u.id=m.autor_id where m.id=${id} and ${visivelPara(eu)}`,
 privada: (id, eu) => sql`select 1 from mensagens_privadas m join usuarios u on u.id=m.autor_id where m.id=${id} and (m.autor_id=${eu} or m.para_id=${eu}) and ${visivelPara(eu)}`,
};
const reagir: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario, 60);
 const lugar = p.lugar as LugarReacao, id = identificador(p.id), eu = usuario.id;
 if (!Object.hasOwn(ALCANCE, String(p.lugar))) throw new ErroApi('Não dá para reagir aqui.');
 if (p.tipo === null) { await loteAtomico(db, [sql`delete from reacoes where lugar=${lugar} and alvo_id=${id} and usuario_id=${eu}`]); return { ok: true }; }
 if (!REACOES_MENSAGEM.some(r => r.id === p.tipo)) throw new ErroApi('Reação inválida.');
 const [r] = await loteAtomico(db, [sql`insert into reacoes(lugar,alvo_id,usuario_id,tipo,criado_em) select ${lugar},${id},${eu},${String(p.tipo)},${Date.now()} where exists(${ALCANCE[lugar](id, eu)})
  on conflict(lugar,alvo_id,usuario_id) do update set tipo=excluded.tipo,criado_em=excluded.criado_em returning tipo`]);
 if (!r.results.length) throw new ErroApi('Essa mensagem já não existe.', 404);
 return { ok: true };
};
export const leituras: Record<string, Leitura> = {};
export const escritas: Record<string, Escrita> = { 'mensagem-reagir': reagir };
