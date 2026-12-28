'use client';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { Minus, Plus, RotateCw, Undo2, X } from 'lucide-react';
import { gerarRecorte, PROPORCAO, type Recorte } from './imagem-comunidade-preparo';
import './recorte-imagem.css';

type Props = { arquivo: File; finalidade: 'avatar' | 'banner'; aoFechar: () => void; aoPronto: (arquivo: File) => void };
const INICIO: Recorte = { x: 0, y: 0, zoom: 1, giro: 0 }, MAX = 5;
/** Arrastar move, pinça ou roda aproxima, e o quadro mostra exatamente o que vai aparecer no perfil. */
export default function RecorteImagem({ arquivo, finalidade, aoFechar, aoPronto }: Props) {
 const janela = useRef<HTMLDialogElement>(null), quadro = useRef<HTMLDivElement>(null), dedos = useRef(new Map<number, { x: number; y: number }>());
 const [url, setUrl] = useState(''), [medidas, setMedidas] = useState<[number, number] | null>(null), [r, setR] = useState(INICIO);
 const [parte, setParte] = useState<number | null>(null), [erro, setErro] = useState(''), proporcao = PROPORCAO[finalidade];
 useEffect(() => { const u = URL.createObjectURL(arquivo); queueMicrotask(() => setUrl(u)); janela.current?.showModal(); return () => URL.revokeObjectURL(u); }, [arquivo]);
 const [l, a] = medidas ? (r.giro % 2 ? [medidas[1], medidas[0]] : medidas) : [1, 1];
 // Tudo em frações da largura do quadro, para o recorte final não depender do tamanho da tela.
 const base = Math.max(1 / l, 1 / proporcao / a);
 const prender = (n: Recorte): Recorte => {
  const [w, h] = medidas ? (n.giro % 2 ? [medidas[1], medidas[0]] : medidas) : [1, 1], e = Math.max(1 / w, 1 / proporcao / h), zoom = Math.min(MAX, Math.max(1, n.zoom));
  const fx = Math.max(0, (w * e * zoom - 1) / 2), fy = Math.max(0, (h * e * zoom - 1 / proporcao) / 2);
  return { ...n, zoom, x: Math.min(fx, Math.max(-fx, n.x)), y: Math.min(fy, Math.max(-fy, n.y)) };
 };
 const mudar = (f: (v: Recorte) => Recorte) => setR(v => prender(f(v)));
 const aproximar = (fator: number) => mudar(v => { const zoom = Math.min(MAX, Math.max(1, v.zoom * fator)), k = zoom / v.zoom; return { ...v, zoom, x: v.x * k, y: v.y * k }; });
 const refAproximar = useRef(aproximar); useEffect(() => { refAproximar.current = aproximar; });
 useEffect(() => { const el = quadro.current; if (!el) return; const roda = (e: WheelEvent) => { e.preventDefault(); refAproximar.current(Math.exp(-e.deltaY / 420)); }; el.addEventListener('wheel', roda, { passive: false }); return () => el.removeEventListener('wheel', roda); }, []);
 function mover(e: PointerEvent) {
  const antes = dedos.current.get(e.pointerId), largura = quadro.current?.clientWidth || 1; if (!antes || parte !== null) return;
  const outros = [...dedos.current].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
  if (outros[0]) { const d = (p: { x: number; y: number }) => Math.hypot(p.x - outros[0].x, p.y - outros[0].y) || 1; aproximar(d({ x: e.clientX, y: e.clientY }) / d(antes)); }
  const dx = (e.clientX - antes.x) / largura / (outros.length + 1), dy = (e.clientY - antes.y) / largura / (outros.length + 1);
  mudar(v => ({ ...v, x: v.x + dx, y: v.y + dy })); dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
 }
 async function usar() {
  setErro(''); setParte(0);
  try { aoPronto(await gerarRecorte(arquivo, finalidade, r, setParte)); }
  catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível preparar a imagem.'); setParte(null); }
 }
 const teclas: Record<string, [number, number]> = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] };
 return createPortal(<dialog ref={janela} className="recorte" aria-labelledby="recorte-titulo" onCancel={e => { e.preventDefault(); if (parte === null) aoFechar(); }}>
  <header><h2 id="recorte-titulo">{finalidade === 'avatar' ? 'Ajuste sua foto' : 'Ajuste seu banner'}</h2><button type="button" aria-label="Fechar" disabled={parte !== null} onClick={aoFechar}><X size={20}/></button></header>
  <div ref={quadro} className="recorte-quadro" data-finalidade={finalidade} style={{ aspectRatio: proporcao }} tabIndex={0} role="application" aria-label="Arraste para mover. As setas também movem; mais e menos aproximam."
   onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }} onPointerMove={mover}
   onPointerUp={e => dedos.current.delete(e.pointerId)} onPointerCancel={e => dedos.current.delete(e.pointerId)}
   onKeyDown={e => { const t = teclas[e.key]; if (t) { e.preventDefault(); mudar(v => ({ ...v, x: v.x + t[0], y: v.y + t[1] })); } else if (e.key === '+' || e.key === '=') aproximar(1.1); else if (e.key === '-') aproximar(1 / 1.1); }}>
   {url && <img src={url} alt="" draggable={false} onLoad={e => setMedidas([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])} onError={() => setErro('Essa imagem não abriu. Tente outro arquivo.')}
    style={{ visibility: medidas ? 'visible' : 'hidden', width: `${(medidas?.[0] || 1) * base * r.zoom * 100}%`, transform: `translate(-50%,-50%) translate(${r.x * 100}cqw,${r.y * 100}cqw) rotate(${r.giro * 90}deg)` } as CSSProperties}/>}
   <span className="recorte-grade" aria-hidden="true"/>{finalidade === 'avatar' && <span className="recorte-lente" aria-hidden="true"/>}{finalidade === 'banner' && <span className="recorte-faixa" aria-hidden="true"/>}
   {parte !== null && <span className="recorte-progresso" role="status"><b>{Math.round(parte * 100)}%</b>Preparando…</span>}
  </div>
  {finalidade === 'banner' && <small className="recorte-dica">No celular aparece tudo; no computador, a faixa clara.</small>}
  <div className="recorte-controles"><button type="button" aria-label="Afastar" onClick={() => aproximar(1 / 1.2)}><Minus size={18}/></button>
   <input type="range" min={0} max={1} step={.005} aria-label="Aproximação" value={Math.log(r.zoom) / Math.log(MAX)} onChange={e => aproximar(MAX ** Number(e.target.value) / r.zoom)}/>
   <button type="button" aria-label="Aproximar" onClick={() => aproximar(1.2)}><Plus size={18}/></button><i/>
   <button type="button" aria-label="Girar" onClick={() => mudar(v => ({ ...v, giro: (v.giro + 1) % 4, x: 0, y: 0 }))}><RotateCw size={18}/></button>
   <button type="button" aria-label="Voltar ao começo" onClick={() => setR(INICIO)}><Undo2 size={18}/></button></div>
  {erro && <p className="recorte-erro" role="alert">{erro}</p>}
  <footer><button type="button" className="button button-subtle" disabled={parte !== null} onClick={aoFechar}>Cancelar</button><button type="button" className="button button-primary" disabled={!medidas || parte !== null} onClick={() => void usar()}>{finalidade === 'avatar' ? 'Usar esta foto' : 'Usar este banner'}</button></footer>
 </dialog>, document.body);
}
