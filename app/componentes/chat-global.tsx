'use client';
import { lazy, Suspense, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { chatVisto, usePulso } from '@/lib/pulso';
import Privadas from './privadas';
import type { AnuncioChat, MensagemChat } from '../../lib/chat';
import { Settings2, Timer } from 'lucide-react';
import { DURACOES_CHAT, type PainelChat } from '../../lib/chat';
import { confirmar } from '@/lib/confirmar';
import { Icone } from './icones';
import { useChatGlobal } from './chat-global-dados';
import ChatGlobalEditor from './chat-global-editor';
import ChatGlobalMensagem, { type ComandoChat } from './chat-global-mensagem';
import ChatGlobalAnuncio from './chat-global-anuncio';
import './chat-global.css';
/** Só a equipe baixa a tela de moderação. */
const ChatRegras = lazy(() => import('./chat-regras'));

type Navegar = (pagina: string, params?: Record<string, string>) => void;
type Props = { com?: string; usuario: Record<string, unknown> | null; navegar: Navegar; notificar?: (mensagem: string) => void };
/** No computador é uma coluna alta ao lado do site; no celular (e em ?p=chat) é uma página, como as outras do menu. */
export default function ChatGlobal({ com = '', usuario, navegar, notificar, pagina = false }: Props & { pagina?: boolean }) {
 const [pronto, setPronto] = useState(false);
 useEffect(() => { queueMicrotask(() => setPronto(true)); }, []);
 const [lateral, setLateral] = useState(false), [ajustes, setAjustes] = useState(false), id = useId(), controle = useRef<HTMLButtonElement>(null), aberto = pagina || lateral;
 const usuarioId = usuario?.id ? String(usuario.id) : undefined, ativo = !!usuarioId && !usuario?.suspenso;
 const identidade = `${usuarioId || 'anonimo'}:${ativo ? 'ativo' : 'leitura'}`;
 const [lado, setLado] = useState<string | null>(null), logado = !!usuarioId && ativo, pessoa = pagina ? com : lado || '', [abaPrivada, setAbaPrivada] = useState(false), privada = logado && (abaPrivada || !!pessoa), pulso = usePulso();
 const abrirPessoa = (h: string) => { setAbaPrivada(true); if (pagina) navegar('chat', h ? { com: h } : undefined); else setLado(h); };
 const navegarRef = useRef(navegar); useEffect(() => { navegarRef.current = navegar; });
 useEffect(() => { if (pagina) return; const ouvir = (e: Event) => { const h = String((e as CustomEvent).detail || ''); if (matchMedia('(max-width:980px)').matches) navegarRef.current('chat', { com: h }); else { setLado(h); setAbaPrivada(true); setLateral(true); } }; window.addEventListener('yokira:conversar', ouvir); return () => window.removeEventListener('yokira:conversar', ouvir); }, [pagina]);
 const chat = useChatGlobal(aberto && !privada, identidade), { regras, equipe, hoje } = chat.painel;
 const ultimaEm = chat.mensagens.at(-1)?.criadoEm || 0;
 useEffect(() => { if (aberto && !privada && ultimaEm) chatVisto(ultimaEm); }, [aberto, privada, ultimaEm]);
 const novas = (pulso?.chat || 0) + (logado ? pulso?.privadas || 0 : 0);
 const fechar = () => { setLateral(false); setAjustes(false); requestAnimationFrame(() => controle.current?.focus()); };
 const abrir = () => matchMedia('(max-width:980px)').matches ? navegar('chat') : setLateral(true);
 const navegarDoChat: Navegar = (p, params) => { setLateral(false); navegar(p, params); };
 // Descer a página recolhe o botão; subir ou chegar ao topo traz de volta.
 const [recolhido, setRecolhido] = useState(false);
 useEffect(() => { if (pagina) return; let antes = scrollY; const rolar = () => { const y = scrollY; if (Math.abs(y - antes) < 12) return; setRecolhido(y > antes && y > 120); antes = y; }; addEventListener('scroll', rolar, { passive: true }); return () => removeEventListener('scroll', rolar); }, [pagina]);
 const conteudo = <>
  <header className="chat-topo"><span className="chat-topo-icone" aria-hidden="true"><Icone nome="forum" tamanho={20}/></span>
   <div><h2>{privada ? 'Mensagens' : 'Chat global'}</h2><p>{privada ? 'Só você e seus amigos' : hoje ? <><i aria-hidden="true"/>{hoje === 1 ? '1 pessoa hoje' : `${hoje} pessoas hoje`}</> : 'Converse com todo mundo'}</p></div>
   {equipe && !privada && <button type="button" aria-label="Moderar o chat" aria-pressed={ajustes} onClick={() => setAjustes(v => !v)}><Settings2 size={19}/></button>}
   {!pagina && <button type="button" aria-label="Fechar chat" onClick={fechar}><Icone nome="fechar" tamanho={18}/></button>}</header>
  {logado && !(privada && pessoa) && <div className="chat-abas" role="group" aria-label="Conversas"><button type="button" aria-pressed={!privada} onClick={() => { setAbaPrivada(false); setLado(''); if (pagina && com) navegar('chat'); }}>Global</button><button type="button" aria-pressed={privada} onClick={() => { setAjustes(false); setAbaPrivada(true); }}>Mensagens{!!pulso?.privadas && <em>{pulso.privadas > 99 ? '99+' : pulso.privadas}</em>}</button></div>}
  {privada && usuarioId ? <Privadas com={pessoa} abrir={abrirPessoa} usuarioId={usuarioId} navegar={navegarDoChat}/> : ajustes && equipe ? <Suspense fallback={null}><ChatRegras administrador={usuario?.papel === 'administrador'} notificar={notificar} aoSair={() => { setAjustes(false); chat.atualizar(); }}/></Suspense>
   : <ChatGlobalConteudo key={identidade} mais={chat.mais} antigas={chat.antigas} regras={regras} equipe={!!equipe} notificar={notificar} aberto={aberto} mensagens={chat.mensagens} carregando={chat.carregando} erro={chat.erro} atualizar={chat.atualizar} executar={chat.executar} anuncios={chat.anuncios} digitando={chat.digitando} digitar={chat.digitar} usuarioId={usuarioId} ativo={ativo} navegar={navegarDoChat}/>}
 </>;
 if (pagina) return <section className="chat-pagina chat-corpo" aria-label="Chat global">{conteudo}</section>;
 return <aside aria-label="Chat global" onKeyDown={e => { if (lateral && e.key === 'Escape' && !e.defaultPrevented) { e.stopPropagation(); fechar(); } }}>
  {!lateral && <button type="button" className="chat-abrir" data-recolhido={recolhido} disabled={!pronto} ref={controle} aria-expanded={false} aria-controls={id} aria-label={novas ? `Abrir chat: ${novas} novas` : 'Abrir chat global'} onClick={abrir}><Icone nome="forum" tamanho={24}/><span>Chat</span>{novas > 0 && <em aria-hidden="true">{novas > 99 ? '99+' : novas}</em>}</button>}
  {lateral && <div id={id} className="chat-lateral chat-corpo">{conteudo}</div>}
 </aside>;
}
type ConteudoProps = { mais: boolean; antigas: () => Promise<void>; regras?: PainelChat['regras']; equipe: boolean; notificar?: (mensagem: string) => void; anuncios: AnuncioChat[]; digitando: { nomes: string[]; total: number }; digitar: (ativo: boolean) => void; aberto: boolean; mensagens: MensagemChat[]; carregando: boolean; erro: string; atualizar: () => void; executar: <T>(acao: string, dados: Record<string, unknown>) => Promise<T>; usuarioId?: string; ativo: boolean; navegar: Navegar };
function ChatGlobalConteudo({ mais, antigas, regras, equipe, notificar, anuncios, digitando, digitar, aberto, mensagens, carregando, erro, atualizar, executar, usuarioId, ativo, navegar }: ConteudoProps) {
 const lista = useRef<HTMLDivElement>(null), noFim = useRef(true), anteriores = useRef<Set<string> | null>(null), ultimaVista = useRef(0);
 const [naoLidas, setNaoLidas] = useState<string[]>([]), [entrando, setEntrando] = useState(''), [erroSala, setErroSala] = useState('');
 const travaSala = useRef(false), segurar = useRef(0), [buscando, setBuscando] = useState(false), [resposta, setResposta] = useState<MensagemChat | null>(null);
 const pessoas = [...new Map(mensagens.filter(m => m.autor.id !== usuarioId && m.autor.handle).map(m => [m.autor.handle, m.autor])).values()].reverse();
 const maisAntigas = async () => { setBuscando(true); const el = lista.current, altura = el ? el.scrollHeight - el.scrollTop : 0; try { segurar.current = altura; noFim.current = false; await antigas(); } catch (e) { segurar.current = 0; notificar?.(e instanceof Error ? e.message : 'Não foi possível buscar agora.'); } finally { setBuscando(false); } };
 const verMensagem = (id: string) => { const el = document.getElementById(`msg-${id}`); if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.animate?.([{ filter: 'brightness(1.7)' }, { filter: 'none' }], 1400); };
 const primeiraId = mensagens[0]?.id;
 useLayoutEffect(() => { const el = lista.current; if (el && segurar.current) { el.scrollTop = el.scrollHeight - segurar.current; segurar.current = 0; } }, [primeiraId]);
 // Avisos do sistema entram na conversa pela hora em que aconteceram, sem puxar histórico anterior às mensagens visíveis.
 const linhas = [...mensagens.map(m => ({ em: m.criadoEm, m, a: null })), ...anuncios.filter(a => mensagens.length < 60 || a.criadoEm >= mensagens[0].criadoEm).map(a => ({ em: a.criadoEm, m: null, a }))].sort((x, y) => x.em - y.em);
 // Avisos vizinhos ficam juntos para não encher a conversa.
 const blocos = linhas.reduce<{ m: MensagemChat | null; em: number; avisos: AnuncioChat[] }[]>((r, l) => { const u = r.at(-1); if (l.a && u && !u.m) u.avisos.push(l.a); else r.push({ m: l.m, em: l.em, avisos: l.a ? [l.a] : [] }); return r; }, []);
 const irAoFim = () => { noFim.current = true; if (lista.current) lista.current.scrollTop = lista.current.scrollHeight; setNaoLidas([]); };
 const ajustarFoto = () => { if (noFim.current && lista.current) lista.current.scrollTop = lista.current.scrollHeight; };
 useEffect(() => {
  if (!aberto) return;
  const ids = new Set(mensagens.map(m => m.id)), novas = anteriores.current ? mensagens.filter(m => !anteriores.current?.has(m.id) && m.criadoEm > ultimaVista.current).map(m => m.id) : [];
  ultimaVista.current = mensagens.at(-1)?.criadoEm || 0;
  anteriores.current = ids;
  if (noFim.current) { if (lista.current) lista.current.scrollTop = lista.current.scrollHeight; }
  else setNaoLidas(v => [...new Set([...v.filter(id => ids.has(id)), ...novas])]);
 }, [mensagens, anuncios, aberto]);
 const entrarSala = async (mensagemId: string) => {
  if (!ativo || travaSala.current) return;
  travaSala.current = true; setEntrando(mensagemId); setErroSala('');
  try { const r = await executar<{ salaId: string }>('sala-entrar-chat', { mensagemId }); navegar('sala', { salaId: r.salaId }); }
  catch (e) { setErroSala(e instanceof Error ? e.message : 'Não foi possível entrar na sala.'); }
  finally { travaSala.current = false; setEntrando(''); }
 };
 /** Apaga, silencia ou limpa a pessoa, sempre com confirmação. */
 const moderar = async (m: MensagemChat, comando: ComandoChat) => {
  const quem = m.autor.nome, perguntas: Record<ComandoChat['tipo'], [string, string, string]> = {
   apagar: ['Apagar esta mensagem?', 'Ela some para todo mundo.', 'Apagar'], 'apagar-pessoa': [`Apagar tudo de ${quem}?`, 'Todas as mensagens da pessoa somem do chat.', 'Apagar tudo'], silenciar: [`Silenciar ${quem}?`, 'A pessoa continua lendo, mas não escreve até o tempo acabar.', 'Silenciar'],
  }, [titulo, texto, acao] = perguntas[comando.tipo];
  if (!await confirmar({ titulo, texto, acao, perigo: true })) return;
  try {
   if (comando.tipo === 'apagar' && m.autor.id === usuarioId) await executar('chat-apagar-minha', { id: m.id });
   else await executar('chat-comando', { comando: comando.tipo, id: m.id, alvoId: m.autor.id, minutos: comando.minutos || 0 });
   notificar?.(comando.tipo === 'silenciar' ? `${quem} está em silêncio.` : 'Apagado do chat.');
  } catch (e) { notificar?.(e instanceof Error ? e.message : 'Não foi possível concluir agora.'); }
 };
 const duracao = regras?.duracaoHoras ? DURACOES_CHAT.find(d => d.horas === regras.duracaoHoras)?.nome : '';
 return <>
  {regras?.aviso && <p className="chat-aviso"><Icone nome="estrela" tamanho={14}/>{regras.aviso}</p>}
  <div className="chat-global-leitura" ref={lista} role="log" aria-label="Mensagens do chat global" aria-live="polite" aria-relevant="additions" onScroll={() => { const el = lista.current; if (el) { noFim.current = el.scrollHeight - el.scrollTop - el.clientHeight < 56; if (noFim.current) setNaoLidas([]); } }}>
   {mais && <button type="button" className="carregar-mais" disabled={buscando} onClick={() => void maisAntigas()}>{buscando ? 'Buscando…' : 'Mensagens anteriores'}</button>}
   {duracao && <p className="chat-duracao"><Timer size={13}/>Cada mensagem some depois de {duracao}</p>}
   {carregando && !mensagens.length && <p className="chat-global-vazio" role="status">Carregando conversa…</p>}
   {!carregando && !erro && !linhas.length && <div className="chat-global-vazio"><Icone nome="forum" tamanho={28}/><p>Seja a primeira pessoa a falar.</p></div>}
   {blocos.map(({ m, avisos }, i) => !m ? <ChatGlobalAnuncio key={avisos[0].id} anuncios={avisos} usuarioId={usuarioId} navegar={navegar}/> : <ChatGlobalMensagem key={m.id} mensagem={m} responder={() => setResposta(m)} verMensagem={verMensagem} continua={blocos[i - 1]?.m?.autor.id === m.autor.id && m.criadoEm - blocos[i - 1].em < 300000} ultima={!(blocos[i + 1]?.m?.autor.id === m.autor.id && blocos[i + 1].em - m.criadoEm < 300000)} equipe={equipe} moderar={c => void moderar(m, c)} usuarioId={usuarioId} ativo={ativo} entrando={entrando === m.id} bloqueado={!!entrando} navegar={navegar} entrarSala={() => void entrarSala(m.id)} imagemCarregada={ajustarFoto}/>)}
  </div>
  {!!naoLidas.length && <button type="button" className="chat-global-novas" onClick={irAoFim}>{naoLidas.length === 1 ? '1 nova mensagem' : `${naoLidas.length} novas mensagens`}<Icone nome="seta" tamanho={14}/></button>}
  {erro && <div className="chat-global-falha" role="status"><span>{erro}</span><button type="button" onClick={atualizar}>Tentar novamente</button></div>}
  {erroSala && <p className="chat-global-erro chat-global-erro-sala" role="alert">{erroSala}</p>}
  <p className="chat-digitando" data-ativo={digitando.total > 0} aria-live="polite">{digitando.total > 0 && <><span aria-hidden="true"><i/><i/><i/></span>{digitando.total === 1 ? <><b>{digitando.nomes[0]}</b> está digitando…</> : digitando.total === 2 ? <><b>{digitando.nomes[0]}</b> e <b>{digitando.nomes[1]}</b> estão digitando…</> : <><b>{digitando.total} usuários</b> estão escrevendo…</>}</>}</p>
  <ChatGlobalEditor resposta={resposta} soltar={() => setResposta(null)} pessoas={pessoas} fechado={!!regras?.fechado && !equipe} ativo={ativo} autenticado={!!usuarioId} entrar={() => navegar('perfil')} enviar={dados => executar('chat-global-enviar', dados)} aoEnviar={irAoFim} digitar={digitar}/>
 </>;
}
