'use client';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { SmilePlus } from 'lucide-react';
import { EscolherReacao, type useReacoes } from './mensagem-social';
/** Um botão só; as seis reações abrem por cima de tudo, sempre dentro da tela. */
export default function BotaoReagir(uso: ReturnType<typeof useReacoes>) {
 const [aberto, setAberto] = useState(false), raiz = useRef<HTMLSpanElement>(null), caixa = useRef<HTMLSpanElement>(null), [lugar, setLugar] = useState<CSSProperties>({ visibility: 'hidden' });
 useEffect(() => {
  if (!aberto) return;
  const fora = (e: Event) => { if (!raiz.current?.contains(e.target as Node)) setAberto(false); };
  document.addEventListener('pointerdown', fora); return () => document.removeEventListener('pointerdown', fora);
 }, [aberto]);
 useLayoutEffect(() => {
  const c = caixa.current; if (!aberto || !c) return;
  if (!c.matches(':popover-open')) c.showPopover?.();
  // Acompanha a mensagem quando a conversa rola.
  const por = () => { const b = raiz.current?.getBoundingClientRect(); if (!b) return; if (b.bottom < 0 || b.top > innerHeight) { setAberto(false); return; } const W = document.documentElement.clientWidth, acima = b.top - c.offsetHeight - 6; setLugar({ left: Math.max(8, Math.min(b.left + b.width / 2 - c.offsetWidth / 2, W - c.offsetWidth - 8)), top: acima > 70 ? acima : b.bottom + 6 }); };
  por(); addEventListener('scroll', por, true); addEventListener('resize', por);
  return () => { removeEventListener('scroll', por, true); removeEventListener('resize', por); };
 }, [aberto]);
 return <span className="reagir-abrir" ref={raiz} onKeyDown={e => { if (e.key === 'Escape' && aberto) { e.stopPropagation(); setAberto(false); } }}><button type="button" aria-label="Reagir" title="Reagir" aria-expanded={aberto} onClick={() => setAberto(v => !v)}><SmilePlus size={17}/></button>
  {aberto && <span className="reagir-caixa" popover="manual" ref={caixa} style={lugar}><EscolherReacao {...uso} aoEscolher={() => setAberto(false)}/></span>}</span>;
}
