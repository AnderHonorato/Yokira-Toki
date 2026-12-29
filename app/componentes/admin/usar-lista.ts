'use client';
import { useCallback, useEffect, useState } from 'react';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';

type Pagina<T> = { itens: T[]; proximo: string | null };
/** Lista da equipe com filtros e "ver mais". A lista antiga fica na tela enquanto a nova chega. */
export function useListaEquipe<T extends { id: string }, E extends object = object>(filtros: Record<string, string>) {
 const chave = JSON.stringify(filtros), [versao, setVersao] = useState(0), pedido = `${chave}:${versao}`;
 const [l, setL] = useState<{ pedido: string; itens: T[]; proximo: string | null; erro: string; extra: Partial<E> }>({ pedido: '', itens: [], proximo: null, erro: '', extra: {} }), [buscando, setBuscando] = useState(false);
 useEffect(() => {
  const c = new AbortController();
  void requisicaoSocial<Pagina<T> & E>(JSON.parse(chave) as Record<string, string>, undefined, c.signal).then(({ itens, proximo, ...extra }) => setL({ pedido, itens, proximo, erro: '', extra: extra as unknown as Partial<E> }))
   .catch(e => { if (!c.signal.aborted) setL(a => ({ ...a, pedido, itens: [], proximo: null, erro: mensagemErro(e) })); });
  return () => c.abort();
 }, [chave, pedido]);
 async function verMais() {
  if (!l.proximo || buscando) return; setBuscando(true);
  try { const r = await requisicaoSocial<Pagina<T>>({ ...JSON.parse(chave) as Record<string, string>, cursor: l.proximo }); setL(a => { if (a.pedido !== pedido) return a; const ja = new Set(a.itens.map(i => i.id)); return { ...a, itens: [...a.itens, ...r.itens.filter(i => !ja.has(i.id))], proximo: r.proximo }; }); }
  catch (e) { setL(a => ({ ...a, erro: mensagemErro(e) })); } finally { setBuscando(false); }
 }
 return { ...l, carregando: l.pedido !== pedido, buscando, verMais, atualizar: useCallback(() => setVersao(v => v + 1), []) };
}
/** O texto só vira filtro quando a pessoa para de digitar. */
export function useBusca() {
 const [texto, setTexto] = useState(''), [termo, setTermo] = useState('');
 useEffect(() => { const t = setTimeout(() => setTermo(texto.trim()), 350); return () => clearTimeout(t); }, [texto]);
 return { texto, setTexto, termo };
}
