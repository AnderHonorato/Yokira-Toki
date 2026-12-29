'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Sparkles, X, ChevronRight, Users } from 'lucide-react';
import { origemNotificacao, type Notificacao } from '@/lib/notificacoes';
import { avisarNoAparelho } from '@/lib/permissoes-aparelho';
import { obterConquista } from '@/lib/conquistas';
import { abrirPlanos } from '@/lib/planos';
import type { Marco } from '@/lib/categorias';
import Celebracao from './celebracao';
import Marcos, { EVENTO_PONTOS } from './marcos';
import { EmblemaConquista } from './emblema-conquista';
import { EmblemaNivel } from './emblema-nivel';
import './notificacoes.css';

type Props = {
 usuario: { id?: string; xp?: number; nivel?: number; suspenso?: boolean } | null;
 navegar: (pagina: string, params?: Record<string, string>) => void;
 notificar?: (mensagem: string) => void;
};
async function registrar(ids: string[], ler: boolean, celebrar = false) {
 const resposta = await fetch('/api/yokira', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'notificacoes-ver', ids, ler, celebrar }) });
 const dados = await resposta.json() as { eventos?: Notificacao[]; erro?: string };
 if (!resposta.ok) throw new Error(dados.erro || 'Não foi possível atualizar as notificações.');
 return dados.eventos || [];
}

