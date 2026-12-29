'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Activity, CalendarHeart, Clapperboard, Clock3, Eye, EyeOff, Flame, Play, Trophy, X } from 'lucide-react';
import { DADOS_ATIVIDADE, type AtividadePublica as Dados, type DadoAtividade } from '@/lib/atividade-publica';
import { haQuanto } from '@/lib/comunidade';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import { local } from '@/lib/local';
import { requisicaoSocial } from '@/lib/social-cliente';
import { EVENTO_PERFIL } from './premios-bau';
import './atividade-publica.css';

const FICHAS: Record<DadoAtividade, [typeof Eye, string, string]> = { assistindo: [Play, 'Assistindo', '#5b9bff'], visto: [Clock3, 'Visto por último', '#55d3c5'], desde: [CalendarHeart, 'Na comunidade', '#ff8fb8'], dias: [Flame, 'Dias seguidos', '#ff9a4d'], episodios: [Clapperboard, 'Episódios vistos', '#a98bff'], emblemas: [Trophy, 'Emblemas', '#ffc861'] };
const AGORA = 120_000;
function valor(d: DadoAtividade, a: Dados): ReactNode {
 if (d === 'assistindo') return a.assistindo && <><b translate="no">{a.assistindo.titulo}</b><small>Ep. {a.assistindo.episodio} · {haQuanto(a.assistindo.atualizadoEm)}</small></>;
 if (d === 'visto') return a.visto && <b>{Date.now() - a.visto < AGORA ? 'Agora' : haQuanto(a.visto)}</b>;
 if (d === 'desde') return a.desde && <b>{new Date(a.desde).toLocaleDateString(local(), { month: 'short', year: 'numeric' })}</b>;
 return a[d] !== null && <b>{a[d].toLocaleString(local())}</b>;
}
/** Um botão no perfil. Quem visita vê só o que a pessoa deixou; o dono liga e desliga cada dado. */
export default function AtividadePublica({ handle, nome, ativa }: { handle: string; nome: string; ativa: boolean }) {
 const [aberta, setAberta] = useState(false), [dados, setDados] = useState<Dados | null>(null), [erro, setErro] = useState(''), janela = useRef<HTMLDialogElement>(null);
 useEffect(() => {
  if (!aberta) return; const c = new AbortController(); janela.current?.showModal();
  void requisicaoSocial<Dados>({ acao: 'atividade-publica', handle }, undefined, c.signal).then(d => { setDados(d); setErro(''); }).catch(e => { if (!c.signal.aborted) setErro(mensagemErro(e)); });
  return () => c.abort();
 }, [aberta, handle]);
 async function mostrar(d: DadoAtividade, sim: boolean) {
  const trocar = (v: boolean) => setDados(a => a && { ...a, ocultos: v ? a.ocultos.filter(o => o !== d) : [...a.ocultos, d] });
  trocar(sim); try { await requisicaoSocial(null, { acao: 'atividade-mostrar', dado: d, mostrar: sim }); if (d === 'assistindo' || d === 'emblemas') window.dispatchEvent(new Event(EVENTO_PERFIL)); } catch (e) { trocar(!sim); avisarPortal(mensagemErro(e)); }
 }
 const fichas = dados ? DADOS_ATIVIDADE.map(d => [d, valor(d, dados)] as const).filter(([, v]) => dados.proprio || v) : [];
 return <><button type="button" className="perfil-atividade-botao" data-ativa={ativa} onClick={() => { setDados(null); setErro(''); setAberta(true); }}><Activity size={16}/>Atividade pública{ativa && <i aria-label="Assistindo agora"/>}</button>
  {aberta && createPortal(<dialog ref={janela} className="atividade-janela vidro" aria-label={`Atividade de ${nome}`} onClose={() => setAberta(false)} onClick={e => { if (e.target === janela.current) janela.current.close(); }}><div>
   <header><h2>Atividade</h2><button type="button" aria-label="Fechar" onClick={() => janela.current?.close()}><X size={19}/></button></header>
   {erro ? <p role="alert">{erro}</p> : !dados ? <p role="status">Carregando…</p> : fichas.length ? <ul>{fichas.map(([d, v]) => { const [Icone, rotulo, cor] = FICHAS[d], oculto = dados.ocultos.includes(d); return <li key={d} data-oculto={oculto} style={{ '--c': cor } as React.CSSProperties}><span className="atividade-icone"><Icone size={19}/></span><span className="atividade-valor">{v || <b>—</b>}<small>{rotulo}</small></span>
    {dados.proprio && <button type="button" role="switch" aria-checked={!oculto} aria-label={`Mostrar ${rotulo.toLowerCase()} no perfil`} title={oculto ? 'Só você vê' : 'Todos veem'} onClick={() => void mostrar(d, oculto)}>{oculto ? <EyeOff size={18}/> : <Eye size={18}/>}</button>}</li>; })}</ul> : <p>{nome} prefere guardar segredo.</p>}
  </div></dialog>, document.body)}</>;
}
