'use client';
import { useEffect, useRef } from 'react';
import { lerConsentimento } from '@/lib/consentimento';
import './anuncio.css';

type Props = { cliente: string; bloco: string; rotulo: string };

/** Um bloco responsivo do AdSense, fora do fluxo de navegação e do player. */
export function Anuncio({ cliente, bloco, rotulo }: Props) {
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
