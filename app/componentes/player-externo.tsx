'use client';
import { useState } from 'react';
import { Play } from 'lucide-react';
import type { EscolhaQualidade } from '@/lib/qualidades';
import './player-extra.css';
import './player-youtube.css';

/** Vídeo que só existe dentro de outra página: a capa é nossa e os controles são os do próprio quadro. */
export default function PlayerExterno({ url, titulo, poster, qualidades, direto = false, aoAbrir }: { url: string; titulo: string; poster?: string; qualidades: EscolhaQualidade; direto?: boolean; aoAbrir: () => void }) {
 const [aberto, setAberto] = useState(direto);
 return <div className="player-shell"><div className="yt-player"><div className="yt-palco">
  {aberto ? <div className="yt-quadro"><iframe src={url} title={titulo} sandbox="allow-scripts allow-same-origin allow-forms allow-presentation" referrerPolicy="no-referrer-when-downgrade" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen/></div>
   : <button type="button" className="yt-capa" onClick={() => { setAberto(true); aoAbrir(); }} aria-label={`Assistir ${titulo}`}>{poster && <img src={poster} alt=""/>}<span className="yt-play"><Play size={34} fill="currentColor"/></span></button>}
 </div>{qualidades.opcoes.length > 1 && <div className="yt-barra"><div className="yt-painel yt-solta"><div><small>Qualidade</small>{qualidades.opcoes.map(o => <button key={o.id} type="button" aria-pressed={o.id === qualidades.atual} onClick={() => qualidades.escolher(o.id)}>{o.nome}</button>)}</div></div></div>}</div></div>;
}
