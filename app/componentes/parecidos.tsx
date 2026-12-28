'use client';
import { useEffect, useState, type CSSProperties } from 'react';
import { requisicaoSocial } from '@/lib/social-cliente';
import type { Parecido } from '@/lib/eventos-comunidade';
import type { Titulo } from './catalogo';
import './parecidos.css';

/** "Se gostou de X, veja Y". Sem resposta do servidor a seção não aparece, e a página segue igual. */
export default function Parecidos({ titulo, dados, navegar, aoMostrar }: { titulo: Titulo; dados: Titulo[]; navegar: (p: string, v?: Record<string, string>) => void; aoMostrar?: (ids: string[]) => void }) {
 const [lista, setLista] = useState<Parecido[]>([]);
 useEffect(() => {
  const c = new AbortController();
  void requisicaoSocial<{ parecidos: Parecido[] }>({ acao: 'parecidos', id: titulo.id }, undefined, c.signal).then(r => { setLista(r.parecidos); aoMostrar?.(r.parecidos.map(p => p.id)); }).catch(() => {});
  return () => { c.abort(); aoMostrar?.([]); };
 }, [titulo.id, aoMostrar]);
 const vistos = lista.flatMap(p => { const t = dados.find(x => x.id === p.id); return t ? [{ t, motivo: p.motivo }] : []; });
 if (!vistos.length) return null;
 return <section className="parecidos"><h2>Se gostou de <em>{titulo.nome}</em></h2><div>{vistos.map(({ t, motivo }, i) => <button type="button" key={t.id} style={{ '--i': i } as CSSProperties} onClick={() => navegar('titulo', { id: t.id })}><img src={t.poster} alt="" loading="lazy"/><span><strong>{t.nome}</strong><small>{motivo}</small></span></button>)}</div></section>;
}
