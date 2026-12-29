'use client';
import { useEffect, useRef, useState } from 'react';
import { Ban, Check, Clock3, MessageCircle, MoreHorizontal, RotateCcw, UserMinus, UserPlus, X, Flag } from 'lucide-react';
import { pedirDenuncia } from '@/lib/denuncia';
import type { OperacaoAmizade, PessoaSocial } from '@/lib/social';
import { conversarCom } from '@/lib/pulso';
import { enviarAmizade } from '@/lib/social-cliente';
import './acoes-amizade.css';

const PRAZO = 6000;
type Etapa = 'normal' | 'desfazendo' | 'confirmar-bloqueio' | 'bloqueada';

/**
 * Desfazer amizade espera alguns segundos antes de valer, então voltar atrás não exige novo pedido.
 * Bloquear vale na hora, por segurança, e também oferece volta.
 */
export default function AcoesAmizade({ pessoa, atualizar }: { pessoa: PessoaSocial; atualizar: () => void | Promise<void> }) {
 const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState(''), [etapa, setEtapa] = useState<Etapa>('normal'), [menu, setMenu] = useState(false);
 const trava = useRef(false), raiz = useRef<HTMLDivElement>(null), espera = useRef<ReturnType<typeof setTimeout> | null>(null);
 const atualizarRef = useRef(atualizar);
 useEffect(() => { atualizarRef.current = atualizar; }, [atualizar]);

 async function executar(op: OperacaoAmizade, depois?: Etapa) {
  if (trava.current) return;
  trava.current = true; setOcupado(true); setErro(''); setMenu(false);
  try {
   await enviarAmizade(op, pessoa.id);
   if (depois) setEtapa(depois);
   else { await atualizarRef.current(); setEtapa('normal'); }
  } catch (e) { setErro(e instanceof Error ? e.message : 'Tente novamente.'); setEtapa('normal'); }
  finally { trava.current = false; setOcupado(false); }
 }
 const executarRef = useRef(executar);
 useEffect(() => { executarRef.current = executar; });

 useEffect(() => {
  if (etapa !== 'desfazendo') return;
  const enviarJa = () => { if (!espera.current) return; clearTimeout(espera.current); espera.current = null; void enviarAmizade('remover', pessoa.id).catch(() => {}); };
  espera.current = setTimeout(() => { espera.current = null; void executarRef.current('remover'); }, PRAZO);
  window.addEventListener('pagehide', enviarJa);
  // Sair da tela sem desfazer confirma a decisão.
  return () => { window.removeEventListener('pagehide', enviarJa); enviarJa(); };
 }, [etapa, pessoa.id]);
 useEffect(() => {
  if (etapa !== 'bloqueada') return;
  const t = setTimeout(() => void atualizarRef.current(), PRAZO);
  return () => clearTimeout(t);
 }, [etapa]);
 useEffect(() => {
  if (!menu) return;
  const fora = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) setMenu(false); };
  document.addEventListener('pointerdown', fora);
  return () => document.removeEventListener('pointerdown', fora);
 }, [menu]);

 if (pessoa.relacao === 'proprio') return null;
 const desfazer = () => {
  if (etapa === 'desfazendo') { if (espera.current) clearTimeout(espera.current); espera.current = null; setEtapa('normal'); }
  else void executar('desbloquear');
 };
 const alerta = erro && <p role="alert" className="social-erro">{erro}</p>;
 if (etapa === 'desfazendo' || etapa === 'bloqueada') return <div className="social-acoes amizade-volta" data-etapa={etapa} role="status">
  <span>{etapa === 'desfazendo' ? 'Amizade desfeita' : 'Pessoa bloqueada'}</span>
  <button type="button" disabled={ocupado} onClick={desfazer}><RotateCcw size={15}/>Desfazer</button><i aria-hidden="true"/>{alerta}
 </div>;
 if (etapa === 'confirmar-bloqueio') return <div className="social-acoes amizade-confirmar" role="group" aria-label={`Bloquear ${pessoa.nome}`}>
  <p>Bloquear <b>{pessoa.nome}</b>? Vocês deixam de se ver e de conversar, e a amizade acaba. A pessoa não é avisada.</p>
  <button type="button" autoFocus onClick={() => setEtapa('normal')}>Voltar</button>
  <button type="button" className="amizade-perigo" disabled={ocupado} onClick={() => void executar('bloquear', 'bloqueada')}><Ban size={15}/>Bloquear</button>
 </div>;
 const r = pessoa.relacao;
 return <div ref={raiz} className="social-acoes amizade-acoes" onKeyDown={e => { if (e.key === 'Escape' && menu) { e.stopPropagation(); setMenu(false); } }}>
  {r === 'nenhuma' && <button type="button" className="amizade-principal" disabled={ocupado} onClick={() => void executar('solicitar')}><UserPlus size={15}/>Adicionar</button>}
  {r === 'recebida' && <><button type="button" className="amizade-principal" disabled={ocupado} onClick={() => void executar('aceitar')}><Check size={15}/>Aceitar</button><button type="button" className="amizade-icone" disabled={ocupado} aria-label={`Recusar ${pessoa.nome}`} title="Recusar" onClick={() => void executar('recusar')}><X size={16}/></button></>}
  {r === 'enviada' && <button type="button" disabled={ocupado} title="Cancelar solicitação" onClick={() => void executar('cancelar')}><Clock3 size={15}/>Cancelar pedido</button>}
  {r === 'bloqueado' && <button type="button" disabled={ocupado} onClick={() => void executar('desbloquear')}><RotateCcw size={15}/>Desbloquear</button>}
  {r === 'amigo' && <>{pessoa.handle && <button type="button" className="amizade-principal" onClick={() => conversarCom(pessoa.handle)}><MessageCircle size={15}/>Mensagem</button>}<span className="amizade-selo"><Check size={14}/>Amigos</span></>}
  {r !== 'bloqueado' && <span className="amizade-mais">
   <button type="button" className="amizade-icone" aria-label={`Mais opções para ${pessoa.nome}`} aria-expanded={menu} disabled={ocupado} onClick={() => setMenu(v => !v)}><MoreHorizontal size={18}/></button>
   {menu && <span className="amizade-menu">
    {r === 'amigo' && <button type="button" onClick={() => { setMenu(false); setErro(''); setEtapa('desfazendo'); }}><UserMinus size={15}/>Desfazer amizade</button>}
    <button type="button" onClick={() => { setMenu(false); pedirDenuncia({ tipo: 'perfil', id: pessoa.id, nome: pessoa.nome }); }}><Flag size={15}/>Denunciar</button>
    <button type="button" className="amizade-perigo" onClick={() => { setMenu(false); setErro(''); setEtapa('confirmar-bloqueio'); }}><Ban size={15}/>Bloquear</button>
   </span>}
  </span>}
  {alerta}
 </div>;
}
