'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { lerConsentimento } from '@/lib/consentimento';
import { abrirPlanos } from '@/lib/planos';
import { AnuncioSimulado } from './anuncio-simulado';
import './anuncio.css';

export type Publicidade = { cliente: string; bloco: string; meio: string };
/** O portal decide se a página atual pode ter anúncio; as telas só marcam o lugar. */
export const ContextoAnuncio = createContext<{ dados: Publicidade | null; simular: boolean; rotulo: string; comPlanos?: boolean }>({ dados: null, simular: false, rotulo: 'Publicidade' });
/** Só aparece junto de um anúncio que carregou. */
const TirarAnuncios = () => <button type="button" className="anuncio-tirar" onClick={abrirPlanos}>Tirar anúncios</button>;
/** Um lugar de anúncio. Pedido bem antes de entrar na tela, para já estar no lugar quando a pessoa chegar. Só carrega quando a pessoa chega perto: conta mais visualizações reais e não pesa na abertura. */
export function EspacoAnuncio({ posicao = 'fim' }: { posicao?: 'fim' | 'meio' }) {
  const { dados, simular, rotulo, comPlanos } = useContext(ContextoAnuncio), marca = useRef<HTMLSpanElement>(null), [perto, setPerto] = useState(false), bloco = dados?.[posicao === 'fim' ? 'bloco' : 'meio'];
  useEffect(() => {
    if (!marca.current || perto) return;
    const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) setPerto(true); }, { rootMargin: '1200px 0px' });
    o.observe(marca.current); return () => o.disconnect();
  }, [perto, bloco]);
  if (simular) return <div className="anuncio-lugar"><AnuncioSimulado rotulo={rotulo}/>{comPlanos && <TirarAnuncios/>}</div>;
  if (!dados || !bloco) return null;
  return <div className="anuncio-lugar"><span ref={marca}/>{perto && <Anuncio cliente={dados.cliente} bloco={bloco} rotulo={rotulo}/>}{comPlanos && <TirarAnuncios/>}</div>;
}

type Props = { cliente: string; bloco: string; rotulo: string };
/** Um bloco responsivo do AdSense, fora do fluxo de navegação e do player. */
function Anuncio({ cliente, bloco, rotulo }: Props) {
  const elemento = useRef<HTMLModElement>(null);
  useEffect(() => {
    const src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + cliente;
    if (!document.querySelector(`script[src="${src}"]`)) {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = src;
      document.head.appendChild(script);
    }
    if (elemento.current && !elemento.current.dataset.adsbygoogleStatus) {
      const janela = window as unknown as { adsbygoogle?: unknown[] };
      try { const fila = (janela.adsbygoogle ||= []) as unknown[] & { requestNonPersonalizedAds?: number }; fila.requestNonPersonalizedAds = lerConsentimento() === 'todos' ? 0 : 1; fila.push({}); } catch { /* Bloqueador ou script indisponível. */ }
    }
  }, [cliente]);
  return (
    <aside className="anuncio" aria-label={rotulo}>
      <span>{rotulo}</span>
      <ins ref={elemento} className="adsbygoogle" data-ad-client={cliente} data-ad-slot={bloco} data-ad-format="auto" data-full-width-responsive="true" />
    </aside>
  );
}
