'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Mail, ShieldCheck } from 'lucide-react';
import { confirmar } from '@/lib/confirmar';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import './duas-etapas.css';

type Acesso = { correio: boolean; ligada: boolean; confirmada: boolean; email: string };
const lerAcesso = (sinal?: AbortSignal) => requisicaoSocial<Acesso>({ acao: 'equipe-acesso' }, undefined, sinal);
/** Pede o código, confere e avisa quem chamou. */
function Codigo({ email, aoConfirmar }: { email: string; aoConfirmar: () => void }) {
 const [enviado, setEnviado] = useState(false), [codigo, setCodigo] = useState(''), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState(''), [espera, setEspera] = useState(0), campo = useRef<HTMLInputElement>(null);
 useEffect(() => { if (!espera) return; const t = setTimeout(() => setEspera(e => e - 1), 1000); return () => clearTimeout(t); }, [espera]);
 useEffect(() => { if (enviado) campo.current?.focus(); }, [enviado]);
 async function enviar() { setOcupado(true); setErro(''); try { await requisicaoSocial(null, { acao: 'equipe-codigo' }); setEnviado(true); setCodigo(''); setEspera(60); } catch (e) { setErro(mensagemErro(e)); } finally { setOcupado(false); } }
 async function conferir(valor: string) { setOcupado(true); setErro(''); try { await requisicaoSocial(null, { acao: 'equipe-confirmar', codigo: valor }); aoConfirmar(); } catch (e) { setErro(mensagemErro(e)); setCodigo(''); setOcupado(false); campo.current?.focus(); } }
 if (!enviado) return <div className="de-codigo"><button type="button" className="button button-primary" disabled={ocupado} onClick={() => void enviar()}><Mail size={17}/>{ocupado ? 'Enviando…' : 'Enviar código'}</button>{email && <small>Vai para {email}</small>}{erro && <p role="alert">{erro}</p>}</div>;
 return <form className="de-codigo" onSubmit={e => { e.preventDefault(); if (codigo.length === 6) void conferir(codigo); }}>
  <label htmlFor="de-campo">Código de 6 números</label>
  <input ref={campo} id="de-campo" value={codigo} inputMode="numeric" autoComplete="one-time-code" maxLength={6} aria-invalid={!!erro} readOnly={ocupado} onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); setCodigo(v); setErro(''); if (v.length === 6 && !ocupado) void conferir(v); }}/>
  {erro ? <p role="alert">{erro}</p> : <small>Enviado para {email}. Vale 10 minutos.</small>}
  <button type="button" className="button button-subtle" disabled={ocupado || espera > 0} onClick={() => void enviar()}>{espera ? `Pedir outro em ${espera}s` : 'Pedir outro código'}</button>
 </form>;
}
/** Fica na frente do painel. Só pergunta o código quando a verificação está ligada. */
export function PortaEquipe({ children }: { children: ReactNode }) {
 const [acesso, setAcesso] = useState<Acesso | null>(null), [erro, setErro] = useState(''), [vez, setVez] = useState(0);
 useEffect(() => { const c = new AbortController(); lerAcesso(c.signal).then(a => { setAcesso(a); setErro(''); }).catch(e => { if (!c.signal.aborted) setErro(mensagemErro(e)); }); return () => c.abort(); }, [vez]);
 if (acesso && (!acesso.ligada || acesso.confirmada)) return children;
 if (erro) return <section className="de-porta" role="alert"><ShieldCheck size={34} aria-hidden="true"/><h1>O painel não respondeu</h1><p>{erro}</p><button type="button" className="button" onClick={() => setVez(v => v + 1)}>Tentar de novo</button></section>;
 if (!acesso) return <div className="empty-state" aria-busy="true"/>;
 return <section className="de-porta"><ShieldCheck size={34} aria-hidden="true"/><h1>Confirme que é você</h1><p>Uma vez por dia em cada aparelho.</p><Codigo email={acesso.email} aoConfirmar={() => setAcesso({ ...acesso, confirmada: true })}/></section>;
}
/** Ligar e desligar, na Visão geral. */
export function AjusteDuasEtapas() {
 const [acesso, setAcesso] = useState<Acesso | null>(null), [pedindo, setPedindo] = useState(false), [ocupado, setOcupado] = useState(false);
 useEffect(() => { const c = new AbortController(); lerAcesso(c.signal).then(setAcesso).catch(() => {}); return () => c.abort(); }, []);
 const mudar = useCallback(async (ligar: boolean) => { setOcupado(true); try { await requisicaoSocial(null, { acao: 'equipe-duas-etapas', ligar }); setAcesso(a => a && { ...a, ligada: ligar, confirmada: true }); setPedindo(false); avisarPortal(ligar ? 'Verificação em duas etapas ligada.' : 'Verificação em duas etapas desligada.'); } catch (e) { avisarPortal(mensagemErro(e)); } finally { setOcupado(false); } }, []);
 const desligar = async () => { if (await confirmar({ titulo: 'Desligar a verificação?', texto: 'O painel volta a abrir só com a senha.', acao: 'Desligar', perigo: true })) void mudar(false); };
 if (!acesso) return null;
 return <div className="testes-chave de-ajuste"><div><b>Verificação em duas etapas</b><small>{!acesso.correio ? 'Pede um código por e-mail para abrir o painel. Falta ligar o envio de e-mails.' : acesso.ligada ? 'O painel pede um código por e-mail uma vez por dia em cada aparelho.' : 'Com ela, só a senha não abre o painel.'}</small></div>
  {acesso.correio && !pedindo && <button type="button" className="button" aria-pressed={acesso.ligada} disabled={ocupado} onClick={() => acesso.ligada ? void desligar() : acesso.confirmada ? void mudar(true) : setPedindo(true)}>{acesso.ligada ? 'Desligar' : 'Ligar'}</button>}
  {pedindo && <Codigo email={acesso.email} aoConfirmar={() => void mudar(true)}/>}</div>;
}
