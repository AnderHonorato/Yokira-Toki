'use client';
import { useEffect, useState } from 'react';
import { useTela } from '@/lib/tela';

/** A borda da barra curva o que passa atrás dela. Só no Chromium, que aceita esse filtro no fundo; os demais ficam com o vidro fosco. */
export default function LenteVidro() {
 const { vidro } = useTela(), [m, setM] = useState<[number, number] | null>(null);
 useEffect(() => {
  const v = window.visualViewport; if (!v) return;
  // Altura do teclado, para o que fica embaixo subir junto com ele.
  const medir = () => document.documentElement.style.setProperty('--teclado', `${Math.max(0, Math.round(innerHeight - v.height - v.offsetTop))}px`);
  v.addEventListener('resize', medir); v.addEventListener('scroll', medir); return () => { v.removeEventListener('resize', medir); v.removeEventListener('scroll', medir); };
 }, []);
 useEffect(() => {
  if (!vidro || !('userAgentData' in navigator)) return; const barra = document.querySelector('.topbar-inner'); if (!barra) return;
  const o = new ResizeObserver(() => { const r = barra.getBoundingClientRect(); setM(innerWidth <= 980 && r.height < 100 ? [Math.round(r.width), Math.round(r.height)] : null); }); o.observe(barra); return () => o.disconnect();
 }, [vidro]);
 useEffect(() => { const h = document.documentElement; if (m && vidro) h.dataset.lente = ''; else delete h.dataset.lente; }, [m, vidro]);
 if (!m || !vidro) return null; const [l, a] = m, r = a / 2;
 const mapa = `<svg xmlns="http://www.w3.org/2000/svg" width="${l}" height="${a}"><defs><linearGradient id="x"><stop stop-color="#f00"/><stop offset="1" stop-color="#000"/></linearGradient><linearGradient id="y" x2="0" y2="1"><stop stop-color="#00f"/><stop offset="1" stop-color="#000"/></linearGradient><filter id="b"><feGaussianBlur stdDeviation="7"/></filter></defs><rect width="${l}" height="${a}" fill="#000"/><rect width="${l}" height="${a}" rx="${r}" fill="url(#x)"/><rect width="${l}" height="${a}" rx="${r}" fill="url(#y)" style="mix-blend-mode:screen"/><rect x="9" y="9" width="${l - 18}" height="${a - 18}" rx="${r - 9}" fill="#800080" filter="url(#b)"/></svg>`;
 return <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><filter id="lente-barra" x="0" y="0" width={l} height={a} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB"><feImage href={`data:image/svg+xml,${encodeURIComponent(mapa)}`} x="0" y="0" width={l} height={a} result="mapa"/><feDisplacementMap in="SourceGraphic" in2="mapa" scale="-46" xChannelSelector="R" yChannelSelector="B"/></filter></svg>;
}
