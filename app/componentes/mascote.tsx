'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { CircleDot, Cookie, EyeOff, Lightbulb } from 'lucide-react';
import { avisarPortal } from '@/lib/favoritos';
import { Mascote as Cerebro, type Balao } from '@/lib/mascote';
import { ajustarTela, useTela } from '@/lib/tela';
import './mascote.css';

/** Kiri, o gato neon do site. Aparece depois que a página já carregou e some onde atrapalharia. */
export default function Mascote({ pagina }: { pagina: string }) {
 const tela = useTela(), raiz = useRef<HTMLDivElement>(null), bola = useRef<HTMLImageElement>(null), cerebro = useRef<Cerebro | null>(null), toque = useRef({ x: 0, y: 0, em: false, levou: false }), calma = useRef(false);
 const [balao, setBalao] = useState<Balao>(null), [pronta, setPronta] = useState(false), [afagos, setAfagos] = useState(0);
 useEffect(() => { calma.current = tela.calma || matchMedia('(prefers-reduced-motion: reduce)').matches; }, [tela.calma]);
 useEffect(() => {
  if (!tela.pet) return; let vivo = true;
  const t = setTimeout(() => { const i = new Image(); i.src = '/mascote/gato.webp'; void i.decode().then(() => { if (vivo) setPronta(true); }).catch(() => {}); }, 3500);
  return () => { vivo = false; clearTimeout(t); setPronta(false); };
 }, [tela.pet]);
 useEffect(() => {
  if (!pronta || !raiz.current) return;
  const c = new Cerebro(raiz.current, setBalao, () => calma.current); cerebro.current = c;
  return () => { c.desligar(); cerebro.current = null; setBalao(null); };
 }, [pronta]);
 useEffect(() => { cerebro.current?.pagina(); }, [pagina]);
 if (!tela.pet || !pronta) return null;
 const desceu = (e: PointerEvent<HTMLButtonElement>) => { toque.current = { x: e.clientX, y: e.clientY, em: true, levou: false }; e.currentTarget.setPointerCapture(e.pointerId); };
 const moveu = (e: PointerEvent) => { const t = toque.current; if (!t.em) return; if (!t.levou && Math.hypot(e.clientX - t.x, e.clientY - t.y) > 8) { t.levou = true; cerebro.current?.pegar(); } if (t.levou) cerebro.current?.levar(e.clientX, e.clientY); };
 const subiu = () => { const t = toque.current; if (!t.em) return; t.em = false; if (t.levou) void cerebro.current?.soltar(); };
 const afagar = () => { if (toque.current.levou) { toque.current.levou = false; return; } setAfagos(n => n + 1); void cerebro.current?.carinho(); };
 const esconder = () => { ajustarTela({ pet: false }); avisarPortal('Kiri foi descansar. Chame de volta em Ajustes, na aba Tela.'); };
 return <>
  <div ref={raiz} className="mascote" data-acao="sentado" data-lado="1">
   <div className="mascote-corpo">
    <span className="mascote-desenho" aria-hidden="true"><i/></span>
    <img className="mascote-dango" src="/mascote/dango.webp" alt="" aria-hidden="true"/>
    {afagos > 0 && <span key={afagos} className="mascote-amor" aria-hidden="true">{[0, 1, 2, 3].map(i => <svg key={i} viewBox="0 0 24 22" width="15"><path d="M12 21C5 15 1 11 1 6.5A5.6 5.6 0 0 1 12 4a5.6 5.6 0 0 1 11 2.500C23 11 19 15 12 21Z"/></svg>)}</span>}
    <span className="mascote-sono" aria-hidden="true"><b>z</b><b>z</b><b>z</b></span>
    <button type="button" className="mascote-toque" aria-label="Fazer carinho em Kiri" onPointerDown={desceu} onPointerMove={moveu} onPointerUp={subiu} onPointerCancel={subiu} onClick={afagar}/>
    {balao && <div className="mascote-balao vidro" role="status"><span>{balao.texto}</span>{balao.menu && <span className="mascote-menu">
     <button type="button" aria-label="Dar um petisco" title="Petisco" onClick={() => void cerebro.current?.petisco()}><Cookie size={18}/></button>
     <button type="button" aria-label="Brincar de bola" title="Brincar" onClick={() => { if (bola.current) void cerebro.current?.brincar(bola.current); }}><CircleDot size={18}/></button>
     <button type="button" aria-label="Pedir uma dica" title="Dica" onClick={() => cerebro.current?.darDica()}><Lightbulb size={18}/></button>
     <button type="button" aria-label="Esconder Kiri" title="Esconder" onClick={esconder}><EyeOff size={18}/></button></span>}</div>}
   </div>
  </div>
  <img ref={bola} hidden className="mascote-bola" src="/mascote/temari.webp" alt="" aria-hidden="true"/>
 </>;
}
