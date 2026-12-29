import { contornos, facetar, type Corte } from '@/lib/lapidacao';
export type DadosRetro = { ano: number; nome: string; nivel: number; dias: number; emblemas: number; conversas: number; jogos: number; titulos: number; concluidos: number; episodios: number; horas: number; melhores: string[]; generos: string[] };
const carregar = (src: string) => new Promise<HTMLImageElement | null>(ok => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
function gema(c: CanvasRenderingContext2D, corte: Corte, cor: string, x: number, y: number, s: number, giro = 0) {
 c.save(); c.translate(x, y); c.rotate(giro); c.scale(s, s); const p = new Path2D('M' + contornos[corte].map(q => q.join(' ')).join('L') + 'Z');
 c.shadowColor = cor; c.shadowBlur = 40; c.fillStyle = cor; c.fill(p); c.shadowBlur = 0;
 for (const f of facetar(contornos[corte], [0, 0], [1, .5])) { c.globalAlpha = f.luz >= 0 ? .08 + f.luz * .6 : -f.luz * .6; c.fillStyle = f.luz >= 0 ? '#fff' : '#05030f'; c.fill(new Path2D(f.d)); }
 c.restore();
}
/** Cartão 4:5 para redes sociais, desenhado no aparelho; nada é enviado. */
export async function desenharRetrospectiva(tela: HTMLCanvasElement, r: DadosRetro, posters: string[]) {
 const c = tela.getContext('2d'); if (!c) return;
 const imagens = (await Promise.all(posters.slice(0, 5).map(carregar))).filter(i => !!i); await document.fonts.ready;
 const L = 1080, A = 1350, g = c.createLinearGradient(0, 0, L, A); g.addColorStop(0, '#0b1230'); g.addColorStop(.5, '#26124a'); g.addColorStop(1, '#4b1440'); c.fillStyle = g; c.fillRect(0, 0, L, A);
 for (const [x, y, raio, cor] of [[900, 120, 520, '#4f8bff55'], [120, 980, 560, '#ff6fa844'], [560, 620, 420, '#a970ff33']] as const) { const l = c.createRadialGradient(x, y, 0, x, y, raio); l.addColorStop(0, cor); l.addColorStop(1, '#0000'); c.fillStyle = l; c.fillRect(0, 0, L, A); }
 gema(c, 'estrela', '#ffd479', 935, 150, 7, .2); gema(c, 'princesa', '#8ab4ff', 1010, 330, 3, .4); gema(c, 'gota', '#ff8fc0', 70, 760, 3.4, -.3); gema(c, 'marquise', '#b99bff', 1015, 900, 3.6, .5);
 const texto = (t: string, x: number, y: number, fonte: string, cor = '#fff', largura = 940) => { c.font = fonte; c.fillStyle = cor; c.fillText(t, x, y, largura); };
 texto('YOKIRA', 70, 110, '700 34px Inter, sans-serif', '#ffffffb0'); texto(`Meu ${r.ano}`, 66, 250, '400 128px Fraunces, serif', '#fff', 760); texto(`${r.nome} · nível ${r.nivel < 100 ? r.nivel : '∞'}`, 72, 312, '500 36px Inter, sans-serif', '#ffffffc0', 780);
 const n = Math.max(1, imagens.length), w = 236, h = 330, passo = Math.min(200, 700 / n);
 imagens.map((img, i) => ({ img, i })).reverse().forEach(({ img, i }) => { c.save(); c.translate(190 + i * passo + (n < 3 ? 120 : 0), 560); c.rotate((i - (n - 1) / 2) * .07); c.shadowColor = '#000a'; c.shadowBlur = 40; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 20); c.fill(); c.clip(); const e = Math.max(w / img.width, h / img.height); c.drawImage(img, -img.width * e / 2, -img.height * e / 2, img.width * e, img.height * e); c.restore(); });
 const numeros = [[r.episodios, 'episódios'], [r.horas, 'horas'], [r.titulos, 'animes'], [r.emblemas, 'emblemas']] as const;
 numeros.forEach(([v, nome], i) => { const x = 72 + (i % 2) * 490, y = 920 + Math.floor(i / 2) * 170; texto(v.toLocaleString('pt-BR'), x, y, '400 112px Fraunces, serif', '#fff', 440); texto(nome, x + 4, y + 46, '500 32px Inter, sans-serif', '#ffffffb8'); });
 if (r.generos.length) texto(r.generos.join('  ·  '), 72, 1262, '600 38px Inter, sans-serif', '#ffd9a0');
}
