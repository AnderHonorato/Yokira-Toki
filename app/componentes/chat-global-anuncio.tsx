'use client';
import type { CSSProperties } from 'react';
import type { AnuncioChat } from '../../lib/chat';
import { nomesRaridades, obterConquista } from '../../lib/conquistas';
import { abrirEmblema } from '../../lib/emblemas';
import CartaoPerfil from './cartao-perfil';
import { EmblemaConquista } from './emblema-conquista';
import { EmblemaNivel, NomeNivel, perfilNivel } from './emblema-nivel';

type Props = { anuncio: AnuncioChat; usuarioId?: string; navegar: (pagina: string, params?: Record<string, string>) => void };
/** Mensagem do sistema: alguém abriu o baú. Tocar no emblema mostra os detalhes; no nome, o perfil. */
export default function ChatGlobalAnuncio({ anuncio: a, usuarioId, navegar }: Props) {
 const c = a.badgeId ? obterConquista(a.badgeId) : undefined;
 if (!c && !a.nivel) return null;
 const meu = a.autor.id === usuarioId;
 return <article className="chat-anuncio" style={{ '--n-cor': c?.cor || perfilNivel(a.nivel!).cor } as CSSProperties} title={new Date(a.criadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}>
  <button type="button" className="chat-anuncio-emblema" aria-label={c ? `Ver ${c.titulo}` : `Ver emblema do nível ${a.nivel}`} onClick={() => abrirEmblema(c ? { tipo: 'conquista', badgeId: c.badgeId, obtidaEm: a.criadoEm, dono: meu } : { tipo: 'nivel', nivel: a.nivel!, dono: meu })}>
   {c ? <EmblemaConquista badgeId={c.badgeId} tamanho={74} animado rotulo={false}/> : <EmblemaNivel nivel={a.nivel!} tamanho={74}/>}</button>
  <div><p><CartaoPerfil pessoa={a.autor} usuarioId={usuarioId} navegar={navegar}><strong>{a.autor.nome}</strong></CartaoPerfil> {c ? 'conquistou' : 'chegou ao'}</p>
   <b>{c ? c.titulo : `Nível ${a.nivel}`}</b><small>{c ? nomesRaridades[c.raridade] : <NomeNivel nivel={a.nivel!}/>}{a.mais > 0 && ` · e mais ${a.mais}`}</small></div>
  <span className="chat-anuncio-brilhos" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map(i => <i key={i} style={{ '--i': i } as CSSProperties}/>)}</span>
 </article>;
}
