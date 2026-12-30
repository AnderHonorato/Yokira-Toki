import * as plataforma from 'cloudflare:workers';
import { CANAIS, combina, type VideoOficial } from '../canais-oficiais';
import type { Escrita, Leitura } from './comunidade-base';
import { ErroApi } from './validacao';

const chave = () => (plataforma.env as unknown as { YOUTUBE_API_KEY?: string }).YOUTUBE_API_KEY || '', prazo = (ms = 7000) => ({ signal: AbortSignal.timeout(ms) });
const texto = (t: string) => t.replace(/&(amp|lt|gt|quot|#39);/g, (_, x: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[x]!);
/** Sem chave: o canal só informa os 15 vídeos mais novos. */
async function recentes(canal: string, busca: string): Promise<VideoOficial[] | null> {
 for (let i = 0; i < 2; i++) try {
  const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${canal}`, prazo(5000)); if (!r.ok) continue;
  return (await r.text()).split('<entry>').slice(1).flatMap(e => { const id = /<yt:videoId>([\w-]{11})</.exec(e)?.[1], titulo = texto(/<title>([^<]*)</.exec(e)?.[1] || ''); return id && combina(titulo, busca) ? [{ id, canal, titulo, em: Date.parse(/<published>([^<]*)</.exec(e)?.[1] || '') || 0, segundos: 0, brasil: null }] : []; });
 } catch { /* Tenta mais uma vez. */ }
 return null;
}
type Detalhe = { id: string; snippet: { title: string; publishedAt: string }; status: { embeddable?: boolean }; contentDetails: { duration: string; regionRestriction?: { allowed?: string[]; blocked?: string[] } } };
async function completa(canal: string, busca: string): Promise<VideoOficial[]> {
 const api = 'https://www.googleapis.com/youtube/v3/', q = (o: Record<string, string>) => new URLSearchParams({ ...o, key: chave() });
 const r = await fetch(`${api}search?${q({ part: 'id', type: 'video', videoEmbeddable: 'true', maxResults: '25', channelId: canal, q: busca })}`, prazo());
 if (!r.ok) throw new ErroApi(r.status === 403 ? 'O limite de buscas de hoje acabou ou a chave não vale. Tente amanhã.' : 'A busca não respondeu. Tente de novo.', 502);
 const ids = ((await r.json()) as { items?: { id: { videoId: string } }[] }).items?.map(i => i.id.videoId) || []; if (!ids.length) return [];
 const d = await fetch(`${api}videos?${q({ part: 'snippet,status,contentDetails', id: ids.join(',') })}`, prazo()); if (!d.ok) throw new ErroApi('A busca não respondeu. Tente de novo.', 502);
 return ((await d.json()) as { items: Detalhe[] }).items.filter(v => v.status.embeddable !== false).map(v => {
  const l = v.contentDetails.regionRestriction, t = /^P(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v.contentDetails.duration);
  return { id: v.id, canal, titulo: texto(v.snippet.title), em: Date.parse(v.snippet.publishedAt), segundos: t ? Number(t[1] || 0) * 3600 + Number(t[2] || 0) * 60 + Number(t[3] || 0) : 0, brasil: l?.allowed ? l.allowed.includes('BR') : !l?.blocked?.includes('BR') };
 }).sort((a, b) => Number(b.brasil) - Number(a.brasil));
}
/** Só procura em canais de quem tem os direitos. */
const buscar: Leitura = async (_db, _usuario, q) => {
 const busca = (q.get('q') || '').trim().slice(0, 100), canal = q.get('canal') || '';
 if (busca.length < 2) throw new ErroApi('Escreva o nome do anime.');
 if (canal && !CANAIS.some(c => c.id === canal)) throw new ErroApi('Canal desconhecido.');
 if (chave() && canal) return { videos: await completa(canal, busca), completa: true, falhou: 0 };
 const lidos: (VideoOficial[] | null)[] = []; for (const c of canal ? CANAIS.filter(x => x.id === canal) : CANAIS) lidos.push(await recentes(c.id, busca));
 return { videos: lidos.flatMap(x => x || []).sort((a, b) => b.em - a.em), completa: false, falhou: lidos.filter(x => !x).length };
};
export const leituras: Record<string, Leitura> = {}, escritas: Record<string, Escrita> = {}, escritasEquipe: Record<string, Escrita> = {};
export const leiturasEquipe: Record<string, Leitura> = { 'canais-oficiais': buscar };
