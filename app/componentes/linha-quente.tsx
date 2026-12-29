'use client';
import { useId, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Flame } from 'lucide-react';
import { PreviaVideo } from './previa-video';
import { tempo } from '@/lib/tempo-video';

const L = 1000, A = 44;
/** Média com os vizinhos: o pico vira onda, não degrau. */
function suavizar(v: number[]) {
 const pesos = [.06, .14, .2, .2, .2, .14, .06];
 return v.map((_, i) => pesos.reduce((s, p, k) => s + p * (v[i + k - 3] ?? v[Math.max(0, Math.min(v.length - 1, i + k - 3))]), 0));
}
function onda(v: number[], altura: number) {
 const p = v.map((y, i) => [(i / (v.length - 1)) * L, A - 2 - y * altura] as const);
 let d = `M0 ${A}L${p[0][0]} ${p[0][1].toFixed(1)}`;
 for (let i = 1; i < p.length; i++) { const m = (p[i - 1][0] + p[i][0]) / 2; d += `C${m.toFixed(1)} ${p[i - 1][1].toFixed(1)} ${m.toFixed(1)} ${p[i][1].toFixed(1)} ${p[i][0].toFixed(1)} ${p[i][1].toFixed(1)}`; }
 return d + `L${L} ${A}Z`;
}
export default function LinhaQuente({ calor, assistido, duracao, tempoAtual, url, bloqueado, buscar }: {
 calor: number[]; assistido: number; duracao: number; tempoAtual: number; url: string; bloqueado?: boolean; buscar: (segundos: number) => void;
}) {
 const id = useId().replace(/:/g, ''), raiz = useRef<HTMLDivElement>(null), [ponto, setPonto] = useState<number | null>(null);
 const { frente, fundo, pico } = useMemo(() => {
  const s = suavizar(calor), max = Math.max(...s) || 1, v = s.map(x => .05 + (x / max) * .95 * (assistido ? 1 : 0));
  return { frente: onda(v, 36), fundo: onda(v.map((x, i) => Math.min(1, x * (.82 + .3 * Math.abs(Math.sin(i * .55))))), 41), pico: assistido ? v.indexOf(Math.max(...v)) : -1 };
 }, [calor, assistido]);
 if (!duracao) return null;
 const ler = (e: PointerEvent) => { const c = raiz.current!.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - c.left) / c.width)); };
 const parte = Math.min(1, tempoAtual / duracao);
 return <div ref={raiz} className="yp-quente" data-ativo={ponto !== null} style={{ '--p': parte, '--x': ponto ?? 0 } as CSSProperties}
  onPointerMove={e => setPonto(ler(e))} onPointerDown={e => { if (e.pointerType !== 'mouse') e.currentTarget.setPointerCapture(e.pointerId); setPonto(ler(e)); }}
  onPointerLeave={() => setPonto(null)} onPointerCancel={() => setPonto(null)}
  onPointerUp={e => { const x = ler(e); if (!bloqueado) buscar(x * duracao); if (e.pointerType !== 'mouse') setPonto(null); }}>
  <svg viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" aria-hidden="true">
   <defs><linearGradient id={`${id}-g`} x1="0" x2="1" y1="0" y2="0"><stop stopColor="#4f8bff"/><stop offset=".4" stopColor="#a970ff"/><stop offset=".7" stopColor="#ff6fa8"/><stop offset="1" stopColor="#ffb067"/></linearGradient>
    <clipPath id={`${id}-c`}><rect x="0" y="0" width={L * parte} height={A}/></clipPath></defs>
   <path className="yp-onda-fundo" d={fundo} fill={`url(#${id}-g)`} fillOpacity=".2"/><path className="yp-onda" d={frente} fill={`url(#${id}-g)`} fillOpacity=".42"/>
   <path className="yp-onda" d={frente} fill={`url(#${id}-g)`} clipPath={`url(#${id}-c)`}/>
  </svg>
  {pico >= 0 && <button type="button" className="yp-pico" disabled={bloqueado} style={{ left: `${(pico + .5)}%` }} onPointerUp={e => e.stopPropagation()} onClick={() => buscar((pico / 100) * duracao)} aria-label={`Ir ao momento mais visto, ${tempo((pico / 100) * duracao)}`} title="Momento mais visto"><Flame size={12}/></button>}
  <i className="yp-agulha"/>
  <span className="yp-previa" data-so-tempo={!url} data-visivel={ponto !== null} aria-hidden="true">{url && <PreviaVideo url={url} segundo={(ponto ?? 0) * duracao} ativo={ponto !== null}/>}<b>{tempo((ponto ?? 0) * duracao)}</b></span>
 </div>;
}
