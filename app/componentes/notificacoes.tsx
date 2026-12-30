'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AtSign, Bell, BellRing, CheckCheck, CircleCheck, Clapperboard, Gem, Gift, Heart, ListVideo, Megaphone, MessageSquareText, Reply, Sparkles, Trash2, Trophy, TriangleAlert, Tv, X, ChevronRight, Users } from 'lucide-react';
import { ligarAparelho } from '@/lib/aparelho';
import { confirmar } from '@/lib/confirmar';
import { usePulso } from '@/lib/pulso';
import { requisicaoSocial } from '@/lib/social-cliente';
import './mensagem-social.css';
import './texto-forum.css';
import { origemNotificacao, resumirNotificacoes, type GrupoAviso, type Notificacao } from '@/lib/notificacoes';
import { haQuanto } from '@/lib/comunidade';
import { avisarNoAparelho, pedirAvisos, usePermissoes } from '@/lib/permissoes-aparelho';
import { obterConquista } from '@/lib/conquistas';
import { abrirPlanos } from '@/lib/planos';
import type { Marco } from '@/lib/categorias';
import Celebracao from './celebracao';
import BausJuntos from './baus-juntos';
import Marcos, { EVENTO_PONTOS } from './marcos';
import { EmblemaConquista } from './emblema-conquista';
import { EmblemaNivel, NivelTexto, perfilNivel } from './emblema-nivel';
import { premiosDe } from './premios-bau';
import SubiuNivel from './subiu-nivel';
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

