'use client';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Ban, MicOff, MoreHorizontal, ShieldCheck, Trash2, Flag, Reply } from 'lucide-react';
import { pedirDenuncia } from '@/lib/denuncia';
import type { MensagemChat } from '../../lib/chat';
import { EscolherReacao, Reagidas, useReacoes, Veu } from './mensagem-social';
import CartaoPerfil, { AvatarComunidade } from './cartao-perfil';
import { Icone } from './icones';
import { AnelNivel } from './moldura-perfil';
import { NivelTexto, perfilNivel } from './emblema-nivel';
import { EmblemaConquista } from './emblema-conquista';
import { BordaCapa } from './borda-capa';
import { FrasePerfil } from './frase-perfil';
import { NomeVivo } from './nome-vivo';
import { local } from '@/lib/local';

export type ComandoChat = { tipo: 'apagar' | 'apagar-pessoa' | 'silenciar'; minutos?: number };
type Props = { responder: () => void; verMensagem: (id: string) => void; mensagem: MensagemChat; continua: boolean; ultima: boolean; equipe: boolean; moderar: (c: ComandoChat) => void; usuarioId?: string; ativo: boolean; entrando: boolean; bloqueado: boolean; navegar: (pagina: string, params?: Record<string, string>) => void; entrarSala: () => void; imagemCarregada: () => void };
const SILENCIOS: [number, string][] = [[10, '10 min'], [60, '1 hora'], [1440, '1 dia'], [10080, '7 dias']];
/** As próprias mensagens ficam à direita; as dos outros, à esquerda, com a foto ao pé do grupo e o nome dentro do primeiro balão. */
export default function ChatGlobalMensagem({ responder, verMensagem, mensagem: m, continua, ultima, equipe, moderar, usuarioId, ativo, entrando, bloqueado, navegar, entrarSala, imagemCarregada }: Props) {
 const sala = m.sala, indisponivel = sala && (sala.encerrada || (!sala.participante && (sala.trancada || sala.participantes >= sala.capacidade)));
 const status = sala?.encerrada ? 'Sala encerrada' : sala?.trancada ? 'Sala trancada' : sala && sala.participantes >= sala.capacidade ? 'Sala lotada' : `${sala?.participantes}/${sala?.capacidade}`;
 const uso = useReacoes('chat', m.id, m.reacoes);
 const quando = new Date(m.criadoEm), propria = m.autor.id === usuarioId, daEquipe = !!m.autor.papel, d = m.autor.destaque;
 return <article id={`msg-${m.id}`} className="chat-msg" data-propria={propria} data-continua={continua} data-ultima={ultima} data-balao={d?.tipo === 'balao' || undefined} data-destaque={!!d || undefined} style={{ '--n-cor': perfilNivel(m.autor.nivel).cor } as CSSProperties}>
  {!propria && <span className="chat-msg-foto">{ultima && <CartaoPerfil pessoa={m.autor} usuarioId={usuarioId} navegar={navegar}><AnelNivel moldura={m.autor.moldura} progresso={m.autor.progresso} premium={m.autor.premium} tamanho={36}><AvatarComunidade nome={m.autor.nome} avatar={m.autor.avatar} pequeno/></AnelNivel></CartaoPerfil>}</span>}
  <div className="chat-msg-balao">
   {!propria && !continua && <CartaoPerfil pessoa={m.autor} usuarioId={usuarioId} navegar={navegar}><span className="chat-msg-autor"><strong><NomeVivo nome={m.autor.nome} efeito={d?.efeito} compacto/></strong>{d?.badgeId && <EmblemaConquista badgeId={d.badgeId} tamanho={24} rotulo={false}/>}{daEquipe && <ShieldCheck size={14} aria-label="Equipe"/>}<small aria-label={`Nível ${m.autor.nivel}`}><NivelTexto nivel={m.autor.nivel}/></small></span></CartaoPerfil>}
   {propria && !continua && d && <span className="chat-msg-autor"><strong><NomeVivo nome={m.autor.nome} efeito={d.efeito} compacto/></strong>{d.badgeId && <EmblemaConquista badgeId={d.badgeId} tamanho={24} rotulo={false}/>}</span>}
   {!continua && d?.frase && <FrasePerfil texto={d.frase} compacta/>}
   {d?.tipo === 'balao' && <BordaCapa id="yokira" canto={24}/>}
   {m.imagem && /^\/api\/comunidade\/imagens\/[a-zA-Z0-9-]+$/.test(m.imagem) && <img className="chat-global-foto" src={m.imagem} alt={`Foto compartilhada por ${m.autor.nome}`} loading="lazy" onLoad={imagemCarregada}/>}
   {m.resposta && <button type="button" className="chat-citacao" onClick={() => verMensagem(m.resposta!.id)}><b>{m.resposta.nome}</b><span>{m.resposta.corpo}</span></button>}
   {m.corpo && <Veu ativo={m.spoiler}><p translate="no">{comMencoes(m.corpo)}</p></Veu>}
   {sala && <div className="chat-global-sala"><div><Icone nome="play" tamanho={17}/><span><strong>{sala.titulo}</strong><small>{status}</small></span></div><button type="button" disabled={!ativo || !!indisponivel || bloqueado} onClick={entrarSala}>{entrando ? 'Entrando…' : indisponivel ? status : ativo ? (sala.participante ? 'Abrir sala' : 'Assistir junto') : 'Entre para participar'}<Icone nome="seta" tamanho={14}/></button></div>}
   <Reagidas {...uso}/>
   <time dateTime={quando.toISOString()} title={quando.toLocaleString(local())}>{quando.toLocaleTimeString(local(), { hour: '2-digit', minute: '2-digit' })}</time>
  </div>
  {!!usuarioId && <Opcoes uso={uso} responder={ativo ? responder : undefined} id={m.id} propria={propria} equipe={equipe && !propria} nome={m.autor.nome} moderar={moderar}/>}
 </article>;
}
/** @nome ganha destaque dentro da mensagem. */
const comMencoes = (t: string) => t.split(/((?:^|[^\w@])@[a-z0-9][a-z0-9_]{2,23})/gi).map((p, i) => i % 2 ? <span key={i}>{p.slice(0, p.indexOf('@'))}<b className="chat-mencao">{p.slice(p.indexOf('@'))}</b></span> : p);
function Opcoes({ uso, responder, id, propria, equipe, nome, moderar }: { uso: ReturnType<typeof useReacoes>; responder?: () => void; id: string; propria: boolean; equipe: boolean; nome: string; moderar: (c: ComandoChat) => void }) {
 const [aberto, setAberto] = useState(false), caixa = useRef<HTMLSpanElement>(null);
 useEffect(() => { if (!aberto) return; const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false); }; document.addEventListener('pointerdown', fora); return () => document.removeEventListener('pointerdown', fora); }, [aberto]);
 const menu = useRef<HTMLSpanElement>(null), [lugar, setLugar] = useState<CSSProperties>({ visibility: 'hidden' });
 // Na camada mais alta do navegador, nenhuma mensagem animada passa por cima.
 useLayoutEffect(() => {
  const m = menu.current; if (!aberto || !m) return;
  if (!m.matches(':popover-open')) m.showPopover?.();
  const b = caixa.current!.getBoundingClientRect(), W = document.documentElement.clientWidth, H = window.visualViewport?.height || innerHeight, a = m.offsetHeight, l = m.offsetWidth, embaixo = b.bottom + 6 + a <= H - 8;
  setLugar({ left: Math.max(8, Math.min(propria ? b.right - l : b.left, W - l - 8)), top: Math.max(8, embaixo ? b.bottom + 6 : b.top - a - 6), transformOrigin: `${propria ? '100%' : '0'} ${embaixo ? '0' : '100%'}` });
  const sair = () => setAberto(false); addEventListener('scroll', sair, true); addEventListener('resize', sair);
  return () => { removeEventListener('scroll', sair, true); removeEventListener('resize', sair); };
 }, [aberto, propria]);
 const agir = (c: ComandoChat) => { setAberto(false); moderar(c); };
 return <span className="chat-msg-opcoes" ref={caixa} data-aberto={aberto} onKeyDown={e => { if (aberto && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setAberto(false); } }}>
  <button type="button" aria-expanded={aberto} aria-label={propria ? 'Opções da sua mensagem' : `Opções da mensagem de ${nome}`} onClick={() => setAberto(v => !v)}><MoreHorizontal size={18}/></button>
  {aberto && <span className="chat-msg-menu" popover="manual" ref={menu} style={lugar}>{responder && <><EscolherReacao {...uso} aoEscolher={() => setAberto(false)}/><button type="button" className="neutro" onClick={() => { setAberto(false); responder(); }}><Reply size={16}/>Responder</button></>}{!propria && <button type="button" onClick={() => { setAberto(false); pedirDenuncia({ tipo: 'chat', id, nome }); }}><Flag size={16}/>Denunciar</button>}{(propria || equipe) && <button type="button" onClick={() => agir({ tipo: 'apagar' })}><Trash2 size={16}/>Apagar</button>}
   {equipe && <><button type="button" onClick={() => agir({ tipo: 'apagar-pessoa' })}><Ban size={16}/>Apagar tudo da pessoa</button><span><MicOff size={16}/>Silenciar</span><span className="chat-msg-tempos">{SILENCIOS.map(([minutos, rotulo]) => <button type="button" key={minutos} onClick={() => agir({ tipo: 'silenciar', minutos })}>{rotulo}</button>)}</span></>}</span>}
 </span>;
}
