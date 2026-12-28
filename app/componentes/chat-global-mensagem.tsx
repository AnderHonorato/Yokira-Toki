'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Ban, MicOff, MoreHorizontal, ShieldCheck, Trash2 } from 'lucide-react';
import type { MensagemChat } from '../../lib/chat';
import CartaoPerfil, { AvatarComunidade } from './cartao-perfil';
import { Icone } from './icones';
import { AnelNivel } from './moldura-perfil';
import { perfilNivel } from './emblema-nivel';

export type ComandoChat = { tipo: 'apagar' | 'apagar-pessoa' | 'silenciar'; minutos?: number };
type Props = { mensagem: MensagemChat; continua: boolean; ultima: boolean; equipe: boolean; moderar: (c: ComandoChat) => void; usuarioId?: string; ativo: boolean; entrando: boolean; bloqueado: boolean; navegar: (pagina: string, params?: Record<string, string>) => void; entrarSala: () => void; imagemCarregada: () => void };
const SILENCIOS: [number, string][] = [[10, '10 min'], [60, '1 hora'], [1440, '1 dia'], [10080, '7 dias']];
/** As próprias mensagens ficam à direita; as dos outros, à esquerda, com a foto ao pé do grupo e o nome dentro do primeiro balão. */
export default function ChatGlobalMensagem({ mensagem: m, continua, ultima, equipe, moderar, usuarioId, ativo, entrando, bloqueado, navegar, entrarSala, imagemCarregada }: Props) {
 const sala = m.sala, indisponivel = sala && (sala.encerrada || (!sala.participante && (sala.trancada || sala.participantes >= sala.capacidade)));
 const status = sala?.encerrada ? 'Sala encerrada' : sala?.trancada ? 'Sala trancada' : sala && sala.participantes >= sala.capacidade ? 'Sala lotada' : `${sala?.participantes}/${sala?.capacidade}`;
 const quando = new Date(m.criadoEm), propria = m.autor.id === usuarioId, daEquipe = !!m.autor.papel;
 return <article className="chat-msg" data-propria={propria} data-continua={continua} data-ultima={ultima} style={{ '--n-cor': perfilNivel(m.autor.nivel).cor } as CSSProperties}>
  {!propria && <span className="chat-msg-foto">{ultima && <CartaoPerfil pessoa={m.autor} usuarioId={usuarioId} navegar={navegar}><AnelNivel moldura={m.autor.moldura} progresso={m.autor.progresso} tamanho={36}><AvatarComunidade nome={m.autor.nome} avatar={m.autor.avatar} pequeno/></AnelNivel></CartaoPerfil>}</span>}
  <div className="chat-msg-balao">
   {!propria && !continua && <CartaoPerfil pessoa={m.autor} usuarioId={usuarioId} navegar={navegar}><span className="chat-msg-autor"><strong>{m.autor.nome}</strong>{daEquipe && <ShieldCheck size={14} aria-label="Equipe"/>}<small aria-label={`Nível ${m.autor.nivel}`}>{m.autor.nivel}</small></span></CartaoPerfil>}
   {m.imagem && /^\/api\/comunidade\/imagens\/[a-zA-Z0-9-]+$/.test(m.imagem) && <img className="chat-global-foto" src={m.imagem} alt={`Foto compartilhada por ${m.autor.nome}`} loading="lazy" onLoad={imagemCarregada}/>}
   {m.corpo && <p>{m.corpo}</p>}
   {sala && <div className="chat-global-sala"><div><Icone nome="play" tamanho={17}/><span><strong>{sala.titulo}</strong><small>{status}</small></span></div><button type="button" disabled={!ativo || !!indisponivel || bloqueado} onClick={entrarSala}>{entrando ? 'Entrando…' : indisponivel ? status : ativo ? (sala.participante ? 'Abrir sala' : 'Assistir junto') : 'Entre para participar'}<Icone nome="seta" tamanho={14}/></button></div>}
   <time dateTime={quando.toISOString()} title={quando.toLocaleString('pt-BR')}>{quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time>
  </div>
  {(propria || equipe) && <Opcoes propria={propria} equipe={equipe && !propria} nome={m.autor.nome} moderar={moderar}/>}
 </article>;
}
function Opcoes({ propria, equipe, nome, moderar }: { propria: boolean; equipe: boolean; nome: string; moderar: (c: ComandoChat) => void }) {
 const [aberto, setAberto] = useState(false), caixa = useRef<HTMLSpanElement>(null);
 useEffect(() => { if (!aberto) return; const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false); }; document.addEventListener('pointerdown', fora); return () => document.removeEventListener('pointerdown', fora); }, [aberto]);
 const agir = (c: ComandoChat) => { setAberto(false); moderar(c); };
 return <span className="chat-msg-opcoes" ref={caixa} data-aberto={aberto} onKeyDown={e => { if (aberto && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setAberto(false); } }}>
  <button type="button" aria-expanded={aberto} aria-label={propria ? 'Opções da sua mensagem' : `Moderar ${nome}`} onClick={() => setAberto(v => !v)}><MoreHorizontal size={18}/></button>
  {aberto && <span className="chat-msg-menu" ref={el => el?.scrollIntoView({ block: 'nearest' })}><button type="button" onClick={() => agir({ tipo: 'apagar' })}><Trash2 size={16}/>Apagar</button>
   {equipe && <><button type="button" onClick={() => agir({ tipo: 'apagar-pessoa' })}><Ban size={16}/>Apagar tudo da pessoa</button><span><MicOff size={16}/>Silenciar</span><span className="chat-msg-tempos">{SILENCIOS.map(([minutos, rotulo]) => <button type="button" key={minutos} onClick={() => agir({ tipo: 'silenciar', minutos })}>{rotulo}</button>)}</span></>}</span>}
 </span>;
}
