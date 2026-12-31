// Põe no catálogo animes que ainda não têm episódio, só com o trailer oficial.
// Uso: node scripts/adicionar-trailers.mjs scripts/lotes/AAAA-MM-DD.json   (o nome do arquivo é a data de entrada)
// Cada item do lote traz: anilist, slug, nome, nomes, generos, sinopse e, se quiser, pistas, trailer e episodios (quando a soma das continuações misturar séries diferentes).
// O trailer só entra se estiver no ar e em canal conhecido; canal novo precisa ser conferido e posto em CANAIS.
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const CANAIS = ['Attack on Titan Official', 'Aniplex USA', 'アニプレックス チャンネル', 'Crunchyroll', 'TOHO animation チャンネル', '東宝MOVIEチャンネル', 'バンダイナムコフィルムワークス チャンネル', 'mediafactory', 'KADOKAWAanime', 'avex pictures', 'Netflix Japan', 'Netflix Anime', 'Netflix', 'MBS Animation 公式チャンネル', 'TVアニメ【推しの子】公式チャンネル', 'MAPPA CHANNEL', '“GACHIAKUTA” Anime Official Channel', 'TMSアニメ公式チャンネル', 'TVアニメ「とんがり帽子のアトリエ」公式', 'TWIN ENGINE', 'vizmedia', 'Warner Bros. Japan Anime', 'ぽにきゃん-Anime PONY CANYON', 'SHOCHIKU animeチャンネル【公式】', 'TBSアニメ', '炎炎ノ消防隊', 'shonenjump_official', 'Sentai', 'NIS America', 'GKIDS Films', '【フジテレビ】アニメ公式チャンネル', 'アニメ「黒子のバスケ」公式YouTubeチャンネル', 'Sentai Filmworks', 'VAP Official', 'isekai channel @バンダイナムコフィルムワークス'];
const lote = process.argv[2], dia = basename(lote, '.json'); if (!/^\d{4}-\d\d-\d\d$/.test(dia)) throw new Error('O arquivo precisa se chamar AAAA-MM-DD.json');
const raiz = new URL('../', import.meta.url), destino = new URL('lib/catalogo-trailers.ts', raiz), itens = JSON.parse(readFileSync(lote, 'utf8'));
const texto = existsSync(destino) ? readFileSync(destino, 'utf8') : '', velhos = [...texto.matchAll(/^ (\{.*\}),$/gm)].map(m => JSON.parse(m[1])), antigos = readFileSync(new URL('lib/catalogo.ts', raiz), 'utf8');
const pausa = ms => new Promise(r => setTimeout(r, ms));
async function anilist(ids) {
 const saida = new Map();
 for (let i = 0; i < ids.length; i += 25) {
  const query = `{Page(perPage:50){media(id_in:[${ids.slice(i, i + 25)}],type:ANIME){id format status episodes duration averageScore seasonYear isAdult coverImage{extraLarge} trailer{id site} relations{edges{relationType node{id type format}}}}}}`;
  const r = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) });
  if (!r.ok) throw new Error(`AniList ${r.status}`); for (const m of (await r.json()).data.Page.media) saida.set(m.id, m); await pausa(900);
 }
 return saida;
}
// O mesmo anime pode já estar no site com outro endereço: compara todos os nomes conhecidos.
const chave = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), pistas = readFileSync(new URL('lib/pistas.ts', raiz), 'utf8');
const conhecidos = new Set([...[...antigos.matchAll(/"nome": "([^"]+)"/g)].map(m => m[1]), ...[...pistas.matchAll(/^ '[\w-]+': \{ nomes: '([^']+)'/gm)].flatMap(m => m[1].split(', '))].map(chave));
const repetido = x => [x.nome, ...x.nomes.split(', ')].some(n => conhecidos.has(chave(n))) && (console.log('FORA', x.nome, 'já está no site com outro endereço'), true);
const novos = itens.filter(x => !velhos.some(v => v.slug === x.slug) && !antigos.includes(`"slug": "${x.slug}"`) && !repetido(x)); console.log(`${novos.length} novos de ${itens.length}`); if (!novos.length) process.exit();
const fichas = await anilist(novos.map(x => x.anilist)), vistos = new Map(fichas), dono = new Map(novos.map(x => [x.slug, new Set([x.anilist])]));
// A página vale pela história inteira: soma os episódios de todas as temporadas ligadas.
for (let volta = 0; volta < 9; volta++) {
 for (const s of dono.values()) for (const id of [...s]) for (const e of vistos.get(id)?.relations.edges || []) if (e.relationType === 'SEQUEL' && e.node.type === 'ANIME') s.add(e.node.id);
 const faltam = [...new Set([...dono.values()].flatMap(s => [...s]))].filter(id => !vistos.has(id)); if (!faltam.length) break;
 for (const [id, m] of await anilist(faltam)) vistos.set(id, m);
}
const b = await chromium.launch(), p = await b.newPage(), entram = []; let id = Math.max(20, ...velhos.map(v => Number(v.id)));
for (const x of novos) {
 const m = fichas.get(x.anilist), trailer = (x.trailer || (m?.trailer?.site === 'youtube' ? m.trailer.id : '')).trim();
 if (!m || m.isAdult || !/^[\w-]{11}$/.test(trailer)) { console.log('FORA', x.nome, 'sem ficha ou trailer'); continue; }
 const o = await fetch(`https://www.youtube.com/oembed?format=json&url=https://youtu.be/${trailer}`).then(r => r.ok ? r.json() : null).catch(() => null);
 if (!o) { console.log('FORA', x.nome, 'trailer fora do ar'); continue; }
 if (!CANAIS.includes(o.author_name)) { console.log('FORA', x.nome, 'canal não conferido:', o.author_name); continue; }
 const capa = Buffer.from(await (await fetch(m.coverImage.extraLarge)).arrayBuffer()).toString('base64');
 const webp = await p.evaluate(async d => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + d; await i.decode(); const c = document.createElement('canvas'), r = Math.min(400 / i.width, 1), h = Math.min(Math.round(i.height * r), 600); c.width = Math.round(i.width * r); c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, Math.round(i.height * r)); return c.toDataURL('image/webp', .8).split(',')[1]; }, capa);
 writeFileSync(new URL(`public/arte/${x.slug}.webp`, raiz), Buffer.from(webp, 'base64'));
 const partes = [...dono.get(x.slug)].map(i => vistos.get(i)).filter(t => t && ['TV', 'ONA', 'TV_SHORT'].includes(t.format)), filme = m.format === 'MOVIE';
 entram.push({ id: String(++id), slug: x.slug, nome: x.nome, nomes: x.nomes, sinopse: x.sinopse, ano: m.seasonYear, nota: Math.round(m.averageScore) / 10, generos: x.generos, ...(filme ? { filme } : {}), ...(partes.some(t => t.status === 'RELEASING') ? { noAr: true } : {}), episodios: filme ? 1 : x.episodios ? x.episodios : partes.filter(t => ['FINISHED', 'RELEASING'].includes(t.status)).reduce((n, t) => n + (t.episodes || 0), 0), duracao: m.duration || 24, trailer, entrou: dia, ...(x.pistas ? { pistas: x.pistas } : {}) });
 console.log('ok', x.nome, '|', entram.at(-1).episodios, 'ep. |', o.author_name);
}
await b.close();
writeFileSync(destino, `/** Animes que entraram só com o trailer oficial. Gerado por scripts/adicionar-trailers.mjs: não mude o \`id\` de quem já está aqui. */
export type FichaTrailer = { id: string; slug: string; nome: string; nomes: string; sinopse: string; ano: number; nota: number; generos: string[]; filme?: boolean; noAr?: boolean; episodios: number; duracao: number; trailer: string; entrou: string; pistas?: string };
export const TRAILERS: FichaTrailer[] = [
${[...velhos, ...entram].map(v => ` ${JSON.stringify(v)},`).join('\n')}
];
`);
// Vai para o navegador, então leva só o que a busca por descrição usa.
writeFileSync(new URL('lib/pistas-trailers.ts', raiz), `/** Gerado por scripts/adicionar-trailers.mjs, a partir dos lotes. */
export const PISTAS_TRAILERS: [nome: string, slug: string, pistas: string][] = [
${[...velhos, ...entram].filter(v => v.pistas).map(v => ` ${JSON.stringify([v.nome, v.slug, v.pistas])},`).join('\n')}
];
`);
if (entram.length) execFileSync(process.execPath, [new URL('scripts/imagens-partilha.mjs', raiz).pathname, ...entram.map(e => e.slug)], { stdio: 'inherit' });
