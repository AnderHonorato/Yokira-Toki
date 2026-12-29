'use client';
import { useState } from 'react';
import { Check, CircleHelp, ShieldAlert, X } from 'lucide-react';
import { diagnosticarBloqueador, type Diagnostico } from '@/lib/detector-bloqueador';
import { salvarSimulacao, useSimulacao, type Simulacao } from '@/lib/simulacao-anuncios';
import { AnuncioSimulado, type FormatoAnuncio } from './anuncio-simulado';

const MODOS: [Simulacao['bloqueador'], string][] = [['desligado', 'Desligado'], ['detectar', 'Detectar de verdade'], ['mostrar', 'Mostrar sempre']];
const FORMATOS: [FormatoAnuncio, string][] = [['faixa', 'Faixa'], ['retangulo', 'Retângulo'], ['celular', 'Celular']];

/** Testes de publicidade: tudo aqui vale só neste navegador, para quem administra. */
export default function AdminAnuncios() {
 const simulacao = useSimulacao();
 const [formato, setFormato] = useState<FormatoAnuncio>('faixa'), [testando, setTestando] = useState(false), [resultado, setResultado] = useState<Diagnostico | null>(null);
 async function testar() {
  setTestando(true); setResultado(null);
  try { setResultado(await diagnosticarBloqueador()); } finally { setTestando(false); }
 }
 return <div className="anuncios-admin">
  <section className="geral-bloco">
   <h2>Simular propaganda</h2>
   <p className="administracao-ajuda">Só você vê, neste navegador.</p>
   <label className="chave"><input type="checkbox" role="switch" checked={simulacao.anuncios} onChange={e => salvarSimulacao({ ...simulacao, anuncios: e.target.checked })}/><span>Mostrar nas páginas do site</span></label>
   <div className="segmentos" role="group" aria-label="Formato da prévia">{FORMATOS.map(([id, nome]) => <button type="button" key={id} aria-pressed={formato === id} onClick={() => setFormato(id)}>{nome}</button>)}</div>
   <AnuncioSimulado formato={formato}/>
  </section>
  <section className="geral-bloco">
   <h2>Bloqueadores</h2>
   <p className="administracao-ajuda">Escolha como o aviso aparece para você.</p>
   <div className="segmentos" role="group" aria-label="Aviso de bloqueador">{MODOS.map(([id, nome]) => <button type="button" key={id} aria-pressed={simulacao.bloqueador === id} onClick={() => salvarSimulacao({ ...simulacao, bloqueador: id })}>{nome}</button>)}</div>
   <button type="button" className="button button-primary" disabled={testando} onClick={() => void testar()}>{testando ? 'Testando…' : 'Testar este navegador'}</button>
   {testando && <div className="detector-radar" aria-hidden="true"><i/></div>}
   {resultado && <div className="detector" role="status" data-bloqueado={resultado.bloqueado}>
    <strong><ShieldAlert size={18} aria-hidden="true"/>{resultado.bloqueado ? 'Bloqueador detectado' : 'Nenhum bloqueador'}</strong>
    <ul>{resultado.sinais.map(s => <li key={s.id} data-sinal={String(s.bloqueado)}>{s.bloqueado === null ? <CircleHelp size={15}/> : s.bloqueado ? <X size={15}/> : <Check size={15}/>}<span>{s.nome}</span><small>{s.detalhe}</small></li>)}</ul>
   </div>}
  </section>
 </div>;
}
