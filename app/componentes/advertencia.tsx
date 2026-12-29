'use client';
import { useEffect, useRef, useState } from 'react';
import { requisicaoSocial } from '@/lib/social-cliente';
import { mensagemErro } from '@/lib/favoritos';
import './advertencia.css';
import { local } from '@/lib/local';

type Recado = { recado: { id: string; motivo: string; criadoEm: number } | null; pausa: { ate: number; motivo: string } | null };
const VISTA = 'yokira-pausa-vista';
const lembrar = (valor: string) => { try { sessionStorage.setItem(VISTA, valor); } catch { /* Sem armazenamento, o recado só aparece de novo. */ } };
const jaVista = (valor: string) => { try { return sessionStorage.getItem(VISTA) === valor; } catch { return false; } };
const ate = (em: number) => new Date(em).toLocaleString(local(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

/** Recado da equipe para a própria pessoa: uma advertência para confirmar ou a pausa da conta. */
export default function Advertencia({ usuarioId }: { usuarioId?: string }) {
 const [dados, setDados] = useState<Recado | null>(null), [enviando, setEnviando] = useState(false), [erro, setErro] = useState(''), janela = useRef<HTMLDialogElement>(null);
 useEffect(() => {
  if (!usuarioId) return;
  const c = new AbortController();
  void requisicaoSocial<Recado>({ acao: 'recado-pessoal' }, undefined, c.signal)
   .then(r => { if (!r.pausa || !jaVista(`${usuarioId}:${r.pausa.ate}`)) setDados(r); }).catch(() => { /* Tenta de novo na próxima visita. */ });
  return () => { c.abort(); setDados(null); };
 }, [usuarioId]);
 const { recado = null, pausa = null } = dados || {}, aberta = !!(recado || pausa);
 useEffect(() => { if (aberta && !janela.current?.open) janela.current?.showModal(); }, [aberta]);
 if (!aberta) return null;
 async function entendi() {
  if (pausa) { lembrar(`${usuarioId}:${pausa.ate}`); setDados(null); return; }
  if (!recado || enviando) return;
  setEnviando(true); setErro('');
  try { setDados(await requisicaoSocial<Recado>(null, { acao: 'recado-pessoal-lido', id: recado.id })); }
  catch (e) { setErro(mensagemErro(e)); } finally { setEnviando(false); }
 }
 return <dialog ref={janela} className="recado-pessoal" data-pausa={!!pausa} aria-labelledby="recado-pessoal-titulo" onCancel={e => { e.preventDefault(); if (pausa) void entendi(); }}>
  <div key={recado?.id || 'pausa'}>
   <img src="/emblemas/nivel-1-p.webp" alt="" width={92} height={92}/>
   <h2 id="recado-pessoal-titulo">{pausa ? 'Sua conta está em pausa' : 'Um recado da equipe'}</h2>
   {(pausa || recado)?.motivo && <blockquote>{(pausa || recado)!.motivo}</blockquote>}
   <p>{pausa ? pausa.ate ? <>Você volta a participar em <b>{ate(pausa.ate)}</b>. Até lá, dá para assistir normalmente.</> : 'Por enquanto não há data para voltar. Você ainda pode assistir normalmente.' : 'Aconteceu, e tudo bem. Só pedimos cuidado para o Yōkira continuar bom para todo mundo.'}</p>
   {erro && <p role="alert">{erro}</p>}
   <button type="button" className="button button-primary" autoFocus disabled={enviando} onClick={() => void entendi()}>{enviando ? 'Só um instante…' : pausa ? 'Entendi' : 'Li e entendi'}</button>
  </div>
 </dialog>;
}
