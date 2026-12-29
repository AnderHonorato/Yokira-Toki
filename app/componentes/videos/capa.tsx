'use client';
import { useRef } from 'react';
import { Film, ImagePlus } from 'lucide-react';

/** A própria capa é o botão de trocar. */
export default function CapaDoVideo({ capa, travada, mudar }: { capa: string; travada?: boolean; mudar: (url: string, arquivo: Blob) => void }) {
 const campo = useRef<HTMLInputElement>(null);
 return <button type="button" className="vd-capa" disabled={travada} aria-label="Trocar capa" title="Trocar capa" onClick={() => campo.current?.click()}>
  {capa ? <img key={capa} src={capa} alt="" referrerPolicy="no-referrer" onError={e => { e.currentTarget.style.visibility = 'hidden'; }}/> : <Film size={24}/>}<span><ImagePlus size={17}/></span>
  <input ref={campo} type="file" accept="image/png,image/jpeg,image/webp,image/avif" hidden onClick={e => e.stopPropagation()} onChange={e => { const f = e.target.files?.[0]; if (f) mudar(URL.createObjectURL(f), f); e.target.value = ''; }}/>
 </button>;
}
