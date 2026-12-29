'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, CheckCheck, Flag, MessageCircle, SendHorizontal, Trash2 } from 'lucide-react';
import { haQuanto, type Autor, type ReacaoMensagem } from '@/lib/comunidade';
import { confirmar } from '@/lib/confirmar';
import { pedirDenuncia } from '@/lib/denuncia';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import { privadasLidas } from '@/lib/pulso';
import { requisicaoSocial } from '@/lib/social-cliente';
import BotaoReagir from './botao-reagir';
import CartaoPerfil, { AvatarComunidade } from './cartao-perfil';
import { Reagidas, useReacoes } from './mensagem-social';
import './privadas.css';
import { local } from '@/lib/local';

type Conversa = { autor: Autor & { handle: string }; online: boolean; corpo: string | null; em: number | null; minha: boolean; novas: number };
type Mensagem = { id: string; corpo: string; criadoEm: number; minha: boolean; lida: boolean; reacoes: ReacaoMensagem[] };
type Aberta = { pessoa: Conversa['autor']; online: boolean; amigo: boolean; marca?: string; mais?: boolean; mensagens: Mensagem[] };
type Navegar = (p: string, v?: Record<string, string>) => void;
export default function Privadas({ com, abrir, usuarioId, navegar }: { com: string; abrir: (handle: string) => void; usuarioId: string; navegar: Navegar }) {
 return com ? <Dentro key={com} com={com} voltar={() => abrir('')} usuarioId={usuarioId} navegar={navegar}/> : <Lista abrir={abrir} navegar={navegar}/>;
}
function Lista({ abrir, navegar }: { abrir: (h: string) => void; navegar: Navegar }) {
 const [lista, setLista] = useState<Conversa[] | null>(null), [erro, setErro] = useState('');
 useEffect(() => {
  let vivo = true; const ler = () => { if (document.hidden) return; void requisicaoSocial<{ conversas: Conversa[] }>({ acao: 'privadas' }).then(r => { if (vivo) { setLista(r.conversas); setErro(''); } }).catch(e => { if (vivo) setErro(mensagemErro(e)); }); };
  ler(); const t = setInterval(ler, 30_000); return () => { vivo = false; clearInterval(t); };
 }, []);
 return <div className="privadas-lista">{erro && <p role="alert" className="chat-global-erro">{erro}</p>}{!lista && !erro && <p className="chat-global-vazio" role="status">Carregando conversas…</p>}
  {lista && !lista.length && <div className="chat-global-vazio"><MessageCircle size={30}/><p>As conversas são só entre amigos.</p><button type="button" className="button button-primary" onClick={() => navegar('amizades')}>Achar amigos</button></div>}
  {lista?.map(c => <button type="button" key={c.autor.id} data-nova={c.novas > 0} onClick={() => abrir(c.autor.handle)}><span className="privadas-foto" data-online={c.online}><AvatarComunidade nome={c.autor.nome} avatar={c.autor.avatar} pequeno/></span>
   <span><b translate="no">{c.autor.nome}</b><small translate={c.corpo ? 'no' : undefined}>{c.corpo ? `${c.minha ? 'Você: ' : ''}${c.corpo}` : c.online ? 'Online agora' : 'Comece a conversa'}</small></span>{c.novas > 0 ? <em aria-label={`${c.novas} não lidas`}>{c.novas > 99 ? '99+' : c.novas}</em> : c.em && <time>{haQuanto(c.em)}</time>}</button>)}</div>;
}
function Dentro({ com, voltar, usuarioId, navegar }: { com: string; voltar: () => void; usuarioId: string; navegar: Navegar }) {
 const [conversa, setConversa] = useState<Aberta | null>(null), [erro, setErro] = useState(''), [corpo, setCorpo] = useState(''), [enviando, setEnviando] = useState(false), [buscando, setBuscando] = useState(false);
 const caixa = useRef<HTMLDivElement>(null), marca = useRef(''), novidade = useRef(0), segurar = useRef(0), noFim = useRef(true), formulario = useRef<HTMLFormElement>(null);
 const ler = useCallback(async () => {
  const r = await requisicaoSocial<Aberta & { igual?: true }>({ acao: 'privada', com, marca: marca.current });
  if (r.igual) { setConversa(c => c && (c.online !== r.online || c.amigo !== r.amigo) ? { ...c, online: r.online, amigo: r.amigo } : c); return; }
  if (marca.current) novidade.current = Date.now(); marca.current = r.marca || '';
  privadasLidas(r.mensagens.filter(m => !m.minha && !m.lida).length);
  // As páginas antigas já abertas continuam na tela.
  setConversa(c => { const velhas = c && r.mais ? c.mensagens.filter(m => m.criadoEm < (r.mensagens[0]?.criadoEm || 0)) : []; return { ...r, mais: velhas.length ? c!.mais : r.mais, mensagens: [...velhas, ...r.mensagens] }; });
 }, [com]);
 useEffect(() => {
  let vivo = true, falhas = 0, t: ReturnType<typeof setTimeout>; novidade.current = Date.now();
  const rodar = async () => { clearTimeout(t); if (!document.hidden) try { await ler(); falhas = 0; if (vivo) setErro(''); } catch (e) { falhas++; if (vivo) setErro(mensagemErro(e)); } const quieto = Date.now() - novidade.current; if (vivo) t = setTimeout(() => void rodar(), falhas ? Math.min(60_000, 5000 * 2 ** falhas) : quieto < 60_000 ? 4000 : quieto < 300_000 ? 10_000 : 25_000); };
  const voltou = () => { if (!document.hidden) void rodar(); }; void rodar(); document.addEventListener('visibilitychange', voltou);
  return () => { vivo = false; clearTimeout(t); document.removeEventListener('visibilitychange', voltou); };
 }, [ler]);
 const total = conversa?.mensagens.length;
 useLayoutEffect(() => { const el = caixa.current; if (!el) return; if (segurar.current) { el.scrollTop = el.scrollHeight - segurar.current; segurar.current = 0; } else if (noFim.current) el.scrollTop = el.scrollHeight; }, [total]);
 async function antigas() {
  if (!conversa?.mensagens.length) return; setBuscando(true);
  try { const r = await requisicaoSocial<Aberta>({ acao: 'privada', com, antes: String(conversa.mensagens[0].criadoEm) }); const el = caixa.current; if (el) segurar.current = el.scrollHeight - el.scrollTop; setConversa(c => c && { ...c, mais: r.mais, mensagens: [...r.mensagens, ...c.mensagens] }); } catch (e) { setErro(mensagemErro(e)); } finally { setBuscando(false); }
 }
 async function enviar() {
  if (!conversa || !corpo.trim() || enviando) return; setEnviando(true); setErro('');
  try { await requisicaoSocial(null, { acao: 'privada-enviar', para: conversa.pessoa.id, corpo: corpo.trim() }); setCorpo(''); noFim.current = true; await ler(); } catch (e) { setErro(mensagemErro(e)); } finally { setEnviando(false); }
 }
 async function apagar(id: string) { if (!await confirmar({ titulo: 'Apagar esta mensagem?', texto: 'Ela some para vocês dois.', acao: 'Apagar', perigo: true })) return; try { await requisicaoSocial(null, { acao: 'privada-apagar', id }); setConversa(c => c && { ...c, mensagens: c.mensagens.filter(m => m.id !== id) }); avisarPortal('Mensagem apagada.'); } catch (e) { avisarPortal(mensagemErro(e)); } }
 return <div className="privada"><header><button type="button" aria-label="Voltar às conversas" onClick={voltar}><ArrowLeft size={19}/></button>
   {conversa && <CartaoPerfil pessoa={{ ...conversa.pessoa, relacao: 'nenhuma' }} usuarioId={usuarioId} navegar={navegar}><span className="privadas-foto" data-online={conversa.online}><AvatarComunidade nome={conversa.pessoa.nome} avatar={conversa.pessoa.avatar} pequeno/></span><span><b>{conversa.pessoa.nome}</b><small>{conversa.online ? 'Online agora' : `@${conversa.pessoa.handle}`}</small></span></CartaoPerfil>}</header>
  <div className="chat-global-leitura" ref={caixa} role="log" aria-live="polite" aria-label="Conversa" onScroll={() => { const el = caixa.current; if (el) noFim.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>
   {conversa?.mais && <button type="button" className="carregar-mais" disabled={buscando} onClick={() => void antigas()}>{buscando ? 'Buscando…' : 'Mensagens anteriores'}</button>}
   {conversa && !conversa.mensagens.length && <div className="chat-global-vazio"><MessageCircle size={30}/><p>Diga oi para {conversa.pessoa.nome}.</p></div>}{!conversa && !erro && <p className="chat-global-vazio" role="status">Abrindo conversa…</p>}
   {conversa?.mensagens.map((m, i, l) => <Linha key={m.id} m={m} continua={l[i - 1]?.minha === m.minha && m.criadoEm - l[i - 1].criadoEm < 300_000} ultima={l[i + 1]?.minha !== m.minha} nome={conversa.pessoa.nome} apagar={() => void apagar(m.id)}/>)}</div>
  {erro && <p role="alert" className="chat-global-erro chat-global-erro-sala">{erro}</p>}
  {conversa && !conversa.amigo ? <div className="chat-global-acesso"><p>Vocês não são mais amigos. A conversa fica só para leitura.</p></div> : <form className="chat-global-editor" ref={formulario} onSubmit={e => { e.preventDefault(); void enviar(); }}><div className="chat-global-linha"><textarea rows={1} maxLength={1000} value={corpo} aria-label="Sua mensagem" placeholder="Mensagem" onChange={e => setCorpo(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); formulario.current?.requestSubmit(); } }}/><button type="submit" className="chat-global-enviar" data-pronto={!!corpo.trim()} aria-label="Enviar" disabled={enviando || !conversa || !corpo.trim()}><SendHorizontal size={20}/></button></div></form>}</div>;
}
function Linha({ m, continua, ultima, nome, apagar }: { m: Mensagem; continua: boolean; ultima: boolean; nome: string; apagar: () => void }) {
 const uso = useReacoes('privada', m.id, m.reacoes);
 return <article className="chat-msg" data-propria={m.minha} data-continua={continua} data-ultima={ultima}><div className="chat-msg-balao"><p translate="no">{m.corpo}</p><Reagidas {...uso}/><time dateTime={new Date(m.criadoEm).toISOString()} title={new Date(m.criadoEm).toLocaleString(local())}>{new Date(m.criadoEm).toLocaleTimeString(local(), { hour: '2-digit', minute: '2-digit' })}{m.minha && (m.lida ? <CheckCheck size={13} aria-label="Lida"/> : <Check size={13} aria-label="Enviada"/>)}</time></div>
  <span className="privada-acoes">{m.minha ? <button type="button" aria-label="Apagar mensagem" title="Apagar" onClick={apagar}><Trash2 size={15}/></button> : <><BotaoReagir {...uso}/><button type="button" aria-label="Denunciar mensagem" title="Denunciar" onClick={() => pedirDenuncia({ tipo: 'privada', id: m.id, nome })}><Flag size={15}/></button></>}</span></article>;
}
