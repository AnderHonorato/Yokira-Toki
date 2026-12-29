import { sql } from 'drizzle-orm';

export type PrimeiraVez = 'favorito' | 'visto' | 'nota';
/** Guarda a data da primeira vez; repetir ou desmarcar e marcar não muda nada. */
export const primeiraVez = (id: string, tipo: PrimeiraVez, alvo: string, em = Date.now()) => sql`insert or ignore into primeira_vez(usuario_id,tipo,alvo_id,criado_em) values(${id},${tipo},${alvo},${em})`;
export const contarPrimeiras = (tipo: PrimeiraVez) => (eu: string, de: number) => sql`(select count(*) from primeira_vez where usuario_id=${eu} and tipo=${tipo} and criado_em>=${de})`;
