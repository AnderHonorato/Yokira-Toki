'use client';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { requisicaoSocial } from '@/lib/social-cliente';
import type { PessoaSocial } from '@/lib/social';
import AcoesAmizade from './acoes-amizade';
import { AvatarComunidade } from './cartao-perfil';
import { EmblemaNivel } from './emblema-nivel';
import type { Titulo } from './catalogo';
import './sugestoes.css';

type Navegar = (p: string, v?: Record<string, string>) => void;
type Sugerida = PessoaSocial & { emComum: number };
/** Gente para conhecer. Sem ninguém a sugerir, não ocupa espaço. */
export function PessoasSugeridas({ navegar, logado, aoMudar }: { navegar?: Navegar; logado: boolean; aoMudar?: () => void }) {
 const [pessoas, setPessoas] = useState<Sugerida[]>([]);
 useEffect(() => { let vivo = true; requisicaoSocial<{ pessoas: Sugerida[] }>({ acao: 'pessoas-sugeridas' }).then(r => { if (vivo) setPessoas(r.pessoas); }).catch(() => {}); return () => { vivo = false; }; }, []);
 const tirar = useCallback(async (id: string) => { setPessoas(ps => ps.filter(p => p.id !== id)); aoMudar?.(); }, [aoMudar]);
 if (!pessoas.length) return null;
 return <section className="sugestoes" aria-labelledby="sugestoes-pessoas"><h2 id="sugestoes-pessoas">Gente para conhecer</h2><ul>{pessoas.map((p, i) => <li key={p.id} style={{ '--i': i } as CSSProperties}>
  <button type="button" onClick={() => navegar?.('perfil-publico', { handle: p.handle })} aria-label={`Abrir perfil de ${p.nome}`}><span className="sugestoes-rosto"><AvatarComunidade nome={p.nome} avatar={p.avatar}/><EmblemaNivel nivel={p.nivel} tamanho={30}/></span><b translate="no">{p.nome}</b>
   <small>{p.emComum ? p.emComum === 1 ? '1 anime em comum' : `${p.emComum} animes em comum` : 'Ativo por aqui'}</small></button>{logado && <AcoesAmizade pessoa={p} atualizar={() => tirar(p.id)}/>}</li>)}</ul></section>;
}
/** Capas que passam devagar enquanto a página não tem nada para mostrar. */
export function AnimesSugeridos({ titulo, itens, navegar }: { titulo: string; itens: Titulo[]; navegar: Navegar }) {
 if (!itens.length) return null;
 return <section className="sugestoes" aria-label={titulo}><h2>{titulo}</h2><div className="sugestoes-capas">{itens.slice(0, 12).map((t, i) => <button type="button" key={t.id} style={{ '--i': i } as CSSProperties} onClick={() => navegar('titulo', { id: t.id })}><img src={t.poster} alt="" loading="lazy" width={150} height={225}/><b>{t.nome}</b></button>)}</div></section>;
}
