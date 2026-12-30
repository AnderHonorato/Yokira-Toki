// Gera as imagens de 1200x630 que aparecem ao enviar um link em conversas. Rode depois de mudar as capas do catálogo inicial.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { writeFileSync, unlinkSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = fileURLToPath(new URL('../public/', import.meta.url)), fonte = readFileSync(new URL('../lib/catalogo.ts', import.meta.url), 'utf8').split('export const editoriais')[0];
const itens = [...fonte.matchAll(/"slug": "([^"]+)",\s*"nome": ("(?:[^"\\]|\\.)+")/g)].map(m => ({ slug: m[1], nome: JSON.parse(m[2]), fundo: `arte/${m[1]}-capa.webp`, capa: `arte/${m[1]}.webp` }));
for (const m of readFileSync(new URL('../lib/catalogo-trailers.ts', import.meta.url), 'utf8').matchAll(/^ (\{.*\}),$/gm)) { const t = JSON.parse(m[1]); itens.push({ slug: t.slug, nome: t.nome, fundo: `arte/${t.slug}.webp`, capa: `arte/${t.slug}.webp` }); }
itens.push({ slug: 'yokira', nome: 'Yōkira', fundo: 'arte/cenarios/01-sakura-luar.webp', capa: '', marca: true });
// Com nomes no comando, refaz só esses.
const so = process.argv.slice(2); if (so.length) itens.splice(0, itens.length, ...itens.filter(i => so.includes(i.slug)));
const pagina = i => `<style>@font-face{font-family:F;src:url(fontes/fraunces-latin.woff2);unicode-range:U+0-FF}@font-face{font-family:F;src:url(fontes/fraunces.woff2);unicode-range:U+100-24F}@font-face{font-family:I;src:url(fontes/inter-latin.woff2)}*{margin:0;box-sizing:border-box}body{position:relative;width:1200px;height:630px;overflow:hidden;background:#080b13;color:#fff;font-family:I}
.f{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 25%}.v{position:absolute;inset:0;background:linear-gradient(90deg,#070912f2 0,#070912b8 46%,#07091240 100%),linear-gradient(0deg,#070912c9,transparent 55%)}
.p{position:absolute;right:76px;top:70px;height:490px;aspect-ratio:2/3;object-fit:cover;border-radius:26px;box-shadow:0 34px 80px #000c,0 0 0 2px #ffffff38}.t{position:absolute;left:72px;bottom:70px;width:${i.marca ? 1000 : 640}px}
h1{font:600 ${i.marca ? 168 : i.nome.length > 22 ? 66 : i.nome.length > 12 ? 82 : 104}px/1.04 F;letter-spacing:-.02em;text-shadow:0 6px 40px #000a;text-wrap:balance}p{margin-top:22px;font-size:32px;color:#dfe6fb}.m{position:absolute;left:72px;top:62px;display:flex;align-items:center;gap:16px;font:600 38px F}.m img{width:68px}</style>
<img class="f" src="${i.fundo}"><div class="v"></div>${i.capa ? `<img class="p" src="${i.capa}">` : ''}<div class="m"><img src="marca/emblema-192.png" onerror="this.src='marca/emblema-180.png'">${i.marca ? '' : 'Yōkira'}</div><div class="t"><h1>${i.nome}</h1><p>${i.marca ? 'Animes, comunidade e emblemas' : 'Notas, episódios e comunidade'}</p></div>`;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } }), temporario = raiz + 'partilha-temporaria.html';
try { for (const i of itens) { writeFileSync(temporario, '<!doctype html><meta charset="utf-8">' + pagina(i)); await p.goto('file://' + temporario); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `${raiz}arte/partilha/${i.slug}.jpg`, type: 'jpeg', quality: 82 }); } }
finally { unlinkSync(temporario); await b.close(); }
console.log(itens.length, 'imagens');
