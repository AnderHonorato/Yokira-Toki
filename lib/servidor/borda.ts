import { sql, type SQL } from 'drizzle-orm';
import { visualComPlano } from '../personalizacao-perfil';

const AGORA = sql`(unixepoch()*1000)`;
/**
 * A borda da foto em uma coluna só, para toda consulta que mostra uma pessoa. O relógio é o do banco:
 * a consulta pode ser montada uma vez e usada para sempre. `id` precisa ser a coluna do usuário.
 */
export const bordaSql = (id: SQL): SQL => sql`(select json_object('m',(select json_extract(visual,'$.moldura') from perfis_sociais where usuario_id=b.id),'x',max(0,b.xp)%100,
 'p',(select case when ate=0 or ate>${AGORA} then plano else 'apoio' end from apoiadores where usuario_id=b.id and ate is not null and (ate=0 or depois=-1 or ate+depois>${AGORA}))) from usuarios b where b.id=${id})`;
export type Borda = { moldura: string; progresso: number; premium?: boolean };
/** O plano é conferido a cada leitura: acabou o prazo, a borda do plano some em todos os lugares juntos. */
export function lerBorda(valor: unknown): Partial<Borda> {
 // Dentro de outro json_object o banco pode entregar a borda já aberta, conforme a versão dele.
 if (!valor) return {};
 const { m, x, p } = (typeof valor === 'string' ? JSON.parse(valor) : valor) as { m: string | null; x: number; p: string | null };
 return { moldura: visualComPlano('moldura', m, p), progresso: Number(x) || 0, ...(p === 'yokira' ? { premium: true } : {}) };
}
/** Troca a coluna crua `borda` pelos três dados que a tela usa. */
export function comBorda<T extends { borda?: unknown }>({ borda, ...resto }: T) { return { ...resto, ...lerBorda(borda) }; }