/** O ícone diz de onde veio o aviso. */
const ICONES: Record<string, [typeof Bell, string]> = { pagou: [Gem, '#4fd694'], falha: [TriangleAlert, '#e2566f'], 'plano-lembrete': [Gem, '#ffb45c'], episodio: [Clapperboard, '#5b9bff'], recado: [MessageSquareText, '#ff8fb8'], reacao: [Heart, '#ff6f91'], sala: [Tv, '#55d3c5'], playlist: [ListVideo, '#a98bff'], chat: [AtSign, '#5b9bff'], resposta: [Reply, '#7cc8ff'], comentario: [Reply, '#7cc8ff'], 'video-ok': [CircleCheck, '#4fd694'], desafio: [Trophy, '#ffc861'], apoio: [Gem, '#c08bff'], 'plano-fim': [Gem, '#ffb45c'], 'plano-acabou': [Gem, '#ff8a9b'], comunicado: [Megaphone, '#ffc861'], carta: [Gift, '#ff8fb8'] };
function IconeAviso({ origem = '' }: { origem?: string }) { const [Icone, cor] = ICONES[origem] || [Bell, 'var(--accent)']; return <span style={{ color: cor, display: 'grid' }}><Icone size={20}/></span>; }
type Cena = { evento: Notificacao; ids: string[]; antes?: number; todos?: Notificacao[] };
const numero = (n: Notificacao) => Number(n.titulo.match(/\d+/)?.[0] || 0);
const estagio = (n: Notificacao) => obterConquista(n.badgeId || '')?.estagio || 0;
/** O servidor conta todas as subidas de nível como um aviso só; a tela desconta do mesmo jeito. */
const peso = (l: Notificacao[]) => { const novas = l.filter(i => i.lidaEm === null), niveis = novas.filter(i => i.tipo === 'nivel').length; return novas.length - niveis + (niveis ? 1 : 0); };
export default function Notificacoes(props: Props) {
 return props.usuario ? <NotificacoesPrivadas key={props.usuario.id || 'sessao'} {...props}/> : null;
}
function NotificacoesPrivadas({ usuario, navegar }: Props) {
 const [lista, setLista] = useState<Notificacao[]>([]), [total, setTotal] = useState(0), [mais, setMais] = useState(false), [buscando, setBuscando] = useState(false);
 const sinal = String(usePulso()?.sino || ''), ultimoSinal = useRef('');
 const [aberto, setAberto] = useState(false);
 const [erro, setErro] = useState(''), [chamou, setChamou] = useState(false);
 const [cena, setCena] = useState<Cena | null>(null), [vistas, setVistas] = useState<ReadonlySet<string>>(new Set());
 const [pronto, setPronto] = useState(''), [marcos, setMarcos] = useState<Marco[]>([]);
 const raiz = useRef<HTMLDivElement>(null), sino = useRef<HTMLButtonElement>(null), painel = useRef<HTMLElement>(null);
 const dialogo = useRef<HTMLDialogElement>(null), versao = useRef(0);
 const conhecidas = useRef<Set<string> | null>(null), sumidas = useRef(new Set<string>());
 const [subiu, setSubiu] = useState<number | null>(null), [cheia, setCheia] = useState(false);
 const chave = usuario ? usuario.id || 'sessao' : '';
 const identidade = useRef(chave);
 useEffect(() => { identidade.current = chave; return () => { identidade.current = ''; }; }, [chave]);
 const recarregar = useCallback(async (leve = false) => {
  if (!chave) return;
  const requisicao = ++versao.current;
  try {
   const resposta = await fetch(`/api/yokira?acao=notificacoes${leve ? '&leve=1' : ''}`, { cache: 'no-store' });
   const dados = await resposta.json() as { notificacoes?: Notificacao[]; mais?: boolean; naoLidas?: number; marcos?: Marco[]; erro?: string };
   if (!resposta.ok) throw new Error(dados.erro || 'Não foi possível carregar as notificações.');
   if (identidade.current !== chave || requisicao !== versao.current) return;
   const novas = (dados.notificacoes || []).filter(n => n.lidaEm === null), primeira = conhecidas.current === null, inedita = novas.find(n => !conhecidas.current?.has(n.id));
   // O que a pessoa acabou de apagar não volta, mesmo que a resposta tenha saído do servidor um instante antes.
   dados.notificacoes = dados.notificacoes?.filter(n => !sumidas.current.has(n.id));
   conhecidas.current = new Set((dados.notificacoes || []).map(n => n.id));
   if (!primeira && inedita) void avisarNoAparelho(inedita.titulo, 'Toque para ver no Yōkira.');
   setLista(dados.notificacoes || []); setMais(!!dados.mais); setTotal(dados.naoLidas || 0); setMarcos(dados.marcos || []); setErro(''); setPronto(chave);
  } catch (e) { if (identidade.current === chave) setErro(e instanceof Error ? e.message : 'Sem conexão. Tente novamente.'); }
 }, [chave]);
 useEffect(() => {
  queueMicrotask(() => { setLista([]); setCena(null); setAberto(false); setPronto(''); });
 }, [chave]);
 useEffect(() => {
  queueMicrotask(() => { void recarregar(); });
  const atualizar = () => { if (document.visibilityState === 'visible') void recarregar(); };
  // A conta de conquistas é a parte pesada: a cada 5 minutos. O resto chega pelo sinal do pulso.
  const intervalo = window.setInterval(atualizar, 300_000);
  window.addEventListener(EVENTO_PONTOS, atualizar);
  return () => { clearInterval(intervalo); window.removeEventListener(EVENTO_PONTOS, atualizar); };
 }, [recarregar, usuario?.xp, usuario?.nivel]);
 useEffect(() => { if (!sinal || sinal === ultimoSinal.current) return; const primeiro = !ultimoSinal.current; ultimoSinal.current = sinal; if (!primeiro) queueMicrotask(() => void recarregar(true)); }, [sinal, recarregar]);
 const navegarRef = useRef(navegar); useEffect(() => { navegarRef.current = navegar; });
 const permissaoAvisos = usePermissoes()?.avisos, avisosLigados = permissaoAvisos === 'permitido';
 useEffect(() => { if (avisosLigados && usuario?.id) void ligarAparelho(usuario.id); }, [avisosLigados, usuario?.id]);
 useEffect(() => {
  const ouvir = (e: MessageEvent) => { if (e.data?.tipo !== 'abrir') return; const d = origemNotificacao(String(e.data.destino)); navegarRef.current(d.pagina, d.params); };
  navigator.serviceWorker?.addEventListener('message', ouvir); return () => navigator.serviceWorker?.removeEventListener('message', ouvir);
 }, []);
 const porAbrir = lista.filter(item => (item.tipo === 'nivel' || item.tipo === 'conquista') && item.celebradaEm === null && !vistas.has(item.id));
 // O baú é para emblema novo. Subiu de nível dentro da mesma faixa, sem prêmio? Um aviso curto basta.
 const subidas = porAbrir.filter(n => n.tipo === 'nivel'), topo = Math.max(0, ...subidas.map(numero)), base = subidas.length ? Math.max(1, Math.min(...subidas.map(numero)) - 1) : 0;
 const repetido = topo > 1 && perfilNivel(base).tier === perfilNivel(topo).tier && !premiosDe({ nivel: topo, antes: base }).length;
 const pendentes = repetido ? porAbrir.filter(n => n.tipo !== 'nivel') : porAbrir;
 const baus = pendentes.filter(item => item.tipo === 'conquista').length + (pendentes.some(item => item.tipo === 'nivel') ? 1 : 0);
 useEffect(() => {
  // O baú só abre quando a pessoa toca no botão. Havendo mais de um, abrem todos juntos.
  if (!chamou || !chave || pronto !== chave || cena || !pendentes.length || document.visibilityState !== 'visible' || document.fullscreenElement) return;
  if (baus > 1) { const todos = pendentes; queueMicrotask(() => setCena(atual => atual || { evento: todos[0], ids: todos.map(p => p.id), todos })); return; }
  // Vários níveis de uma vez cabem em um baú só: sai o emblema antigo e entra o do nível mais alto.
  const niveis = pendentes.filter(item => item.tipo === 'nivel').sort((a, b) => numero(b) - numero(a));
  const proxima: Cena = niveis.length ? { evento: niveis[0], ids: niveis.map(n => n.id), antes: numero(niveis[niveis.length - 1]) - 1 } : { evento: [...pendentes].sort((a, b) => estagio(a) - estagio(b))[0], ids: [] };
  if (!proxima.ids.length) proxima.ids = [proxima.evento.id];
  queueMicrotask(() => setCena(atual => atual || proxima));
 }, [pendentes, baus, cena, pronto, chave, chamou]);
 useEffect(() => { const f = () => setCheia(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
 /** Recarregar antes daqui mostra o baú de novo: só fechar pelo próprio modal registra a celebração. */
 function guardar(ids: string[]) { setCena(null); marcarVistas(ids); }
 function marcarVistas(ids: string[]) {
  setVistas(v => new Set([...v, ...ids]));
  setTotal(t => Math.max(0, t - peso(lista.filter(n => ids.includes(n.id)))));
  const marcar = async () => { for (let i = 0; i < ids.length; i += 200) await registrar(ids.slice(i, i + 200), true, true); };
  setLista(anteriores => anteriores.map(item => ids.includes(item.id) ? { ...item, celebradaEm: Date.now(), lidaEm: item.lidaEm || Date.now() } : item));
  void marcar().catch(() => setTimeout(() => void marcar().catch(() => {}), 4000));
 }
 const marcarRef = useRef(marcarVistas); useEffect(() => { marcarRef.current = marcarVistas; });
 const idsSubida = repetido ? subidas.map(n => n.id).join() : '';
 useEffect(() => {
  if (!idsSubida || cena || cheia || pronto !== chave || document.visibilityState !== 'visible') return;
  queueMicrotask(() => { setSubiu(topo); marcarRef.current(idsSubida.split(',')); });
 }, [idsSubida, topo, cena, cheia, pronto, chave]);
 useEffect(() => { if (chamou && !cena && !pendentes.length) queueMicrotask(() => setChamou(false)); }, [chamou, cena, pendentes]);
 useEffect(() => {
  if (!cena) { dialogo.current?.close(); return; }
  if (!dialogo.current?.open) dialogo.current?.showModal();
 }, [cena]);
 useEffect(() => {
  if (!aberto) return;
  painel.current?.focus();
  const fora = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberto(false); };
  const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); sino.current?.focus(); } };
  document.addEventListener('pointerdown', fora); document.addEventListener('keydown', escape);
  return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', escape); };
 }, [aberto]);
 /** A tela responde na hora; o servidor confirma por trás. Se ele recusar, a lista volta ao que era. */
 async function ler(itens: Notificacao[]) {
  if (!itens.length) return;
  const ids = new Set(itens.map(i => i.id));
  setTotal(t => Math.max(0, t - peso(itens)));
  setLista(l => l.map(item => ids.has(item.id) ? { ...item, lidaEm: item.lidaEm || Date.now() } : item));
  try { await registrar([...ids], true); } catch (e) { setErro(e instanceof Error ? e.message : 'Tente novamente.'); void recarregar(true); }
 }
 async function buscarMais() { setBuscando(true); try { const r = await fetch(`/api/yokira?acao=notificacoes&antes=${Math.min(...historico.map(n => n.criadoEm))}`, { cache: 'no-store' }), d = await r.json() as { notificacoes?: Notificacao[]; mais?: boolean; erro?: string }; if (!r.ok) throw new Error(d.erro); setLista(l => { const tem = new Set(l.map(n => n.id)); return [...l, ...(d.notificacoes || []).filter(n => !tem.has(n.id))]; }); setMais(!!d.mais); } catch (e) { setErro(e instanceof Error && e.message ? e.message : 'Não foi possível buscar agora.'); } finally { setBuscando(false); } }
 async function apagar(itens: Notificacao[]) {
  const niveis = itens[0]?.tipo === 'nivel', ids = itens.map(i => i.id), restam = lista.length - ids.length;
  if (!ids.length) return;
  ids.forEach(id => sumidas.current.add(id)); versao.current++;
  setTotal(t => Math.max(0, t - peso(itens))); setLista(l => l.filter(n => !sumidas.current.has(n.id))); setErro('');
  try { for (let i = 0; i < ids.length; i += 200) await requisicaoSocial(null, { acao: 'notificacoes-apagar', ...(niveis ? { niveis: true } : { ids: ids.slice(i, i + 200) }) }); if (mais && (niveis || restam < 8)) void recarregar(true); }
  catch (e) { ids.forEach(id => sumidas.current.delete(id)); setErro(e instanceof Error ? e.message : 'Tente novamente.'); void recarregar(true); }
 }
 async function apagarTudo() {
  if (!await confirmar({ titulo: 'Apagar todas as notificações?', texto: 'Emblemas, níveis e baús fechados continuam com você.', acao: 'Apagar tudo', perigo: true })) return;
  const antes = lista, contagem = total; versao.current++; setLista(porAbrir); setTotal(peso(porAbrir)); setMais(false);
  try { await requisicaoSocial(null, { acao: 'notificacoes-apagar', todas: true }); void recarregar(true); } catch (e) { setLista(antes); setTotal(contagem); setErro(e instanceof Error ? e.message : 'Tente novamente.'); }
 }
 /** Abriu, resolveu: a linha sai da lista junto com as parecidas. */
 function origem(grupo: GrupoAviso) {
  const destino = origemNotificacao(grupo.destino);
  setAberto(false); navegar(destino.pagina, destino.params);
  if (destino.params.plano) abrirPlanos();
  void apagar(grupo.itens);
 }
 const historico = lista.filter(n => n.celebradaEm !== null || (n.tipo !== 'nivel' && n.tipo !== 'conquista')), grupos = aberto ? resumirNotificacoes(historico) : [];
 const naoLidas = total;
 if (!usuario) return null;
 return <div className="notificacoes" ref={raiz}>
  <button ref={sino} className="notificacoes-sino" aria-label={`Notificações${naoLidas ? `: ${naoLidas} não lidas` : ''}`} title="Notificações" aria-expanded={aberto} aria-controls="notificacoes-historico" onClick={() => { setAberto(!aberto); if (!aberto) void recarregar(true); }}><Bell size={19}/>{naoLidas > 0 && <span>{naoLidas > 99 ? '99+' : naoLidas}</span>}</button>
  {aberto && <section id="notificacoes-historico" className="notificacoes-painel" ref={painel} tabIndex={-1} aria-label="Histórico de notificações">
   <header><div><h2>Notificações</h2></div><button aria-label="Fechar notificações" onClick={() => { setAberto(false); sino.current?.focus(); }}><X size={18}/></button></header>
   {lista.length > 0 && <div className="sino-acoes">{lista.some(n => n.lidaEm === null) && <button type="button" onClick={() => void ler(lista.filter(item => item.lidaEm === null).slice(0, 200))}><CheckCheck size={15}/>Marcar como lidas</button>}{grupos.length > 0 && <button type="button" onClick={() => void apagarTudo()}><Trash2 size={15}/>Apagar tudo</button>}</div>}
   {permissaoAvisos === 'pedir' && <button type="button" className="sino-aparelho" onClick={() => void pedirAvisos()}><BellRing size={18}/>Receber também no aparelho</button>}
   {erro && <p className="notificacoes-erro" role="alert">{erro} <button onClick={() => void recarregar()}>Tentar novamente</button></p>}
   {!grupos.length && !baus && !erro && <div className="notificacoes-vazio"><Sparkles size={25}/><p>Nenhuma notificação ainda.</p></div>}
   {baus > 0 && <button type="button" className="sino-bau" onClick={() => { setAberto(false); setChamou(true); }}><img src="/emblemas/bau-mini.webp" alt="" width={46} height={38}/><span><b>{baus > 1 ? `${baus} baús para abrir` : 'Um baú para abrir'}</b><small>Toque e veja o que ganhou</small></span><ChevronRight size={17}/></button>}
   <ol>{grupos.map(g => { const n = g.ultimo, varios = g.itens.length > 1; return <li key={g.chave}><button className={g.naoLida ? 'nao-lida' : ''} onClick={() => origem(g)}><span className={`notificacoes-insignia ${n.tipo}`}>{n.tipo === 'amizade' ? <Users size={20}/> : n.tipo === 'aviso' ? <IconeAviso origem={n.origem}/> : n.tipo === 'nivel' ? <EmblemaNivel nivel={g.nivel} tamanho={37} animado={false}/> : <EmblemaConquista badgeId={n.badgeId || 'boas-vindas'} tamanho={32} rotulo={false}/>}{varios && n.tipo !== 'nivel' && <em>{g.itens.length}</em>}</span><span className="notificacoes-conteudo"><strong>{g.titulo}</strong><span className="sino-linha"><span>{n.tipo === 'nivel' ? <NivelTexto nivel={g.nivel} rotulo/> : g.descricao}</span><small>{haQuanto(n.criadoEm)}</small></span></span></button><button type="button" className="sino-apagar" aria-label={`Apagar: ${g.titulo}`} title="Apagar" onClick={() => void apagar(g.itens)}><X size={16}/></button></li>; })}</ol>
   {mais && <button type="button" className="carregar-mais" disabled={buscando} onClick={() => void buscarMais()}>{buscando ? 'Buscando…' : 'Ver mais antigas'}</button>}
  </section>}
  <Marcos novos={marcos} pausado={!!cena} aoVer={chaves => void fetch('/api/yokira', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'marcos-ver', chaves }) }).catch(() => {})}/>
  {subiu && <SubiuNivel nivel={subiu} fechar={() => setSubiu(null)}/>}
  {!!pendentes.length && pronto === chave && !cena && !chamou && createPortal(<button type="button" className="bau-solto" onClick={() => setChamou(true)} aria-label={baus > 1 ? `Abrir ${baus} baús` : 'Abrir seu baú'}><i aria-hidden="true"/><img src="/emblemas/bau-mini.webp" alt="" width={76} height={62}/>{baus > 1 && <em>{baus}</em>}</button>, document.body)}
  <dialog ref={dialogo} className="notificacoes-celebracao" aria-labelledby="notificacoes-celebracao-titulo" onKeyDown={e => { if (e.key === 'Escape') e.preventDefault(); }} onCancel={e => e.preventDefault()}
   onClose={() => { if (cena && !dialogo.current?.open) dialogo.current?.showModal(); }}>
   {cena?.todos ? <BausJuntos eventos={cena.todos} guardar={() => guardar(cena.ids)}/> : cena && <Celebracao key={cena.evento.id} usar evento={cena.evento} antes={cena.antes} restantes={baus - 1} fechar={() => guardar(cena.ids)} pular={() => guardar(pendentes.map(p => p.id))}/>}
  </dialog>
 </div>;
}
