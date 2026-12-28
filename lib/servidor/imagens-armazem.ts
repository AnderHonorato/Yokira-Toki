import { Buffer } from 'node:buffer';
import { sql, type SQL } from 'drizzle-orm';
import type { Db } from './permissoes';

/** Cada linha do D1 aceita até 2 MB; 1,2 milhão de letras deixa folga. Múltiplo de 4 para o base64 não quebrar. */
const PARTE = 1_200_000;
/** Sem R2, o arquivo vai para o próprio banco. A chave `d1:` diz de onde ler depois. */
export const novaChave = (bucket?: R2Bucket) => `${bucket ? 'comunidade/' : 'd1:'}${crypto.randomUUID()}`;
export function gravarPartes(id: string, bytes: Uint8Array): SQL[] {
 const texto = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64'), partes: SQL[] = [];
 for (let i = 0; i * PARTE < texto.length; i++) partes.push(sql`insert into imagem_partes(imagem_id,parte,dados) select ${id},${i},${texto.slice(i * PARTE, (i + 1) * PARTE)} where exists(select 1 from chat_imagens where id=${id})`);
 return partes;
}
export async function lerPartes(db: Db, id: string): Promise<Uint8Array | null> {
 const partes = await db.all<{ dados: string }>(sql`select dados from imagem_partes where imagem_id=${id} order by parte`);
 return partes.length ? new Uint8Array(Buffer.from(partes.map(p => p.dados).join(''), 'base64')) : null;
}
