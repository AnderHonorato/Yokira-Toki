'use client';
import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import type { EscolhaQualidade } from '@/lib/qualidades';
import './player-extra.css';
import './player-youtube.css';

/** Vídeo que só existe dentro de outra página: a capa é nossa e os controles são os do próprio quadro. */
export default function PlayerExterno({ url, titulo, poster, qualidades, direto = false, aoAbrir, minutos = 0, aoTerminar }: { url: string; titulo: string; poster?: string; qualidades: EscolhaQualidade; direto?: boolean; aoAbrir: () => void; minutos?: number; aoTerminar?: () => void }) {
 const [aberto, setAberto] = useState(direto), fim = useRef(aoTerminar);
 useEffect(() => { fim.current = aoTerminar; });
 // O quadro não conta nada para nós: vale o tempo com a página à vista, até uns 85% do episódio.
 useEffect(() => {
  if (!aberto || !minutos) return; let s = 0;
  const t = setInterval(() => { if (document.hidden) return; s += 15; if (s >= minutos * 60 * .85) { clearInterval(t); fim.current?.(); } }, 15_000);
  return () => clearInterval(t);
 }, [aberto, minutos]);
 return <div className="player-shell"><div className="yt-player"><div className="yt-palco">
  {aberto ? <div className="yt-quadro"><iframe src={url} title={titulo} sandbox="allow-scripts allow-same-origin allow-forms allow-presentation" referrerPolicy="no-referrer-when-downgrade" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen/></div>
   : <button type="button" className="yt-capa" onClick={() => { setAberto(true); aoAbrir(); }} aria-label={`Assistir ${titulo}`}>{poster && <img src={poster} alt=""/>}<span className="yt-play"><Play size={34} fill="currentColor"/></span></button>}
 </div>{qualidades.opcoes.length > 1 && <div className="yt-barra"><div className="yt-painel yt-solta"><div><small>Qualidade</small>{qualidades.opcoes.map(o => <button key={o.id} type="button" aria-pressed={o.id === qualidades.atual} onClick={() => qualidades.escolher(o.id)}>{o.nome}</button>)}</div></div></div>}</div></div>;
}
