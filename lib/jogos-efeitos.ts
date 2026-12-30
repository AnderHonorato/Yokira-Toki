/** Efeitos curtos por cima da página: confete da vitória e faíscas de um acerto. Somem sozinhos e respeitam o modo calmo. */
export const semMovimento = () => typeof window === 'undefined' || document.documentElement.dataset.calma === 'sim' || matchMedia('(prefers-reduced-motion:reduce)').matches;
export const entre = (a: number, b: number) => a + Math.random() * (b - a);
export const escolher = <T,>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)];
export function misturar<T>(l: readonly T[]): T[] { const c = [...l]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; }
const CORES = ['#ffd36b', '#ff6f9f', '#7ab8ff', '#8ff0b0', '#b98bff', '#fff3cf'];
type P = { x: number; y: number; vx: number; vy: number; a: number; g: number; l: number; vida: number; total: number; cor: string; tipo: number };
let tela: HTMLCanvasElement | null = null, pecas: P[] = [], quadro = 0;
function rodar() {
 if (!tela) { tela = document.createElement('canvas'); tela.className = 'jogos-confete'; tela.setAttribute('aria-hidden', 'true'); document.body.appendChild(tela); }
 const r = Math.min(1.5, devicePixelRatio || 1), c = tela.getContext('2d')!; tela.width = innerWidth * r; tela.height = innerHeight * r; c.scale(r, r); let antes = performance.now(); cancelAnimationFrame(quadro);
 const passo = (t: number) => {
  const dt = Math.min(.04, (t - antes) / 1000); antes = t; c.clearRect(0, 0, innerWidth, innerHeight);
  pecas = pecas.filter(p => {
   p.vida -= dt; if (p.vida <= 0 || p.y > innerHeight + 30) return false; const k = p.vida / p.total;
   p.vx *= Math.exp(-(p.tipo ? 2.6 : 1.5) * dt); p.vy = p.vy * Math.exp(-(p.tipo ? 2.6 : 1.1) * dt) + (p.tipo ? 160 : 520) * dt; p.x += (p.vx + (p.tipo ? 0 : Math.sin(t / 260 + p.a) * 40)) * dt; p.y += p.vy * dt; p.a += p.g * dt;
   c.save(); c.translate(p.x, p.y); c.globalAlpha = Math.min(1, k * 2.4);
   if (p.tipo) { c.globalCompositeOperation = 'lighter'; c.rotate(Math.atan2(p.vy, p.vx)); const g = c.createLinearGradient(-p.l * 3, 0, p.l, 0); g.addColorStop(0, 'transparent'); g.addColorStop(1, p.cor); c.strokeStyle = g; c.lineWidth = 2.6 * k + .6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-p.l * 3 * k, 0); c.lineTo(p.l * k, 0); c.stroke(); }
   else { c.rotate(p.a); c.scale(1, Math.cos(t / 130 + p.a)); c.fillStyle = p.cor; c.beginPath(); c.moveTo(-p.l, -p.l * .4); c.quadraticCurveTo(0, -p.l * .9, p.l, -p.l * .3); c.lineTo(p.l, p.l * .45); c.quadraticCurveTo(0, 0, -p.l, p.l * .4); c.fill(); }
   c.restore(); return true;
  });
  if (pecas.length) quadro = requestAnimationFrame(passo); else { tela?.remove(); tela = null; }
 };
 quadro = requestAnimationFrame(passo);
}
/** Só dentro de uma partida: fora dela, nada cai por cima da página. */
export function festejar(quantas = 130) {
 if (semMovimento() || !document.querySelector('.jg-partida')) return; const W = innerWidth, H = innerHeight;
 for (let i = 0; i < quantas; i++) { const lado = i % 2, vida = entre(2.2, 3.8); pecas.push({ x: lado ? W + 10 : -10, y: H * entre(.5, .8), vx: (lado ? -1 : 1) * entre(180, Math.min(1500, W * 1.1)), vy: -entre(420, 980), a: entre(0, 6), g: entre(-6, 6), l: entre(4, 9), vida, total: vida, cor: escolher(CORES), tipo: 0 }); }
 rodar();
}
export function faiscar(alvo: Element | null, cor = '#ffd36b', quantas = 26) {
 if (!alvo || semMovimento()) return; const r = alvo.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
 for (let i = 0; i < quantas; i++) { const a = entre(0, 6.283), v = entre(160, 620), vida = entre(.4, .9); pecas.push({ x: x + Math.cos(a) * r.width * .3, y: y + Math.sin(a) * r.height * .3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: 0, g: 0, l: entre(5, 12), vida, total: vida, cor: i % 4 ? cor : '#ffffff', tipo: 1 }); }
 rodar();
}
