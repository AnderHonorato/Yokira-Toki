import { converterVideo, enviarImagem, enviarVideo, lerVideo, NAO_LIDOS, precisaConverter, qualidadeDaAltura } from '@/lib/enviar-video';
import { numeroDoNome, qualidadeDoNome, type VideoReconhecido } from '@/lib/links-video';
import { idYoutube, paginaYoutube } from '@/lib/youtube';

export type Fase = 'lendo' | 'pronto' | 'convertendo' | 'enviando' | 'salvando' | 'salvo' | 'erro';
export type Item = {
 id: string; origem: string; video?: VideoReconhecido; arquivo?: File; toca: boolean; capa: string; capaBlob?: Blob; numero: number; titulo: string; qualidade: string; audio: '' | 'dublado' | 'legendado';
 segundos: number; corte: { inicio: number; fim: number }; fase: Fase; parte: number; erro: string;
};
export const novoItem = (dados: Partial<Item>): Item => ({ id: crypto.randomUUID(), origem: '', toca: true, capa: '', numero: 1, titulo: '', qualidade: 'Automática', audio: '', segundos: 0, corte: { inicio: 0, fim: 0 }, fase: 'pronto', parte: 0, erro: '', ...dados });
export const itemDoArquivo = (arquivo: File) => {
 const ruim = NAO_LIDOS.test(arquivo.name);
 return novoItem({ arquivo, origem: arquivo.name, numero: numeroDoNome(arquivo.name) || 0, qualidade: qualidadeDoNome(arquivo.name) || 'Automática', fase: ruim ? 'erro' : 'lendo', erro: ruim ? 'Navegadores não abrem este formato. Converta para MP4 (o HandBrake é grátis) e envie de novo.' : '' });
};
export async function conhecerArquivo(item: Item): Promise<Partial<Item>> {
 const v = await lerVideo(item.arquivo!);
 return { fase: 'pronto', toca: v.toca, segundos: v.duracao, corte: { inicio: 0, fim: v.duracao }, ...(v.capa ? { capa: URL.createObjectURL(v.capa), capaBlob: v.capa } : {}), ...(item.qualidade === 'Automática' && v.altura ? { qualidade: qualidadeDaAltura(v.altura) } : {}) };
}
/** Título público do vídeo, quando o serviço informa. Sem resposta, a pessoa escreve. */
export async function tituloDoLink(url: string) {
 const id = idYoutube(url); if (!id) return '';
 try { const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(paginaYoutube(id))); return r.ok ? String((await r.json() as { title?: string }).title || '').slice(0, 200) : ''; } catch { return ''; }
}
/** Cópia em 480p para quem usa dados móveis. Só vale a pena quando o original é maior. */
export const cabeVersaoLeve = (i: Item) => !!i.arquivo && Number.parseInt(i.qualidade) > 480;
export async function publicarVersaoLeve(item: Item, mudar: (m: Partial<Item>) => void, sinal: AbortSignal) {
 const { inicio, fim } = item.corte, cortado = item.segundos > 0 && (inicio > .5 || fim < item.segundos - .5);
 mudar({ fase: 'convertendo', parte: 0 }); const corpo = await converterVideo(item.arquivo!, { altura: 480, ...(cortado ? { inicio, fim } : {}) }, parte => mudar({ parte }), sinal);
 mudar({ fase: 'enviando', parte: 0 }); return enviarVideo(corpo, item.arquivo!.name.replace(/(\.[^.]*)?$/, '-480p.mp4'), parte => mudar({ parte }), sinal);
}
/** Deixa o vídeo e a capa com endereço definitivo: converte e corta se precisar, depois envia. */
export async function publicarMidia(item: Item, mudar: (m: Partial<Item>) => void, sinal: AbortSignal): Promise<{ tipo: VideoReconhecido['tipo']; url: string; capa: string; segundos: number }> {
 let capa = item.capa.startsWith('blob:') ? '' : item.capa;
 if (item.video) { if (item.capaBlob) { mudar({ fase: 'enviando', parte: 0 }); capa = await enviarImagem(item.capaBlob, sinal); } return { tipo: item.video.tipo, url: item.video.url, capa, segundos: item.segundos }; }
 let corpo: Blob = item.arquivo!; const { inicio, fim } = item.corte, cortado = item.segundos > 0 && (inicio > .5 || fim < item.segundos - .5);
 if (cortado || !item.toca || precisaConverter(item.arquivo!.name)) { mudar({ fase: 'convertendo', parte: 0 }); corpo = await converterVideo(item.arquivo!, cortado ? { inicio, fim } : {}, parte => mudar({ parte }), sinal); }
 mudar({ fase: 'enviando', parte: 0 });
 if (!item.capaBlob && !capa) { const v = await lerVideo(corpo); if (v.capa) item = { ...item, capaBlob: v.capa }; }
 const url = await enviarVideo(corpo, item.arquivo!.name, parte => mudar({ parte }), sinal);
 if (item.capaBlob) capa = await enviarImagem(item.capaBlob, sinal);
 return { tipo: 'direto', url, capa, segundos: cortado ? fim - inicio : item.segundos };
}
export async function acaoAcervo<T = { id: string }>(dados: Record<string, unknown>) {
 const r = await fetch('/api/yokira', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados) }), j = await r.json() as T & { erro?: string; error?: string };
 if (!r.ok) throw new Error(j.erro || j.error || 'Não foi possível salvar.'); return j;
}
export const minutos = (s: number, padrao: number) => s > 0 ? Math.max(1, Math.min(600, Math.round(s / 60))) : padrao;
