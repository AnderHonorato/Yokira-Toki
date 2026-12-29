'use client';
import { useEffect, useState, type CSSProperties } from 'react';
import { requisicaoSocial } from '@/lib/social-cliente';
import { haQuanto, type FeedItem } from '@/lib/comunidade';
import { conquistas } from '@/lib/conquistas';
import CartaoPerfil, { AvatarComunidade } from './cartao-perfil';
import { EmblemaConquista } from './emblema-conquista';
import type { Titulo } from './catalogo';
import './feed-amigos.css';

/** O que os amigos fizeram nos últimos 30 dias; some quando não há nada para mostrar. */
export default function FeedAmigos({ usuarioId, catalogo, navegar }: { usuarioId: string; catalogo: Titulo[]; navegar: (p: string, v?: Record<string, string>) => void }) {
 const [feed, setFeed] = useState<FeedItem[]>([]);
 useEffect(() => { let vivo = true; void requisicaoSocial<{ feed: FeedItem[] }>({ acao: 'feed' }).then(r => { if (vivo) setFeed(r.feed); }).catch(() => {}); return () => { vivo = false; }; }, [usuarioId]);
 const itens = feed.flatMap(f => {
  const t = catalogo.find(x => x.id === f.alvo), c = f.tipo === 'emblema' ? conquistas.find(x => x.badgeId === f.alvo) : undefined;
  if (f.tipo === 'emblema') return c ? [{ f, texto: 'ganhou', alvo: c.titulo, poster: '', abrir: () => navegar('perfil-publico', { handle: f.autor.handle }) }] : [];
  if (f.tipo === 'topico') return [{ f, texto: 'abriu', alvo: f.extra, poster: '', abrir: () => navegar('forum', { post: f.alvo }) }];
  return t ? [{ f, texto: f.tipo === 'favorito' ? 'favoritou' : 'está vendo', alvo: t.nome, poster: t.poster, abrir: () => navegar('titulo', { id: t.id }) }] : [];
 });
 if (!itens.length) return null;
 return <section className="feed-amigos" aria-label="Novidades dos amigos"><h2>Seus amigos</h2><div>{itens.map(({ f, texto, alvo, poster, abrir }, i) => <article key={f.tipo + f.alvo + f.autor.id} style={{ '--i': Math.min(i, 10) } as CSSProperties}>
  <CartaoPerfil pessoa={{ ...f.autor, relacao: 'amigo' }} usuarioId={usuarioId} navegar={navegar}><AvatarComunidade nome={f.autor.nome} avatar={f.autor.avatar} pequeno/></CartaoPerfil>
  <button type="button" onClick={abrir}><span><b>{f.autor.nome}</b> {texto}<strong>{alvo}</strong><small>{haQuanto(f.em)}</small></span>{poster ? <img src={poster} alt="" loading="lazy"/> : f.tipo === 'emblema' && <EmblemaConquista badgeId={f.alvo} tamanho={56}/>}</button></article>)}</div></section>;
}
