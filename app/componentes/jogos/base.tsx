'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Flame, Heart } from 'lucide-react';
import { semAcento } from '@/lib/acervo-util';
import type { Titulo } from '../catalogo';

export type Navegar = (p: string, v?: Record<string, string>) => void;
/** O que cada jogo de habilidade recebe. Ele só avisa quando acabou; a moldura cuida do resto. */
export type JogoProps = { catalogo: Titulo[]; fim: (pontos: number) => void };
export const estilo = (v: Record<string, string | number>) => v as CSSProperties;
/** Relógio de uma partida: anda só enquanto `anda` for verdadeiro e a página estiver à vista. */
export function useRelogio(inicio: number, anda: boolean, acabou: () => void) {
 const [resta, setResta] = useState(inicio), aoFim = useRef(acabou);
 useEffect(() => { aoFim.current = acabou; });
 useEffect(() => { if (!anda) return; const t = setInterval(() => { if (document.visibilityState === 'visible') setResta(r => Math.max(0, r - .1)); }, 100); return () => clearInterval(t); }, [anda]);
 const zerou = resta <= 0; useEffect(() => { if (zerou && anda) aoFim.current(); }, [zerou, anda]);
 return [resta, setResta] as const;
}
/** Placar comum: vidas em corações, sequência em chama e o tempo como pavio que queima. */
export function Placar({ pontos, vidas, combo = 0, tempo, total, extra }: { pontos: number; vidas?: number; combo?: number; tempo?: number; total?: number; extra?: ReactNode }) {
 return <div className="jg-placar"><strong key={pontos} className="jg-pontos">{pontos}</strong>
  {combo > 1 && <span className="jg-combo" key={combo}><Flame size={17} fill="currentColor" aria-hidden="true"/>×{combo}</span>}{extra}
  {vidas !== undefined && <span className="jg-vidas" role="img" aria-label={`${vidas} vidas`}>{[0, 1, 2].map(i => <Heart key={i} size={19} data-tem={i < vidas} aria-hidden="true"/>)}</span>}
  {tempo !== undefined && total !== undefined && <span className="jg-pavio" role="timer" aria-label={`${Math.ceil(tempo)} segundos`} data-pouco={tempo / total < .22}><i style={estilo({ '--t': Math.max(0, Math.min(1, tempo / total)) })}/></span>}</div>;
}
export const Capa = ({ t, vezes }: { t: Titulo; vezes?: string }) => <img src={t.poster} alt={vezes || ''} draggable={false} decoding="async"/>;
/** Animes com capa, sem repetir a imagem. */
export const comCapa = (c: Titulo[]) => { const vistos = new Set<string>(); return c.filter(t => t.poster && !vistos.has(t.poster) && vistos.add(t.poster)); };
/** Procura por capas em vez de uma lista de nomes. */
export function EscolherCapa({ catalogo, fora, ocupado, escolher }: { catalogo: Titulo[]; fora: Set<string>; ocupado: boolean; escolher: (t: Titulo) => void }) {
 const [busca, setBusca] = useState(''), q = semAcento(busca.trim()), lista = catalogo.filter(t => !fora.has(t.id) && (!q || semAcento(t.nome).includes(q))).slice(0, 60);
 return <div className="jg-escolher"><input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar anime" aria-label="Buscar anime"/>
  <div className="jg-capas">{lista.map(t => <button type="button" key={t.id} disabled={ocupado} onClick={() => escolher(t)}><Capa t={t}/><span>{t.nome}</span></button>)}{!lista.length && <p>Nada com esse nome.</p>}</div></div>;
}
