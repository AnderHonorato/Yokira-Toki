/** Um código por pessoa e plano: aparece no extrato e na fila da equipe, sem revelar quem é. */
export async function codigoPedido(usuarioId: string, plano: string) {
 const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`yokira:${plano}:${usuarioId}`)));
 return `YK${plano === 'yokira' ? 'Y' : 'A'}${[...h.slice(0, 7)].map(b => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[b % 32]).join('')}`;
}
/** Tira o primeiro valor de um texto como "R$ 14,90 por mês", em centavos. */
export function centavosDoPreco(preco: string) {
 const m = /(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/.exec(preco || ''); if (!m) return 0;
 return Number(m[1].replaceAll('.', '')) * 100 + Number((m[2] || '').padEnd(2, '0') || 0);
}
const simples = (t: string, max: number) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim().slice(0, max).toUpperCase();
const campo = (id: string, v: string) => id + String(v.length).padStart(2, '0') + v;
export function crc16(t: string) {
 let c = 0xffff; for (let i = 0; i < t.length; i++) { c ^= t.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; }
 return c.toString(16).toUpperCase().padStart(4, '0');
}
/** Pix copia e cola estático (padrão BR Code do Banco Central). Sem valor, quem paga digita. */
export function pixCopiaECola({ chave, nome, cidade, centavos, codigo }: { chave: string; nome: string; cidade: string; centavos: number; codigo: string }) {
 const base = campo('00', '01') + campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', chave.trim())) + campo('52', '0000') + campo('53', '986') + (centavos > 0 ? campo('54', (centavos / 100).toFixed(2)) : '')
  + campo('58', 'BR') + campo('59', simples(nome, 25) || 'YOKIRA') + campo('60', simples(cidade, 15) || 'BRASIL') + campo('62', campo('05', codigo.replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***')) + '6304';
 return base + crc16(base);
}
