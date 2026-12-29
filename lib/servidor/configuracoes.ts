import { sql } from 'drizzle-orm';
import type { Db } from './permissoes';

/** Lê um ajuste do site; valor ausente ou estragado vale o padrão. */
export async function lerConfiguracao<T extends object>(db: Db, chave: string, padrao: T): Promise<T> {
 const [linha] = await db.all<{ valor: string }>(sql`select valor from configuracoes where chave=${chave}`);
 try { return { ...padrao, ...JSON.parse(linha?.valor || '{}') }; } catch { return padrao; }
}
export const gravarConfiguracao = (chave: string, valor: object) => sql`insert into configuracoes(chave,valor,atualizado_em) values(${chave},${JSON.stringify(valor)},${Date.now()})
 on conflict(chave) do update set valor=excluded.valor,atualizado_em=excluded.atualizado_em`;
