import { sql } from 'drizzle-orm';
import { PADRAO_CODIGO } from '../erros';
import type { Db } from './permissoes';
import { ErroApi, texto } from './validacao';

/** Uma linha por código: a tabela nunca passa da quantidade de códigos que existem. */
export async function registrarFalhaSite(db: Db, p: Record<string, unknown>) {
 const codigo = texto(p.codigo, 'Código', 4, 30), detalhe = texto(p.detalhe ?? '', 'Detalhe', 0, 200);
 if (!PADRAO_CODIGO.test(codigo)) throw new ErroApi('Código desconhecido.');
 await db.run(sql`insert into falhas_site(codigo,detalhe,quantidade,ultima_em) values(${codigo},${detalhe},1,${Date.now()})
  on conflict(codigo) do update set detalhe=excluded.detalhe,quantidade=quantidade+1,ultima_em=excluded.ultima_em where excluded.ultima_em-ultima_em>10000`);
 return { ok: true };
}
export const listarFalhasSite = (db: Db) => db.all<{ codigo: string; detalhe: string; quantidade: number; ultimaEm: number }>(sql`select codigo,detalhe,quantidade,ultima_em ultimaEm from falhas_site order by ultima_em desc limit 30`);
