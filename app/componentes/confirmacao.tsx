'use client';
import { useEffect, useRef, useState } from 'react';
import { ShieldAlert, HelpCircle } from 'lucide-react';
import { ouvirPerguntas, type Pergunta } from '@/lib/confirmar';
import './confirmacao.css';

export default function Confirmacao() {
 const [pergunta, setPergunta] = useState<Pergunta | null>(null), [digitado, setDigitado] = useState('');
 const janela = useRef<HTMLDialogElement>(null), resposta = useRef<((sim: boolean) => void) | null>(null);
 useEffect(() => ouvirPerguntas((p, responder) => { resposta.current?.(false); resposta.current = responder; setDigitado(''); setPergunta(p); }), []);
 useEffect(() => { if (pergunta && !janela.current?.open) janela.current?.showModal(); }, [pergunta]);
 const fechar = (sim: boolean) => { resposta.current?.(sim); resposta.current = null; janela.current?.close(); setPergunta(null); };
 if (!pergunta) return null;
 const trancado = !!pergunta.frase && digitado.trim().toUpperCase() !== pergunta.frase;
 return <dialog ref={janela} className="confirmacao" data-perigo={!!pergunta.perigo} aria-labelledby="confirmacao-titulo" onCancel={e => { e.preventDefault(); fechar(false); }} onClick={e => { if (e.target === janela.current) fechar(false); }}>
  <form onSubmit={e => { e.preventDefault(); if (!trancado) fechar(true); }}>
   <span className="confirmacao-icone" aria-hidden="true">{pergunta.perigo ? <ShieldAlert size={30}/> : <HelpCircle size={30}/>}</span>
   <h2 id="confirmacao-titulo">{pergunta.titulo}</h2>
   {pergunta.texto && <p>{pergunta.texto}</p>}
   {pergunta.frase && <label>Para confirmar, digite <b>{pergunta.frase}</b><input autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} value={digitado} onChange={e => setDigitado(e.target.value)}/></label>}
   <div><button type="button" className="button button-subtle" autoFocus={!pergunta.frase} onClick={() => fechar(false)}>Voltar</button><button type="submit" className="button confirmacao-sim" disabled={trancado}>{pergunta.acao || 'Confirmar'}</button></div>
  </form>
 </dialog>;
}
