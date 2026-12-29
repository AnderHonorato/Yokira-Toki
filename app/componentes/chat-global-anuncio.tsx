'use client';
import { useState, type CSSProperties } from 'react';
import type { AnuncioChat } from '../../lib/chat';
import { obterConquista } from '../../lib/conquistas';
import { abrirEmblema } from '../../lib/emblemas';
import CartaoPerfil from './cartao-perfil';
import { NivelTexto, perfilNivel } from './emblema-nivel';
import { local } from '@/lib/local';

type Base = { usuarioId?: string; navegar: (pagina: string, params?: Record<string, string>) => void };
const Nome = ({ a, usuarioId, navegar }: Base & { a: AnuncioChat }) => <CartaoPerfil pessoa={a.autor} usuarioId={usuarioId} navegar={navegar}><strong>{a.autor.nome}</strong></CartaoPerfil>;
const Brilho = () => <svg className="chat-sistema-brilho" width="11" height="11" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 0c1.2 7.4 4.6 10.8 12 12-7.4 1.2-10.8 4.6-12 12-1.2-7.4-4.6-10.8-12-12C7.4 10.8 10.8 7.4 12 0Z"/></svg>;
/** Linha discreta do sistema. O nome abre o perfil; o prêmio, os detalhes do emblema. */
function Linha({ anuncio: a, ...base }: Base & { anuncio: AnuncioChat }) {
 const c = a.badgeId ? obterConquista(a.badgeId) : undefined, dono = a.autor.id === base.usuarioId;
 if (!c && !a.nivel) return null;
 return <p className="chat-sistema" style={{ '--n-cor': c?.cor || perfilNivel(a.nivel!).cor } as CSSProperties} title={new Date(a.criadoEm).toLocaleString(local(), { dateStyle: 'short', timeStyle: 'short' })}><Brilho/><span><Nome a={a} {...base}/>{a.nivel && <> chegou ao <button type="button" onClick={() => abrirEmblema({ tipo: 'nivel', nivel: a.nivel!, dono })}><NivelTexto nivel={a.nivel} rotulo/></button></>}{c && <>{a.nivel ? ' e ganhou ' : ' ganhou '}<button type="button" onClick={() => abrirEmblema({ tipo: 'conquista', badgeId: c.badgeId, obtidaEm: a.criadoEm, dono })}>{c.titulo}</button>{a.mais > 0 && ` e mais ${a.mais}`}</>}</span></p>;
}
/** Avisos seguidos de várias pessoas cabem em uma linha, que abre se a pessoa quiser ver um por um. */
export default function ChatGlobalAnuncio({ anuncios, ...base }: Base & { anuncios: AnuncioChat[] }) {
 const [aberto, setAberto] = useState(false);
 if (anuncios.length < 3 || aberto) return <>{anuncios.map(a => <Linha key={a.id} anuncio={a} {...base}/>)}</>;
 const [x, y] = anuncios.slice(-2).reverse(), resto = new Set(anuncios.map(a => a.autor.id)).size - new Set([x.autor.id, y.autor.id]).size;
 return <p className="chat-sistema" style={{ '--n-cor': '#c9a6ff' } as CSSProperties}><Brilho/><span><Nome a={x} {...base}/>{y.autor.id !== x.autor.id && <>{resto > 0 ? ', ' : ' e '}<Nome a={y} {...base}/></>}{resto > 0 && ` e mais ${resto}`} <button type="button" onClick={() => setAberto(true)}>ganharam prêmios</button></span></p>;
}
