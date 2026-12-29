/** Imagens para compartilhar, desenhadas no próprio aparelho; nada é enviado. */
const carregar = (src: string) => new Promise<HTMLImageElement | null>(ok => { if (!src) { ok(null); return; } const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
type C = CanvasRenderingContext2D;
function cobrir(c: C, img: HTMLImageElement, x: number, y: number, w: number, h: number, raio: number) {
 c.save(); c.beginPath(); c.roundRect(x, y, w, h, raio); c.clip(); const e = Math.max(w / img.width, h / img.height); c.drawImage(img, x + (w - img.width * e) / 2, y + (h - img.height * e) / 2, img.width * e, img.height * e); c.restore();
}
function fundo(c: C, L: number, A: number, cor: string) {
 const g = c.createLinearGradient(0, 0, L, A); g.addColorStop(0, '#0b1230'); g.addColorStop(.55, '#1d1040'); g.addColorStop(1, '#0a0a1c'); c.fillStyle = g; c.fillRect(0, 0, L, A);
 for (const [x, y, r, o] of [[L * .85, A * .08, L * .6, '55'], [L * .1, A * .9, L * .55, '38']] as const) { const l = c.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, cor + o); l.addColorStop(1, '#0000'); c.fillStyle = l; c.fillRect(0, 0, L, A); }
}
function escrever(c: C, t: string, x: number, y: number, fonte: string, cor = '#fff', max = 900, meio = false) {
 c.font = fonte; c.fillStyle = cor; c.textAlign = meio ? 'center' : 'left'; let s = t; if (c.measureText(s).width > max) { while (s.length > 1 && c.measureText(s + '…').width > max) s = s.slice(0, -1); s = s.trimEnd() + '…'; } c.fillText(s, x, y);
}
const marca = (c: C, L: number, A: number) => escrever(c, 'YŌKIRA', L / 2, A - 44, '700 30px Inter, sans-serif', '#ffffff9c', 600, true);
function preparar(tela: HTMLCanvasElement, L: number, A: number) { tela.width = L; tela.height = A; return tela.getContext('2d')!; }

export async function desenharTier(tela: HTMLCanvasElement, nome: string, faixas: { nome: string; cor: string; capas: string[] }[]) {
 const L = 1080, letra = 128, vao = 10, por = 7, w = Math.floor((L - 60 - letra - 24 - vao * (por - 1)) / por), h = Math.round(w * 1.42), cheias = faixas.filter(f => f.capas.length);
 const alturas = cheias.map(f => Math.ceil(f.capas.length / por) * (h + vao) - vao + 24), A = 190 + alturas.reduce((s, a) => s + a + 14, 0) + 96, c = preparar(tela, L, A);
 const imagens = await Promise.all(cheias.map(f => Promise.all(f.capas.map(carregar)))); await document.fonts.ready;
 fundo(c, L, A, '#8a5cff'); escrever(c, nome, 34, 122, '500 66px Fraunces, serif', '#fff', L - 68); let y = 178;
 cheias.forEach((f, i) => { const a = alturas[i]; c.fillStyle = '#ffffff10'; c.beginPath(); c.roundRect(30, y, L - 60, a, 22); c.fill(); const g = c.createLinearGradient(30, y, 30 + letra, y + a); g.addColorStop(0, '#fff'); g.addColorStop(.25, f.cor); g.addColorStop(1, f.cor); c.fillStyle = g; c.beginPath(); c.roundRect(30, y, letra, a, [22, 0, 0, 22]); c.fill();
  escrever(c, f.nome, 30 + letra / 2, y + a / 2 + 18, `700 ${f.nome.length > 3 ? 26 : 54}px Fraunces, serif`, '#17121f', letra - 14, true);
  imagens[i].forEach((img, j) => { const x = 30 + letra + 12 + (j % por) * (w + vao), yy = y + 12 + Math.floor(j / por) * (h + vao); if (img) cobrir(c, img, x, yy, w, h, 10); else { c.fillStyle = '#ffffff1c'; c.beginPath(); c.roundRect(x, yy, w, h, 10); c.fill(); } }); y += a + 14; });
 marca(c, L, A);
}
export type CartaoPessoa = { nome: string; handle: string; nivel: string; frase?: string; avatar: string; capa: string; cor: string; moldura: string; asas: boolean; emblemas: { arquivo: string; asas: boolean }[] };
async function camadas(c: C, arquivo: string, asas: boolean, cx: number, cy: number, s: number) {
 const [corpo, asa] = await Promise.all([carregar(`/emblemas/${arquivo}-c.webp`), asas ? carregar(`/emblemas/${arquivo}-a.webp`) : null]);
 for (const i of [asa, corpo]) if (i) c.drawImage(i, cx - s / 2, cy - s / 2, s, s);
}
export async function desenharPerfil(tela: HTMLCanvasElement, p: CartaoPessoa) {
 const L = 1080, A = 1350, c = preparar(tela, L, A), [capa, foto] = await Promise.all([carregar(p.capa), carregar(p.avatar)]); await document.fonts.ready;
 fundo(c, L, A, p.cor); if (capa) { cobrir(c, capa, 0, 0, L, 560, 0); const g = c.createLinearGradient(0, 180, 0, 562); g.addColorStop(0, '#0b123000'); g.addColorStop(1, '#130d2c'); c.fillStyle = g; c.fillRect(0, 180, L, 384); }
 const cx = L / 2, cy = 500, r = 118; c.save(); c.shadowColor = p.cor; c.shadowBlur = 70; c.fillStyle = '#171029'; c.beginPath(); c.arc(cx, cy, r + 10, 0, 7); c.fill(); c.restore();
 if (foto) { c.save(); c.beginPath(); c.arc(cx, cy, r, 0, 7); c.clip(); const e = Math.max(2 * r / foto.width, 2 * r / foto.height); c.drawImage(foto, cx - foto.width * e / 2, cy - foto.height * e / 2, foto.width * e, foto.height * e); c.restore(); }
 else escrever(c, p.nome.slice(0, 1).toUpperCase(), cx, cy + 40, '500 116px Fraunces, serif', p.cor, 200, true);
 await camadas(c, `moldura-${p.moldura}`, p.asas, cx, cy, r * 2 * 1.78);
 escrever(c, p.nome, cx, 772, '500 74px Fraunces, serif', '#fff', 940, true); escrever(c, `@${p.handle}  ·  ${p.nivel}`, cx, 830, '600 34px Inter, sans-serif', p.cor, 900, true);
 if (p.frase) escrever(c, `“${p.frase}”`, cx, 896, 'italic 400 38px Fraunces, serif', '#ffffffd6', 940, true);
 const lugares = [[540, 1064, 270], [330, 1094, 212], [750, 1094, 212], [146, 1122, 170], [934, 1122, 170]];
 for (let i = Math.min(5, p.emblemas.length) - 1; i >= 0; i--) await camadas(c, p.emblemas[i].arquivo, p.emblemas[i].asas, lugares[i][0], lugares[i][1], lugares[i][2]);
 marca(c, L, A);
}
export async function desenharEmblema(tela: HTMLCanvasElement, e: { arquivo: string; asas: boolean; titulo: string; linha: string; frase: string; dono?: string; cor: string }) {
 const L = 1080, A = 1080, c = preparar(tela, L, A); await document.fonts.ready; fundo(c, L, A, e.cor); const l = c.createRadialGradient(540, 420, 0, 540, 420, 420); l.addColorStop(0, e.cor + '88'); l.addColorStop(1, '#0000'); c.fillStyle = l; c.fillRect(0, 0, L, A);
 await camadas(c, e.arquivo, e.asas, 540, 410, 620); escrever(c, e.titulo, 540, 800, '500 76px Fraunces, serif', '#fff', 960, true); escrever(c, e.linha, 540, 858, '600 34px Inter, sans-serif', e.cor, 900, true); escrever(c, `“${e.frase}”`, 540, 930, 'italic 400 36px Fraunces, serif', '#ffffffcc', 980, true); marca(c, L, A);
}
