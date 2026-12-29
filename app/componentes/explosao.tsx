'use client';
import { useEffect, useRef } from 'react';

type P = { t: number; vida: number; tipo: 0 | 1 | 2; a: number; r: number; v: number; g: number; giro: number; fase: number; tam: number; cor: string };
/**
 * Energia da evolução em volta do emblema. Com `absorve`, a luz primeiro é sugada para o centro;
 * depois saltam rastros de luz, lascas de cristal e pétalas que caem planando.
 */
export function Explosao({ cor, absorve }: { cor: string; absorve: boolean }) {
 const tela = useRef<HTMLCanvasElement>(null);
 useEffect(() => {
  const c = tela.current, x = c?.getContext('2d'); if (!c || !x) return;
  const px = Math.min(devicePixelRatio || 1, 1.25), L = c.clientWidth, U = L / 2; c.width = c.height = Math.round(L * px); x.scale(px, px); x.translate(U, U);
  let s = 7; const ale = (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (b - a) * (s / 2147483647); };
  const inicio = absorve ? .88 : 0, ps: P[] = [];
  if (absorve) for (let i = 0; i < 36; i++) ps.push({ t: ale(0, .5), vida: ale(.32, .5), tipo: 0, a: ale(0, 6.283), r: ale(.55, .98), v: -1, g: 0, giro: ale(.5, 1.1), fase: 0, tam: ale(1, 2.4), cor: i % 3 ? cor : '#ffffff' });
  for (let i = 0; i < 46; i++) ps.push({ t: inicio + ale(0, .08), vida: ale(.6, 1.25), tipo: 0, a: ale(0, 6.283), r: ale(.12, .22), v: ale(.35, .95), g: ale(.02, .14), giro: 0, fase: 0, tam: ale(1, 2.8), cor: ['#ffffff', cor, cor, '#ffe2a0'][i % 4] });
  for (let i = 0; i < 14; i++) ps.push({ t: inicio + ale(0, .1), vida: ale(.95, 1.6), tipo: 1, a: ale(0, 6.283), r: .16, v: ale(.4, .85), g: ale(.25, .45), giro: ale(-7, 7), fase: ale(0, 6), tam: ale(5, 11), cor });
  for (let i = 0; i < 18; i++) ps.push({ t: inicio + ale(0, .22), vida: ale(1.9, 3), tipo: 2, a: ale(0, 6.283), r: .14, v: ale(.35, .8), g: ale(.12, .2), giro: ale(-2.4, 2.4), fase: ale(0, 6), tam: ale(6, 12), cor: ['#ffb7d5', '#ff8fc0', '#ffe0ee'][i % 3] });
  const flor = new Path2D('M0-1C.75-.7.8.25.12 1 .06.9-.06.9-.12 1-.8.25-.75-.7 0-1Z');
  let q = 0, t0 = 0;
  const quadro = (agora: number) => {
   if (!t0) t0 = agora; const T = (agora - t0) / 1000; x.clearRect(-U, -U, L, L); let vivos = false;
   for (const p of ps) {
    const n = (T - p.t) / p.vida; if (n >= 1) continue; vivos = true; if (n <= 0) continue;
    if (p.v < 0) { // sugado para dentro, em espiral
     const k = 1 - n * n, r = p.r * k * U, a = p.a + p.giro * n, r2 = Math.min(U, r + 34 * n + 6);
     x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.min(1, n * 4) * (1 - n ** 6); x.strokeStyle = p.cor; x.lineWidth = p.tam; x.lineCap = 'round'; x.beginPath(); x.moveTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a - .09) * r2, Math.sin(a - .09) * r2); x.stroke(); continue;
    }
    const d = 1 - (1 - n) ** 3, r = (p.r + p.v * d * .8) * U, X = Math.cos(p.a) * r, Y = Math.sin(p.a) * r + p.g * n * n * U, dim = 1 - n;
    if (p.tipo === 0) {
     const cauda = 46 * (1 - n) ** 2 + 2, g = x.createLinearGradient(X, Y, X - Math.cos(p.a) * cauda, Y - Math.sin(p.a) * cauda); g.addColorStop(0, p.cor); g.addColorStop(1, 'transparent');
     x.globalCompositeOperation = 'lighter'; x.globalAlpha = dim; x.strokeStyle = g; x.lineWidth = p.tam; x.lineCap = 'round'; x.beginPath(); x.moveTo(X, Y); x.lineTo(X - Math.cos(p.a) * cauda, Y - Math.sin(p.a) * cauda); x.stroke();
     x.globalAlpha = dim * (.6 + .4 * Math.sin(T * 30 + p.a * 9)); x.fillStyle = '#fff'; x.beginPath(); x.arc(X, Y, p.tam * .7, 0, 7); x.fill(); continue;
    }
    x.save(); x.translate(X + (p.tipo === 2 ? Math.sin(T * 2 + p.fase) * 14 * n : 0), Y); x.rotate(p.fase + p.giro * T); x.scale(p.tam, p.tam * Math.max(.18, Math.abs(Math.cos(T * (p.tipo === 2 ? 2.6 : 6) + p.fase)))); x.globalAlpha = Math.min(1, dim * 2.4);
    if (p.tipo === 2) { x.globalCompositeOperation = 'source-over'; const g = x.createLinearGradient(0, -1, 0, 1); g.addColorStop(0, '#fff4f9'); g.addColorStop(.5, p.cor); g.addColorStop(1, '#c23a7c'); x.fillStyle = g; x.fill(flor); }
    else { x.globalCompositeOperation = 'lighter'; for (const [f, o] of [[[0, -1, .42, .1, 0, 1], .95], [[0, -1, -.42, .1, 0, 1], .5], [[0, -1, .42, .1, -.42, .1], .7]] as const) { x.globalAlpha = Math.min(1, dim * 2) * o; x.fillStyle = o > .9 ? '#fff' : p.cor; x.beginPath(); x.moveTo(f[0], f[1]); x.lineTo(f[2], f[3]); x.lineTo(f[4], f[5]); x.fill(); } }
    x.restore();
   }
   x.globalAlpha = 1; if (vivos) q = requestAnimationFrame(quadro); else x.clearRect(-U, -U, L, L);
  };
  q = requestAnimationFrame(quadro); return () => cancelAnimationFrame(q);
 }, [cor, absorve]);
 return <canvas ref={tela} className="cel-energia" aria-hidden="true"/>;
}
