import { sql } from 'drizzle-orm';
import { PADRAO_CODIGO } from '../erros';
import type { Db } from './permissoes';
import { ErroApi, texto } from './validacao';

/** Tira o que pode identificar alguém antes de guardar. */
export const limparErro = (t: string) => t.replace(/[^\s@'"<(]+@[^\s@'">)]+/g, '[e-mail]').replace(/params:[\s\S]*/i, '').replace(/[A-Za-z0-9_-]{32,}/g, '[código]').slice(0, 1200);
/** A causa costuma vir dentro do erro do banco: mostra a mais funda. */
export function detalharErro(erro: unknown) {
 let e = erro; for (let i = 0; e instanceof Error && e.cause && i < 5; i++) e = e.cause;
 return limparErro(e instanceof Error ? `${e.name}: ${e.message}` : String(e)).replace(/\s+/g, ' ').slice(0, 170);
}
/** Uma linha por código: a tabela nunca passa da quantidade de códigos que existem. */
export async function registrarFalhaSite(db: Db, p: Record<string, unknown>) {
 const codigo = texto(p.codigo, 'Código', 4, 30), detalhe = texto(p.detalhe ?? '', 'Detalhe', 0, 200);
 if (!PADRAO_CODIGO.test(codigo)) throw new ErroApi('Código desconhecido.');
 await db.run(sql`insert into falhas_site(codigo,detalhe,quantidade,ultima_em) values(${codigo},${detalhe},1,${Date.now()})
  on conflict(codigo) do update set detalhe=excluded.detalhe,quantidade=quantidade+1,ultima_em=excluded.ultima_em where excluded.ultima_em-ultima_em>10000`);
 return { ok: true };
}
export const listarFalhasSite = (db: Db) => db.all<{ codigo: string; detalhe: string; quantidade: number; ultimaEm: number }>(sql`select codigo,detalhe,quantidade,ultima_em ultimaEm from falhas_site order by ultima_em desc limit 30`);
