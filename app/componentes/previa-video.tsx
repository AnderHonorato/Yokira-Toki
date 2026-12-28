'use client';
import { useEffect, useRef, useState } from 'react';
import type Hls from 'hls.js';

/** Segundo vídeo, mudo e na menor qualidade, só para mostrar o ponto indicado. Carrega no primeiro uso. */
export function PreviaVideo({ url, segundo, ativo }: { url: string; segundo: number; ativo: boolean }) {
 const video = useRef<HTMLVideoElement>(null), alvo = useRef(segundo), [pronto, setPronto] = useState(false), [usado, setUsado] = useState(ativo);
 if (ativo && !usado) setUsado(true);
 useEffect(() => {
  const v = video.current; if (!v || !usado) return;
  let hls: Hls | null = null, vivo = true;
  if (/\.m3u8(?:\?|$)/i.test(url)) void import('hls.js').then(({ default: H }) => {
   if (!vivo) return; if (!H.isSupported()) { v.src = url; return; }
   hls = new H({ startLevel: 0, maxBufferLength: 4, maxMaxBufferLength: 6 }); hls.autoLevelCapping = 0; hls.loadSource(url); hls.attachMedia(v);
  }).catch(() => {});
  else v.src = url;
  return () => { vivo = false; hls?.destroy(); v.removeAttribute('src'); v.load(); };
 }, [url, usado]);
 useEffect(() => { alvo.current = segundo; const v = video.current; if (ativo && v && v.readyState >= 1 && !v.seeking) v.currentTime = segundo; }, [segundo, ativo]);
 return <video ref={video} className="yp-previa-video" data-pronto={pronto} muted playsInline preload="auto" tabIndex={-1} aria-hidden="true"
  onLoadedMetadata={e => { e.currentTarget.currentTime = alvo.current; }}
  onSeeked={e => { setPronto(true); if (Math.abs(e.currentTarget.currentTime - alvo.current) > .6) e.currentTarget.currentTime = alvo.current; }}/>;
}
