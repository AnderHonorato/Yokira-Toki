'use client';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { CircleDot, Cookie, EyeOff, Lightbulb } from 'lucide-react';
import { avisarPortal } from '@/lib/favoritos';
import { Mascote as Cerebro, type Balao, type Efeito } from '@/lib/mascote';
import { ajustarTela, useTela } from '@/lib/tela';
import './mascote.css';

/** Kiri, o gato neon do site. Aparece depois que a página já carregou e some onde atrapalharia. */
export default function Mascote({ pagina }: { pagina: string }) {
 const tela = useTela(), raiz = useRef<HTMLDivElement>(null), bola = useRef<HTMLImageElement>(null), cerebro = useRef<Cerebro | null>(null), toque = useRef({ x: 0, y: 0, em: false, levou: false }), calma = useRef(false);
 const [balao, setBalao] = useState<Balao>(null), [pronta, setPronta] = useState(false), [efeito, setEfeito] = useState<{ tipo: Efeito; n: number } | null>(null);
 useEffect(() => { calma.current = tela.calma || matchMedia('(prefers-reduced-motion: reduce)').matches; }, [tela.calma]);
 useEffect(() => {
  if (!tela.pet) return; let vivo = true;
  const t = setTimeout(() => { void Promise.all(['/mascote/gato.webp', '/mascote/gato2.webp'].map(src => { const i = new Image(); i.src = src; return i.decode(); })).then(() => { if (vivo) setPronta(true); }).catch(() => {}); }, 3500);
  return () => { vivo = false; clearTimeout(t); setPronta(false); };
 }, [tela.pet]);
 useEffect(() => {
  if (!pronta || !raiz.current) return;
  const c = new Cerebro(raiz.current, setBalao, () => calma.current, tipo => setEfeito(e => ({ tipo, n: (e?.n || 0) + 1 }))); cerebro.current = c;
  return () => { c.desligar(); cerebro.current = null; setBalao(null); };
 }, [pronta]);
 useEffect(() => { cerebro.current?.pagina(); }, [pagina]);
 if (!tela.pet || !pronta) return null;
 const desceu = (e: PointerEvent<HTMLButtonElement>) => { toque.current = { x: e.clientX, y: e.clientY, em: true, levou: false }; e.currentTarget.setPointerCapture(e.pointerId); };
 const moveu = (e: PointerEvent) => { const t = toque.current; if (!t.em) return; if (!t.levou && Math.hypot(e.clientX - t.x, e.clientY - t.y) > 8) { t.levou = true; cerebro.current?.pegar(); } if (t.levou) cerebro.current?.levar(e.clientX, e.clientY, e.nativeEvent.getCoalescedEvents?.()); };
 const subiu = () => { const t = toque.current; if (!t.em) return; t.em = false; if (t.levou) void cerebro.current?.soltar(); };
 const afagar = () => { if (toque.current.levou) { toque.current.levou = false; return; } void cerebro.current?.carinho(); };
 const esconder = () => { ajustarTela({ pet: false }); avisarPortal('Kiri foi descansar. Chame de volta em Ajustes, na aba Tela.'); };
 return <>
  <div ref={raiz} className="mascote" data-acao="sentado" data-lado="1">
   <div className="mascote-corpo">
    <span className="mascote-desenho" aria-hidden="true"><i/></span>
    <img className="mascote-dango" src="/mascote/dango.webp" alt="" aria-hidden="true"/>
    {efeito?.tipo === 'amor' && <span key={efeito.n} className="mascote-amor" aria-hidden="true">{[0, 1, 2, 3].map(i => <svg key={i} viewBox="0 0 24 22" width="15"><path d="M12 21C5 15 1 11 1 6.5A5.6 5.6 0 0 1 12 4a5.6 5.6 0 0 1 11 2.500C23 11 19 15 12 21Z"/></svg>)}</span>}
    {efeito && efeito.tipo !== 'amor' && <span key={efeito.n} className={`mascote-solta ${efeito.tipo}`} aria-hidden="true">{Array.from({ length: efeito.tipo === 'chama' ? 11 : 6 }, (_, i) => <svg key={i} viewBox="0 0 24 32" style={{ '--g': `${efeito.tipo === 'chama' ? -100 + i * 20 : i < 3 ? -78 - i * 7 : 64 + i * 7}deg`, '--l': `${efeito.tipo === 'chama' ? 58 + (i * 17) % 34 : 30 + (i * 13) % 24}px`, '--d': `${(i * 23) % 90}ms` } as CSSProperties}><path d={efeito.tipo === 'chama' ? 'M12 1c1 7 9 10 9 19a9 9 0 0 1-18 1c0-5 3-6 4-10 2 2 2 4 2 5 3-4 4-9 3-15Z' : 'M4 20c-3-6 4-11 8-8 5-4 11 1 9 6 3 6-5 9-9 6-4 3-9 1-8-4Z'}/></svg>)}</span>}
    <span className="mascote-tontura" aria-hidden="true">{[0, 1, 2].map(i => <svg key={i} viewBox="0 0 24 24"><path d="M12 0c1.500 7 4 9.500 12 12-8 2.500-10.500 5-12 12-1.500-7-4-9.500-12-12C8 9.500 10.500 7 12 0Z"/></svg>)}</span>
    <span className="mascote-sono" aria-hidden="true"><b>z</b><b>z</b><b>z</b></span>
    <button type="button" className="mascote-toque" aria-label="Fazer carinho em Kiri" onPointerDown={desceu} onPointerMove={moveu} onPointerUp={subiu} onPointerCancel={subiu} onClick={afagar}/>
    {balao && <div className="mascote-balao vidro" role="status">{balao.texto && <span>{balao.texto}</span>}{balao.menu && <span className="mascote-menu">
     <button type="button" aria-label="Dar um petisco" title="Petisco" onClick={() => void cerebro.current?.petisco()}><Cookie size={18}/></button>
     <button type="button" aria-label="Brincar de bola" title="Brincar" onClick={() => { if (bola.current) void cerebro.current?.brincar(bola.current); }}><CircleDot size={18}/></button>
     <button type="button" aria-label="Pedir uma dica" title="Dica" onClick={() => cerebro.current?.darDica()}><Lightbulb size={18}/></button>
     <button type="button" aria-label="Esconder Kiri" title="Esconder" onClick={esconder}><EyeOff size={18}/></button></span>}</div>}
   </div>
  </div>
  <img ref={bola} hidden className="mascote-bola" src="/mascote/temari.webp" alt="" aria-hidden="true"/>
 </>;
}
