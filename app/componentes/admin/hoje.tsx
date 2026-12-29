'use client';
import { useEffect, useState, type CSSProperties } from 'react';
import { CalendarCheck2 } from 'lucide-react';
import { requisicaoSocial } from '@/lib/social-cliente';
import './painel-equipe.css';

type Item = { tituloId: string; anime: string; poster: string; numero: number; quando: number; estado: 'no-ar' | 'agendado' | 'rascunho' | 'falta' };
const NOMES: Record<Item['estado'], string> = { 'no-ar': 'No ar', agendado: 'Agendado', rascunho: 'Em rascunho', falta: 'Falta o vídeo' };
/** Só aparece quando há algo para hoje. */
export default function PublicarHoje({ navegar, podeEditar }: { navegar: (p: string, v?: Record<string, string>) => void; podeEditar: boolean }) {
 const [d, setD] = useState<{ agora: number; itens: Item[] } | null>(null);
 useEffect(() => { const c = new AbortController(); void requisicaoSocial<{ agora: number; itens: Item[] }>({ acao: 'publicar-hoje' }, undefined, c.signal).then(setD).catch(() => {}); return () => c.abort(); }, []);
 if (!d?.itens.length) return null;
 const faltam = d.itens.filter(i => i.estado === 'falta' || i.estado === 'rascunho').length, hoje = new Date(d.agora).toDateString();
 return <section className="geral-bloco eq-hoje"><h2><CalendarCheck2 size={17} aria-hidden="true"/>Para publicar hoje{!!faltam && <em>{faltam}</em>}</h2>
  <ul>{d.itens.map((i, n) => { const q = new Date(i.quando), dentro = <><img src={i.poster} alt="" loading="lazy" referrerPolicy="no-referrer"/><span><b>{i.anime}</b><small>Ep. {i.numero} · {q.toDateString() === hoje ? q.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : `desde ${q.toLocaleDateString('pt-BR', { weekday: 'short' })}`}</small></span><em data-estado={i.estado}>{NOMES[i.estado]}</em></>;
   return <li key={i.tituloId + i.numero} style={{ '--i': n } as CSSProperties}>{podeEditar ? <button type="button" onClick={() => navegar('acervo-admin', { id: i.tituloId })}>{dentro}</button> : <div>{dentro}</div>}</li>; })}</ul></section>;
}
