'use client';
import { useState, type CSSProperties } from 'react';
import AcessoConta from './conta/acesso-conta';
import { MarcaAnimada } from './marca-animada';
import './manutencao.css';

/** Tela do site em manutenção. O acesso é o mesmo de todo mundo; ela sai sozinha quando o site volta. */
export default function Manutencao({ nome, mensagem, logado, aoEntrar, previa = false }: { nome: string; mensagem: string; logado: boolean; aoEntrar?: () => void; previa?: boolean }) {
 const [entrando, setEntrando] = useState(false);
 return <div className="manutencao" data-previa={previa}>
  <div className="manutencao-ceu" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--x': `${(i * 61) % 100}%`, '--d': `${9 + (i * 5) % 9}s`, '--a': `-${(i * 7) % 15}s`, '--t': `${6 + (i * 3) % 8}px` } as CSSProperties}/>)}</div>
  <section>
   <MarcaAnimada tamanho={previa ? 96 : 150} destaque/>
   <span className="manutencao-nome">{nome}</span>
   {previa ? <h3>{mensagem}</h3> : <h1>{mensagem}</h1>}
   <span className="manutencao-fio" role="presentation"><i/></span>
   {!previa && (logado ? <button type="button" className="manutencao-entrar" onClick={() => void fetch('/api/auth/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(() => aoEntrar?.()).catch(() => {})}>Sair da conta</button> : entrando ? <AcessoConta aoEntrar={() => aoEntrar?.()}/> : <button type="button" className="manutencao-entrar" onClick={() => setEntrando(true)}>Entrar</button>)}
  </section>
 </div>;
}
