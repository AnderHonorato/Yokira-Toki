'use client';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Clapperboard, Info, Users, X } from 'lucide-react';
import { faltaAntes, GUIAS } from '@/lib/guias';
import { idDoTrailer, ordemParaAssistir, semAcento } from '@/lib/acervo-util';
import { lerEpisodios, useNotas } from '@/lib/titulo-cliente';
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
export function BotaoTrailer({ titulo, principal = false }: { titulo: Titulo; principal?: boolean }) {
 const id = idDoTrailer(titulo.trailer), janela = useRef<HTMLDialogElement>(null), [aberto, setAberto] = useState(false);
 if (!id) return null;
 const fechar = () => { janela.current?.close(); setAberto(false); };
 return <><button type="button" className={principal ? 'button button-primary botao-trailer' : 'button botao-trailer'} onClick={() => { setAberto(true); janela.current?.showModal(); }}><Clapperboard size={17}/>{principal ? 'Ver trailer' : 'Trailer'}</button>
  <dialog ref={janela} className="trailer-janela" aria-label={`Trailer de ${titulo.nome}`} onCancel={() => setAberto(false)} onClick={e => { if (e.target === e.currentTarget) fechar(); }}>{aberto && <div><header><b>{titulo.nome}</b><button type="button" aria-label="Fechar trailer" onClick={fechar}><X size={20}/></button></header><PlayerYoutube id={id} titulo={`Trailer: ${titulo.nome}`} poster={titulo.capa || titulo.poster}/></div>}</dialog></>;
}
/** Sem vídeo ou com o vídeo fora do ar, o trailer oficial ocupa o lugar da tela vazia. */
export function TrailerReserva({ titulo, aviso, tentar }: { titulo?: Titulo; aviso: string; tentar?: () => void }) {
 const id = idDoTrailer(titulo?.trailer);
 return <div className="trailer-reserva" data-sem={!id || undefined}><header role={tentar ? 'alert' : undefined}><Clapperboard size={20} aria-hidden="true"/><p><b>{aviso}</b>{id && <small>Enquanto isso, veja o trailer.</small>}</p>{tentar && <button type="button" className="button button-subtle" onClick={tentar}>Tentar de novo</button>}</header>
  {id && titulo && <PlayerYoutube id={id} titulo={`Trailer: ${titulo.nome}`} poster={titulo.capa || titulo.poster}/>}</div>;
}
/** A história começa antes do que existe aqui: melhor saber agora do que cair no meio. */
export function ComecoQueFalta({ titulo, numeros }: { titulo: Titulo; numeros: number[] }) {
 const falta = titulo.franquia ? null : faltaAntes(titulo.slug, numeros); // Com a história montada pela equipe, vale a dela.
 return falta ? <p className="comeco-falta"><Info size={18} aria-hidden="true"/><span>Esta história começa antes. Ainda não temos aqui: <b>{falta}</b>.</span></p> : null;
}
/** Temporadas, filmes e especiais da mesma história, numerados. O que falta aparece apagado, com o pedido ao lado. */
export function OrdemParaAssistir({ titulo, dados, navegar }: { titulo: Titulo; dados: Titulo[]; navegar: Navegar }) {
 const [numeros, setNumeros] = useState<number[]>([]), [avulso, setAvulso] = useState(false);
 useEffect(() => { let vivo = true; lerEpisodios(titulo.id).then(d => { if (vivo) { setNumeros(d.temporadas.map(t => t.numero)); setAvulso(d.episodios.length > 0); } }).catch(() => {}); return () => { vivo = false; }; }, [titulo.id]);
 const lista = useMemo<Passo[]>(() => {
  const daEquipe = ordemParaAssistir(titulo, dados);
  if (daEquipe.length) return daEquipe.map(t => ({ nome: t.nome, linha: `${t.tipo} · ${t.ano}`, poster: t.poster, aqui: t.id === titulo.id, id: t.id }));
  return (GUIAS[titulo.slug] || []).map(p => {
   const outro = p.t || p.esta ? undefined : dados.find(t => t.id !== titulo.id && semAcento(t.nome) === semAcento(p.nome) && Math.abs(t.ano - p.ano) < 2), aqui = !!p.t || !!p.esta, tem = p.t ? numeros.includes(p.t) : p.esta ? avulso : !!outro;
   return { nome: p.nome, linha: [p.tipo, p.ano, p.eps && `${p.eps} ep.`, p.extra && 'opcional'].filter(Boolean).join(' · '), poster: outro?.poster || (aqui ? titulo.poster : ''), aqui, id: outro?.id, falta: !tem && !outro };
  });
 }, [titulo, dados, numeros, avulso]);
 if (!lista.length) return null;
 const falta = lista.some(p => p.falta);
 return <section className="ordem" aria-label="Ordem para assistir"><div className="ordem-topo"><h2>Ordem para assistir</h2>{falta && <button type="button" className="button button-subtle" onClick={() => navegar('descobrir', { aba: 'pedidos' })}>Pedir o que falta</button>}</div>
  <ol>{lista.map((p, i) => { const dentro = <><b>{i + 1}</b>{p.poster ? <img src={p.poster} alt="" loading="lazy"/> : <i aria-hidden="true"><Clapperboard size={20}/></i>}<span><strong>{p.nome}</strong><small>{p.linha}</small>{p.falta && <em>Ainda não temos</em>}</span></>;
   return <li key={p.nome + i} style={{ '--i': Math.min(i, 8) } as CSSProperties} data-falta={p.falta || undefined}>{p.id && !p.aqui ? <button type="button" onClick={() => navegar('titulo', { id: p.id! })}>{dentro}</button> : <div data-aqui={p.aqui || undefined}>{dentro}</div>}</li>; })}</ol></section>;
}
type Passo = { nome: string; linha: string; poster: string; aqui: boolean; id?: string; falta?: boolean };