type Cena = { evento: Notificacao; ids: string[]; antes?: number };
const numero = (n: Notificacao) => Number(n.titulo.match(/\d+/)?.[0] || 0);
const estagio = (n: Notificacao) => obterConquista(n.badgeId || '')?.estagio || 0;
export default function Notificacoes(props: Props) {
 return props.usuario ? <NotificacoesPrivadas key={props.usuario.id || 'sessao'} {...props}/> : null;
}
function NotificacoesPrivadas({ usuario, navegar }: Props) {
 const [lista, setLista] = useState<Notificacao[]>([]);
 const [aberto, setAberto] = useState(false);
 const [erro, setErro] = useState('');
 const [cena, setCena] = useState<Cena | null>(null), [vistas, setVistas] = useState<ReadonlySet<string>>(new Set());
 const [pronto, setPronto] = useState(''), [marcos, setMarcos] = useState<Marco[]>([]);
 const raiz = useRef<HTMLDivElement>(null), sino = useRef<HTMLButtonElement>(null), painel = useRef<HTMLElement>(null);
 const dialogo = useRef<HTMLDialogElement>(null), versao = useRef(0);
 const conhecidas = useRef<Set<string> | null>(null);
 const chave = usuario ? usuario.id || 'sessao' : '';
 const identidade = useRef(chave);
 useEffect(() => { identidade.current = chave; return () => { identidade.current = ''; }; }, [chave]);
 const recarregar = useCallback(async (leve = false) => {
  if (!chave) return;
  const requisicao = ++versao.current;
  try {
   const resposta = await fetch(`/api/yokira?acao=notificacoes${leve ? '&leve=1' : ''}`, { cache: 'no-store' });
   const dados = await resposta.json() as { notificacoes?: Notificacao[]; marcos?: Marco[]; erro?: string };
   if (!resposta.ok) throw new Error(dados.erro || 'Não foi possível carregar as notificações.');
   if (identidade.current !== chave || requisicao !== versao.current) return;
   const novas = (dados.notificacoes || []).filter(n => n.lidaEm === null), primeira = conhecidas.current === null, inedita = novas.find(n => !conhecidas.current?.has(n.id));
   conhecidas.current = new Set((dados.notificacoes || []).map(n => n.id));
   if (!primeira && inedita) void avisarNoAparelho(inedita.titulo, 'Toque para ver no Yōkira.');
   setLista(dados.notificacoes || []); setMarcos(dados.marcos || []); setErro(''); setPronto(chave);
  } catch (e) { if (identidade.current === chave) setErro(e instanceof Error ? e.message : 'Sem conexão. Tente novamente.'); }
 }, [chave]);
 useEffect(() => {
  queueMicrotask(() => { setLista([]); setCena(null); setAberto(false); setPronto(''); });
 }, [chave]);
 useEffect(() => {
  queueMicrotask(() => { void recarregar(); });
  const atualizar = () => { if (document.visibilityState === 'visible') void recarregar(); };
  window.addEventListener('focus', atualizar); document.addEventListener('visibilitychange', atualizar);
  let rodada = 0;
  const intervalo = window.setInterval(() => { if (document.visibilityState === 'visible') void recarregar(++rodada % 5 !== 0); }, 45000);
  // Em outra aba, só confere de vez em quando, e apenas para quem quer ser avisado pelo aparelho.
  const longe = window.setInterval(() => { if (document.visibilityState === 'hidden' && typeof Notification !== 'undefined' && Notification.permission === 'granted') void recarregar(); }, 240000);
  window.addEventListener(EVENTO_PONTOS, atualizar);
  return () => { clearInterval(intervalo); clearInterval(longe); window.removeEventListener(EVENTO_PONTOS, atualizar); window.removeEventListener('focus', atualizar); document.removeEventListener('visibilitychange', atualizar); };
 }, [recarregar, usuario?.xp, usuario?.nivel]);
 const pendentes = lista.filter(item => (item.tipo === 'nivel' || item.tipo === 'conquista') && item.celebradaEm === null && !vistas.has(item.id));
 const baus = pendentes.filter(item => item.tipo === 'conquista').length + (pendentes.some(item => item.tipo === 'nivel') ? 1 : 0);
 useEffect(() => {
  // Vídeo em tela cheia tem prioridade; o baú espera a pessoa sair dele.
  if (!chave || pronto !== chave || cena || !pendentes.length || document.visibilityState !== 'visible' || document.fullscreenElement) return;
  // Vários níveis de uma vez cabem em um baú só: sai o emblema antigo e entra o do nível mais alto.
  const niveis = pendentes.filter(item => item.tipo === 'nivel').sort((a, b) => numero(b) - numero(a));
  const proxima: Cena = niveis.length ? { evento: niveis[0], ids: niveis.map(n => n.id), antes: numero(niveis[niveis.length - 1]) - 1 } : { evento: [...pendentes].sort((a, b) => estagio(a) - estagio(b))[0], ids: [] };
  if (!proxima.ids.length) proxima.ids = [proxima.evento.id];
  queueMicrotask(() => setCena(atual => atual || proxima));
 }, [pendentes, cena, pronto, chave]);
 useEffect(() => {
  if (!cena) { dialogo.current?.close(); return; }
  if (!dialogo.current?.open) dialogo.current?.showModal();
 }, [cena]);
 /** Recarregar antes daqui mostra o baú de novo: só fechar pelo próprio modal registra a celebração. */
 function guardar(ids: string[]) {
  setVistas(v => new Set([...v, ...ids]));
  setCena(null);
  const marcar = async () => { for (let i = 0; i < ids.length; i += 200) await registrar(ids.slice(i, i + 200), true, true); };
  setLista(anteriores => anteriores.map(item => ids.includes(item.id) ? { ...item, celebradaEm: Date.now(), lidaEm: item.lidaEm || Date.now() } : item));
  void marcar().catch(() => setTimeout(() => void marcar().catch(() => {}), 4000));
 }
 useEffect(() => {
  if (!aberto) return;
  painel.current?.focus();
  const fora = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberto(false); };
  const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); sino.current?.focus(); } };
  document.addEventListener('pointerdown', fora); document.addEventListener('keydown', escape);
  return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', escape); };
 }, [aberto]);
 async function ler(itens: Notificacao[]) {
  if (!itens.length) return;
  try {
   const lidas = await registrar(itens.map(item => item.id), true);
   setLista(anteriores => anteriores.map(item => lidas.some(alvo => alvo.id === item.id) ? { ...item, lidaEm: item.lidaEm || Date.now() } : item));
  } catch (e) { setErro(e instanceof Error ? e.message : 'Tente novamente.'); }
 }
 function origem(item: Notificacao) {
  const destino = origemNotificacao(item.destino);
  void ler([item]); setAberto(false);
  navegar(destino.pagina, destino.params);
  if (destino.params.plano) abrirPlanos();
 }
 const naoLidas = lista.filter(item => item.lidaEm === null).length;
 if (!usuario) return null;
 return <div className="notificacoes" ref={raiz}>
  <button ref={sino} className="notificacoes-sino" aria-label={`Notificações${naoLidas ? `: ${naoLidas} não lidas` : ''}`} title="Notificações" aria-expanded={aberto} aria-controls="notificacoes-historico" onClick={() => { setAberto(!aberto); if (!aberto) void recarregar(); }}><Bell size={19}/>{naoLidas > 0 && <span>{naoLidas > 99 ? '99+' : naoLidas}</span>}</button>
  {aberto && <section id="notificacoes-historico" className="notificacoes-painel" ref={painel} tabIndex={-1} aria-label="Histórico de notificações">
   <header><div><h2>Notificações</h2></div><button aria-label="Fechar notificações" onClick={() => { setAberto(false); sino.current?.focus(); }}><X size={18}/></button></header>
   {naoLidas > 0 && <button className="notificacoes-marcar" onClick={() => void ler(lista.filter(item => item.lidaEm === null).slice(0, 200))}><CheckCheck size={15}/> Marcar como lidas</button>}
   {erro && <p className="notificacoes-erro" role="alert">{erro} <button onClick={() => void recarregar()}>Tentar novamente</button></p>}
   {!lista.length && !erro && <div className="notificacoes-vazio"><Sparkles size={25}/><p>Nenhuma notificação ainda.</p></div>}
   <ol>{lista.map(item => <li key={item.id}><button className={item.lidaEm === null ? 'nao-lida' : ''} onClick={() => origem(item)}><span className={`notificacoes-insignia ${item.tipo}`}>{item.tipo === 'amizade' ? <Users size={20}/> : item.tipo === 'nivel' ? <EmblemaNivel nivel={Number(/^Nível (\d+) alcançado$/.exec(item.titulo)?.[1]) || 1} tamanho={37} animado={false}/> : <EmblemaConquista badgeId={item.badgeId || 'boas-vindas'} tamanho={32} rotulo={false}/>}</span><span className="notificacoes-conteudo"><strong>{item.titulo}</strong><span>{item.descricao}</span><small>{new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(item.criadoEm)}</small></span><ChevronRight size={16}/></button></li>)}</ol>
   <footer>Seu histórico é privado e acompanha sua conta.</footer>
  </section>}
  <Marcos novos={marcos} pausado={!!cena} aoVer={chaves => void fetch('/api/yokira', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'marcos-ver', chaves }) }).catch(() => {})}/>
  <dialog ref={dialogo} className="notificacoes-celebracao" aria-labelledby="notificacoes-celebracao-titulo" onKeyDown={e => { if (e.key === 'Escape') e.preventDefault(); }} onCancel={e => e.preventDefault()}
   onClose={() => { if (cena && !dialogo.current?.open) dialogo.current?.showModal(); }}>
   {cena && <Celebracao key={cena.evento.id} usar evento={cena.evento} antes={cena.antes} restantes={baus - 1} fechar={() => guardar(cena.ids)} pular={() => guardar(pendentes.map(p => p.id))}/>}
  </dialog>
 </div>;
}
