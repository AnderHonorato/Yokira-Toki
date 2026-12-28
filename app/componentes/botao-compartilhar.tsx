'use client';
import { useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { avisarPortal, temConta } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import { conferirPontos } from './marcos';

/** Abre o compartilhamento do aparelho; no computador copia o link. */
export function BotaoCompartilhar({ id, nome }: { id: string; nome: string }) {
 const [feito, setFeito] = useState(false);
 async function compartilhar() {
  const url = `${location.origin}/?p=titulo&id=${encodeURIComponent(id)}`;
  try {
   if (navigator.share && window.matchMedia('(pointer:coarse)').matches) await navigator.share({ title: nome, text: `Olha esse anime: ${nome}`, url });
   else { await navigator.clipboard.writeText(url); avisarPortal('Link copiado.'); }
  } catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) avisarPortal('Não foi possível compartilhar agora.'); return; }
  setFeito(true); setTimeout(() => setFeito(false), 1800);
  if (temConta()) void requisicaoSocial(null, { acao: 'compartilhar-anime', tituloId: id }).then(conferirPontos).catch(() => {});
 }
 return <button type="button" className="button" onClick={() => void compartilhar()} aria-label={`Compartilhar ${nome}`}>{feito ? <Check size={17}/> : <Share2 size={17}/>}Compartilhar</button>;
}
