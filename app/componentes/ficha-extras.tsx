'use client';
import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { Clapperboard, Users, X } from 'lucide-react';
import { idDoTrailer, ordemParaAssistir } from '@/lib/acervo-util';
import { useNotas } from '@/lib/titulo-cliente';
import type { Titulo } from './catalogo';
import PlayerYoutube from './player-youtube';
import './ficha-extras.css';

type Navegar = (p: string, v?: Record<string, string>) => void;
/** Selo com as cores oficiais da classificação indicativa. */
export const Classificacao = ({ valor }: { valor?: string }) => valor ? <span className="classificacao" data-c={valor} title={valor === 'L' ? 'Livre para todos' : `Não recomendado para menores de ${valor} anos`} aria-label={valor === 'L' ? 'Classificação livre' : `Classificação ${valor} anos`}>{valor}</span> : null;
export function NotaComunidade({ id }: { id: string }) {
 const n = useNotas()?.[id];
 return n ? <span className="nota-comunidade" title="Média das notas que as pessoas deram na própria lista"><Users size={15} aria-hidden="true"/><b>{n[0].toFixed(1)}</b><small>{n[1]} {n[1] === 1 ? 'voto' : 'votos'}</small></span> : null;
}
export function BotaoTrailer({ titulo }: { titulo: Titulo }) {
 const id = idDoTrailer(titulo.trailer), janela = useRef<HTMLDialogElement>(null), [aberto, setAberto] = useState(false);
 if (!id) return null;
 const fechar = () => { janela.current?.close(); setAberto(false); };
 return <><button type="button" className="button" onClick={() => { setAberto(true); janela.current?.showModal(); }}><Clapperboard size={17}/>Trailer</button>
  <dialog ref={janela} className="trailer-janela" aria-label={`Trailer de ${titulo.nome}`} onCancel={() => setAberto(false)} onClick={e => { if (e.target === e.currentTarget) fechar(); }}>{aberto && <div><header><b>{titulo.nome}</b><button type="button" aria-label="Fechar trailer" onClick={fechar}><X size={20}/></button></header><PlayerYoutube id={id} titulo={`Trailer: ${titulo.nome}`} poster={titulo.capa || titulo.poster}/></div>}</dialog></>;
}
/** Temporadas e filmes da mesma história, numerados. */
export function OrdemParaAssistir({ titulo, dados, navegar }: { titulo: Titulo; dados: Titulo[]; navegar: Navegar }) {
 const lista = useMemo(() => ordemParaAssistir(titulo, dados), [titulo, dados]);
 if (!lista.length) return null;
 return <section className="ordem" aria-label="Ordem para assistir"><h2>Ordem para assistir</h2><ol>{lista.map((t, i) => <li key={t.id} style={{ '--i': i } as CSSProperties}><button type="button" aria-current={t.id === titulo.id || undefined} disabled={t.id === titulo.id} onClick={() => navegar('titulo', { id: t.id })}><b>{i + 1}</b><img src={t.poster} alt="" loading="lazy"/><span><strong>{t.nome}</strong><small>{t.tipo} · {t.ano}</small></span></button></li>)}</ol></section>;
}
