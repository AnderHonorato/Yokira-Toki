'use client';
import type { CSSProperties } from 'react';
import type { MensagemChat } from '../../lib/chat';
import CartaoPerfil, { AvatarComunidade } from './cartao-perfil';
import { Icone } from './icones';
import { AnelNivel } from './moldura-perfil';
import { perfilNivel } from './emblema-nivel';

type Props = { mensagem: MensagemChat; continua: boolean; usuarioId?: string; ativo: boolean; entrando: boolean; bloqueado: boolean; navegar: (pagina: string, params?: Record<string, string>) => void; entrarSala: () => void; imagemCarregada: () => void };
/** Foto com borda, nível, nome e balão. O resto aparece no cartão ao passar o mouse ou tocar no nome. */
export default function ChatGlobalMensagem({ mensagem: m, continua, usuarioId, ativo, entrando, bloqueado, navegar, entrarSala, imagemCarregada }: Props) {
 const sala = m.sala, indisponivel = sala && (sala.encerrada || (!sala.participante && (sala.trancada || sala.participantes >= sala.capacidade)));
 const status = sala?.encerrada ? 'Sala encerrada' : sala?.trancada ? 'Sala trancada' : sala && sala.participantes >= sala.capacidade ? 'Sala lotada' : `${sala?.participantes}/${sala?.capacidade}`;
 const quando = new Date(m.criadoEm);
 return <article className="chat-mensagem" data-propria={m.autor.id === usuarioId} data-continua={continua} style={{ '--n-cor': perfilNivel(m.autor.nivel).cor } as CSSProperties}>
  {!continua && <CartaoPerfil pessoa={m.autor} usuarioId={usuarioId} navegar={navegar}><span className="chat-autor"><AnelNivel moldura={m.autor.moldura} progresso={m.autor.progresso} tamanho={34}><AvatarComunidade nome={m.autor.nome} avatar={m.autor.avatar} pequeno/></AnelNivel><b className="chat-nivel" aria-label={`Nível ${m.autor.nivel}`}>{m.autor.nivel}</b><strong>{m.autor.nome}</strong></span></CartaoPerfil>}
  <div className="chat-balao" title={quando.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}>
   {m.corpo && <p>{m.corpo}</p>}
   {m.imagem && /^\/api\/comunidade\/imagens\/[a-zA-Z0-9-]+$/.test(m.imagem) && <img className="chat-global-foto" src={m.imagem} alt={`Foto compartilhada por ${m.autor.nome}`} loading="lazy" onLoad={imagemCarregada}/>}
   {sala && <div className="chat-global-sala"><div><Icone nome="play" tamanho={17}/><span><strong>{sala.titulo}</strong><small>{status}</small></span></div><button type="button" disabled={!ativo || !!indisponivel || bloqueado} onClick={entrarSala}>{entrando ? 'Entrando…' : indisponivel ? status : ativo ? (sala.participante ? 'Abrir sala' : 'Assistir junto') : 'Entre para participar'}<Icone nome="seta" tamanho={14}/></button></div>}
   <time className="sr-only" dateTime={quando.toISOString()}>{quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time>
  </div>
 </article>;
}
