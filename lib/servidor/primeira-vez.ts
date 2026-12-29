import { sql, type SQL } from 'drizzle-orm';

export type PrimeiraVez = 'favorito' | 'visto' | 'nota' | 'dia';
/** Guarda a data da primeira vez; repetir ou desmarcar e marcar não muda nada. */
export const primeiraVez = (id: string, tipo: PrimeiraVez, alvo: string, em = Date.now()) => sql`insert or ignore into primeira_vez(usuario_id,tipo,alvo_id,criado_em) values(${id},${tipo},${alvo},${em})`;
export const contarPrimeiras = (tipo: PrimeiraVez) => (eu: string, de: number) => sql`(select count(*) from primeira_vez where usuario_id=${eu} and tipo=${tipo} and criado_em>=${de})`;
/** Conta que voltou em três dias diferentes. Amizades, reações e o pódio do bolão só somam essas, para conta criada em série não valer nada. */
export const contaReal = (id: SQL) => sql`(select count(*) from (select 1 from presencas pr where pr.usuario_id=${id} limit 3))=3`;
