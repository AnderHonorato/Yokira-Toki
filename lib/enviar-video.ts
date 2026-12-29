import type { Conversion } from 'mediabunny';
import { qualidadeDaAltura } from './links-video';

const API = '/api/midia';
export type InfoVideo = { duracao: number; altura: number; toca: boolean; capa: Blob | null };
const erroDe = (texto: string, padrao: string) => { try { return (JSON.parse(texto) as { erro?: string }).erro || padrao; } catch { return padrao; } };
/** Abre o arquivo no próprio aparelho para descobrir duração, qualidade e tirar um quadro para a capa. */
export function lerVideo(arquivo: Blob, segundo?: number): Promise<InfoVideo> {
 return new Promise(certo => {
  const v = document.createElement('video'), url = URL.createObjectURL(arquivo); let acabou = false;
  const fim = (capa: Blob | null) => { if (acabou) return; acabou = true; clearTimeout(limite); const r = { duracao: Number.isFinite(v.duration) ? v.duration : 0, altura: v.videoHeight, toca: v.videoHeight > 0, capa }; v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); certo(r); };
  const limite = setTimeout(() => fim(null), 12_000);
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.onerror = () => fim(null);
  v.onloadeddata = () => { if (!v.videoHeight) { fim(null); return; } v.currentTime = segundo ?? Math.min(Math.max(1, (v.duration || 0) * .12), 240, Math.max(0, (v.duration || 0) - .1)); };
  v.onseeked = () => { try { const l = Math.min(960, v.videoWidth), c = document.createElement('canvas'); c.width = l; c.height = Math.round(l * v.videoHeight / v.videoWidth); c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height); c.toBlob(b => fim(b), 'image/webp', .86); } catch { fim(null); } };
  v.src = url;
 });
}
type Pedido = { corpo: Blob | string; aoSubir?: (n: number) => void; sinal: AbortSignal; cabecalhos?: Record<string, string> };
function mandar<T>(endereco: string, { corpo, aoSubir, sinal, cabecalhos }: Pedido) {
 return new Promise<T>((certo, errado) => {
  const x = new XMLHttpRequest(), parar = () => x.abort(); sinal.addEventListener('abort', parar, { once: true });
  const fim = (f: () => void) => { sinal.removeEventListener('abort', parar); f(); };
  x.open('POST', endereco); for (const [n, v] of Object.entries(cabecalhos || {})) x.setRequestHeader(n, v);
  x.upload.onprogress = e => aoSubir?.(e.loaded);
  x.onload = () => fim(() => x.status < 300 ? certo(JSON.parse(x.responseText) as T) : errado(Object.assign(new Error(erroDe(x.responseText, 'O envio falhou. Tente de novo.')), { definitivo: x.status < 500 || x.status === 503 })));
  x.onerror = () => fim(() => errado(new Error('A conexão caiu.'))); x.onabort = () => fim(() => errado(new DOMException('Cancelado', 'AbortError')));
  if (sinal.aborted) { fim(() => errado(new DOMException('Cancelado', 'AbortError'))); return; } x.send(corpo);
 });
}
export async function enviarImagem(imagem: Blob, sinal: AbortSignal) {
 const tipo = imagem.type || 'image/webp';
 return (await mandar<{ url: string }>(API, { corpo: imagem, sinal, cabecalhos: { 'Content-Type': tipo, 'X-Nome-Arquivo': 'capa.' + tipo.split('/')[1], 'X-Tamanho-Arquivo': String(imagem.size) } })).url;
}
/** Sobe três pedaços por vez e repete sozinho o que falhar. */
export async function enviarVideo(arquivo: Blob, nome: string, aoAndar: (parte: number) => void, sinal: AbortSignal) {
 const json = { 'Content-Type': 'application/json' }, mime = arquivo.type === 'video/webm' ? 'video/webm' : 'video/mp4', limpo = nome.replace(/\.[^.]*$/, '').replace(/[/\\\u0000-\u001f\u007f]/g, ' ').slice(0, 200) || 'video';
 const { id, envio, parte } = await mandar<{ id: string; envio: string; parte: number }>(API + '?etapa=iniciar', { corpo: JSON.stringify({ nome: `${limpo}.${mime === 'video/webm' ? 'webm' : 'mp4'}`, mime, tamanho: arquivo.size }), sinal, cabecalhos: json });
 const total = Math.ceil(arquivo.size / parte), etags: string[] = Array(total), subiu = Array<number>(total).fill(0); let proxima = 0;
 const uma = async () => {
  for (let i = proxima++; i < total; i = proxima++) for (let vez = 0; ; vez++) {
   try {
    const pedaco = arquivo.slice(i * parte, Math.min(arquivo.size, (i + 1) * parte));
    etags[i] = (await mandar<{ etag: string }>(`${API}?etapa=parte&id=${id}&envio=${encodeURIComponent(envio)}&n=${i + 1}`, { corpo: pedaco, sinal, cabecalhos: { 'Content-Type': 'application/octet-stream' }, aoSubir: n => { subiu[i] = n; aoAndar(Math.min(.99, subiu.reduce((a, b) => a + b, 0) / arquivo.size)); } })).etag; break;
   } catch (e) { if (sinal.aborted || vez >= 4 || (e as { definitivo?: boolean }).definitivo) throw e; await new Promise(r => setTimeout(r, 1000 * 2 ** vez)); }
  }
 };
 try { await Promise.all(Array.from({ length: Math.min(3, total) }, uma)); return (await mandar<{ url: string }>(API + '?etapa=concluir', { corpo: JSON.stringify({ id, envio, etags }), sinal, cabecalhos: json })).url; }
 catch (e) { void fetch(API + '?etapa=cancelar', { method: 'POST', headers: json, body: JSON.stringify({ id, envio }), keepalive: true }).catch(() => {}); throw e; }
}
export const precisaConverter = (nome: string) => !/\.(mp4|m4v|webm)$/i.test(nome);
export const NAO_LIDOS = /\.(avi|wmv|flv|mpe?g|3gp|rm|rmvb|vob)$/i;
/** Converte e corta no aparelho. Quando dá, só troca a embalagem, sem perder qualidade. */
export async function converterVideo(arquivo: File, corte: { inicio?: number; fim?: number; altura?: number }, aoAndar: (parte: number) => void, sinal: AbortSignal): Promise<Blob> {
 const m = await import('mediabunny'), entrada = new m.Input({ source: new m.BlobSource(arquivo), formats: m.ALL_FORMATS }), alvo = new m.BufferTarget(), saida = new m.Output({ format: new m.Mp4OutputFormat({ fastStart: 'in-memory' }), target: alvo });
 let c: Conversion;
 try { c = await m.Conversion.init({ input: entrada, output: saida, tracks: 'primary', ...(corte.altura ? { video: { height: corte.altura } } : {}), ...(corte.inicio || corte.fim ? { trim: { ...(corte.inicio ? { start: corte.inicio } : {}), ...(corte.fim ? { end: corte.fim } : {}) } } : {}) }); }
 catch { throw new Error('Este formato não abre no navegador. Converta para MP4 num programa como o HandBrake e envie de novo.'); }
 if (!c.isValid || c.discardedTracks.some(t => t.reason !== 'discarded_by_user' && !t.reason.startsWith('max_track'))) throw new Error('O navegador não consegue ler a imagem ou o som deste arquivo. Converta para MP4 (H.264 + AAC) num programa como o HandBrake.');
 const parar = () => void c.cancel(); sinal.addEventListener('abort', parar, { once: true }); c.onProgress = p => aoAndar(p);
 try { await c.execute(); } finally { sinal.removeEventListener('abort', parar); }
 if (sinal.aborted || !alvo.buffer) throw new DOMException('Cancelado', 'AbortError');
 return new Blob([alvo.buffer], { type: 'video/mp4' });
}
export { qualidadeDaAltura };
