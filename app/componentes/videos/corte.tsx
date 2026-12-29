'use client';
import { useEffect, useRef, useState } from 'react';
import { ImageDown } from 'lucide-react';
import { lerVideo } from '@/lib/enviar-video';
import { tempo } from '@/lib/tempo-video';

export default function Corte({ arquivo, segundos, corte, mudar, capa }: { arquivo: File; segundos: number; corte: { inicio: number; fim: number }; mudar: (c: { inicio: number; fim: number }) => void; capa: (b: Blob) => void }) {
 const video = useRef<HTMLVideoElement>(null), [tirando, setTirando] = useState(false);
 useEffect(() => { const url = URL.createObjectURL(arquivo), v = video.current; if (v) v.src = url; return () => { if (v) { v.removeAttribute('src'); v.load(); } URL.revokeObjectURL(url); }; }, [arquivo]);
 const ir = (s: number) => { if (video.current) video.current.currentTime = s; };
 const quadro = async () => { setTirando(true); const r = await lerVideo(arquivo, video.current?.currentTime || 0); if (r.capa) capa(r.capa); setTirando(false); };
 return <div className="vd-corte"><video ref={video} controls muted playsInline/>
  <div><label>Começa em <b>{tempo(corte.inicio)}</b><input type="range" min={0} max={segundos} step={.5} value={corte.inicio} onChange={e => { const v = Math.min(Number(e.target.value), corte.fim - 1); mudar({ ...corte, inicio: Math.max(0, v) }); ir(v); }}/></label>
   <label>Termina em <b>{tempo(corte.fim)}</b><input type="range" min={0} max={segundos} step={.5} value={corte.fim} onChange={e => { const v = Math.max(Number(e.target.value), corte.inicio + 1); mudar({ ...corte, fim: Math.min(segundos, v) }); ir(v); }}/></label>
   <button type="button" className="button button-subtle" disabled={tirando} onClick={() => void quadro()}><ImageDown size={16}/>{tirando ? 'Pegando…' : 'Usar este quadro como capa'}</button></div></div>;
}
