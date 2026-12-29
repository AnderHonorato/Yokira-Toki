import { capaYoutube, ehYoutube, enderecoYoutube, idYoutube } from './youtube';

export type VideoReconhecido = { tipo: 'direto' | 'drive' | 'incorporado'; url: string; origem: string; capa?: string };
export type Leitura = { video: VideoReconhecido } | { erro: string };
export const ARQUIVOS_DE_VIDEO = /\.(mp4|m4v|webm|mov|mkv|ogv|m3u8|ts|avi|wmv|flv|mpe?g|3gp)$/i;
const TOCA_DIRETO = /\.(mp4|m4v|webm|mov|mkv|ogv|m3u8)$/i;
type Regra = [origem: string, casa: RegExp, montar: (u: URL, partes: string[]) => Omit<VideoReconhecido, 'origem'> | null];
const quadro = (url: string, capa?: string) => ({ tipo: 'incorporado' as const, url, ...(capa ? { capa } : {}) });
/** Transforma o link comum, o de compartilhar ou o de incorporar no endereço que abre dentro do player. */
const REGRAS: Regra[] = [
 ['Google Drive', /^(?:drive|docs)\.google\.com$/, (u, p) => { const id = p[p.indexOf('d') + 1] && p.includes('d') ? p[p.indexOf('d') + 1] : u.searchParams.get('id'); return id && /^[\w-]{10,200}$/.test(id) ? { tipo: 'drive', url: `https://drive.google.com/file/d/${id}/preview`, capa: `https://drive.google.com/thumbnail?id=${id}&sz=w640` } : null; }],
 ['Vimeo', /(?:^|\.)vimeo\.com$/, (u, p) => { const i = p.findIndex(x => /^\d{5,}$/.test(x)); if (i < 0) return null; const h = u.searchParams.get('h') || (/^[\da-f]{8,}$/i.test(p[i + 1] || '') ? p[i + 1] : ''); return quadro(`https://player.vimeo.com/video/${p[i]}${h ? `?h=${h}` : ''}`); }],
 ['Dailymotion', /(?:^|\.)dailymotion\.com$|^dai\.ly$/, (u, p) => { const id = (u.searchParams.get('video') || p[p.indexOf('video') + 1] || p[0] || '').split('_')[0]; return /^[a-z\d]{5,12}$/i.test(id) ? quadro(`https://geo.dailymotion.com/player.html?video=${id}`, `https://www.dailymotion.com/thumbnail/video/${id}`) : null; }],
 ['Streamable', /(?:^|\.)streamable\.com$/, (_u, p) => { const id = p.at(-1); return id && /^[a-z\d]{4,10}$/i.test(id) ? quadro(`https://streamable.com/e/${id}`) : null; }],
 ['OK.ru', /(?:^|\.)ok\.ru$/, (_u, p) => { const id = p.find(x => /^\d{6,}$/.test(x)); return id ? quadro(`https://ok.ru/videoembed/${id}`) : null; }],
 ['Internet Archive', /(?:^|\.)archive\.org$/, (u, p) => TOCA_DIRETO.test(u.pathname) && p[0] === 'download' ? { tipo: 'direto', url: u.href } : p[1] ? quadro(`https://archive.org/embed/${p[1]}`) : null],
 ['Bunny Stream', /(?:^|\.)mediadelivery\.net$/, (u, p) => p.length >= 3 ? quadro(`https://${u.hostname}/embed/${p[1]}/${p[2]}`) : null],
 ['Dropbox', /(?:^|\.)dropbox\.com$/, u => { u.searchParams.delete('dl'); u.searchParams.set('raw', '1'); return { tipo: 'direto', url: u.href }; }],
 ['Facebook', /(?:^|\.)facebook\.com$|^fb\.watch$/, u => u.pathname.startsWith('/plugins/') ? quadro(u.href) : quadro(`https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u.href)}&show_text=false`)],
 ['Twitch', /(?:^|\.)twitch\.tv$/, () => null],
];
export function reconhecerVideo(texto: string): Leitura {
 let valor = texto.trim();
 const dentro = /<iframe[^>]*\ssrc=["']([^"']+)["']/i.exec(valor); if (dentro) valor = dentro[1].replace(/&amp;/g, '&');
 if (valor.startsWith('//')) valor = 'https:' + valor;
 if (/^\/(?!\/)/.test(valor)) return { video: { tipo: 'direto', url: valor, origem: 'Arquivo do site' } };
 if (!/^[a-z][a-z\d+.-]*:/i.test(valor)) valor = 'https://' + valor;
 let u: URL; try { u = new URL(valor); } catch { return { erro: 'Isto não parece um link.' }; }
 if (u.protocol === 'http:') u.protocol = 'https:';
 if (u.protocol !== 'https:' || !u.hostname.includes('.') || u.username || u.password) return { erro: 'Isto não parece um link de vídeo.' };
 if (ehYoutube(u.href)) { const id = idYoutube(u.href); return id ? { video: { ...quadro(enderecoYoutube(id), capaYoutube(id)), origem: 'YouTube' } } : { erro: 'Este é um canal ou playlist. Cole o link de um vídeo.' }; }
 const partes = u.pathname.split('/').filter(Boolean), regra = REGRAS.find(r => r[1].test(u.hostname));
 if (regra) { const v = regra[2](u, partes); return v ? { video: { ...v, origem: regra[0] } } : { erro: regra[0] === 'Twitch' ? 'A Twitch não permite tocar assim. Baixe o vídeo e envie o arquivo.' : `Não achei o vídeo neste link do ${regra[0]}.` }; }
 if (ARQUIVOS_DE_VIDEO.test(u.pathname)) return TOCA_DIRETO.test(u.pathname) ? { video: { tipo: 'direto', url: u.href, origem: 'Arquivo na internet' } } : { erro: 'Navegadores não tocam este formato por link. Baixe e envie o arquivo para converter.' };
 return { video: { ...quadro(u.href), origem: u.hostname.replace(/^www\./, '') } };
}
/** Um por linha, ou códigos de incorporar colados juntos. */
export function separarLinks(texto: string) {
 const quadros = texto.match(/<iframe[\s\S]*?(?:<\/iframe>|\/>)/gi) || [], resto = texto.replace(/<iframe[\s\S]*?(?:<\/iframe>|\/>)/gi, '\n');
 return [...new Set([...quadros, ...resto.split(/\s+/)].map(x => x.trim()).filter(x => x.length > 3))];
}
/** Número do episódio pelo nome do arquivo: S01E05, Ep 5, Episódio 05, ou um número solto que não seja qualidade nem ano. */
export function numeroDoNome(nome: string): number | null {
 const s = nome.replace(ARQUIVOS_DE_VIDEO, ''), claro = /(?:s\d{1,2}\s*e|\bepis[oó]dio\s*|\bep(?:\.|\s|_|-)*|\be)(\d{1,4})\b/i.exec(s) || /#\s*(\d{1,4})\b/.exec(s);
 if (claro) return Number(claro[1]) || null;
 const soltos = [...s.replace(/\b(?:\d{3,4}p|x26[45]|h\.?26[45]|(?:19|20)\d{2}|\d+bits?)\b/gi, ' ').matchAll(/(?:^|[\s_.\-[(])(\d{1,4})(?=$|[\s_.\-\])v])/g)];
 return soltos.length ? Number(soltos.at(-1)![1]) || null : null;
}
export function qualidadeDoNome(nome: string) { return /\b(2160|1440|1080|720|480|360)p\b/i.exec(nome)?.[0].toLowerCase() ?? (/\b4k\b/i.test(nome) ? '2160p' : null); }
export const qualidadeDaAltura = (h: number) => h >= 2000 ? '2160p' : h >= 1300 ? '1440p' : h >= 900 ? '1080p' : h >= 640 ? '720p' : h >= 420 ? '480p' : '360p';
