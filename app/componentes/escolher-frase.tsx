'use client';
import { useEffect, useRef } from 'react';
import { Check, LockKeyhole, X } from 'lucide-react';
import type { FraseTrancada } from '@/lib/frases';
import { abrirPlanos } from '@/lib/planos';
import { FrasePerfil } from './frase-perfil';
import './escolher-frase.css';

type Props = { frases: string[]; trancadas: FraseTrancada[]; valor: string; escolher: (frase: string) => void; fechar: () => void };
export default function EscolherFrase({ frases, trancadas, valor, escolher, fechar }: Props) {
 const janela = useRef<HTMLDialogElement>(null);
 useEffect(() => { const d = janela.current; if (d && !d.open) d.showModal(); }, []);
 const pegar = (f: string) => { escolher(f); janela.current?.close(); };
 return <dialog ref={janela} className="frases-janela" aria-labelledby="frases-titulo" onClose={fechar} onClick={e => { if (e.target === e.currentTarget) janela.current?.close(); }}><div>
  <header><h2 id="frases-titulo">Sua frase</h2><button type="button" aria-label="Fechar" onClick={() => janela.current?.close()}><X size={19}/></button></header>
  <div className="frases-lista">
   <button type="button" aria-pressed={!valor} onClick={() => pegar('')}><span>Sem frase</span>{!valor && <Check size={17}/>}</button>
   {frases.map(f => <button type="button" key={f} aria-pressed={valor === f} onClick={() => pegar(f)}><FrasePerfil texto={f} compacta/>{valor === f && <Check size={17}/>}</button>)}
   {trancadas.map(f => <button type="button" key={f.texto} data-trancada="true" aria-disabled={f.como !== 'Plano Yokira'} onClick={() => { if (f.como === 'Plano Yokira') { janela.current?.close(); abrirPlanos(); } }}><FrasePerfil texto={f.texto} compacta/><small><LockKeyhole size={12} aria-hidden="true"/>{f.como}</small></button>)}
  </div></div></dialog>;
}
