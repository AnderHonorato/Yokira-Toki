import { sql } from 'drizzle-orm';
import type { Leitura } from './comunidade-base';

export type NotasComunidade = Record<string, [media: number, votos: number]>;
let guardadas: { em: number; notas: NotasComunidade } | null = null;
/** Média das notas que as pessoas dão na própria lista. É a mesma para todos, então fica guardada por cinco minutos. */
export const lerNotas: Leitura = async db => {
 if (!guardadas || Date.now() - guardadas.em > 300_000) {
  const linhas = await db.all<{ id: string; media: number; votos: number }>(sql`select l.titulo_id id,round(avg(l.nota),1) media,count(*) votos from lista l join usuarios u on u.id=l.usuario_id where l.nota is not null and u.suspenso=0 group by l.titulo_id`);
  guardadas = { em: Date.now(), notas: Object.fromEntries(linhas.map(l => [l.id, [l.media, l.votos]])) };
 }
 return { notas: guardadas.notas };
};
export const esquecerNotas = () => { guardadas = null; };
