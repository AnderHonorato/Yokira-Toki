'use client';
import { confirmar } from '@/lib/confirmar';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { ArrowLeft, Dices, Heart, Lock, LogOut, Pencil, Plus, Trash2, UserPlus, Users, X } from 'lucide-react';
import { Gema } from './gema';
import { requisicaoSocial } from '@/lib/social-cliente';
import { mensagemErro, useFavoritos } from '@/lib/favoritos';
import type { PainelAmizades, PessoaSocial } from '@/lib/social';
import type { Autor } from '@/lib/comunidade';
import { Cartao, type Titulo } from './catalogo';
import { AvatarComunidade } from './cartao-perfil';
import './social.css';
import './colecoes.css';

export type ResumoPlaylist = { id: string; nome: string; grupo: boolean; minha: boolean; total: number; membros: number; capas: string[] };
type Detalhe = { id: string; nome: string; grupo: boolean; minha: boolean; autor: Autor; membros: Autor[]; itens: { tituloId: string; autor: Autor }[] };
type Props = { catalogo: Titulo[]; lista?: string; usuarioId: string; navegar: (p: string, v?: Record<string, string>) => void; notificar: (t: string) => void };
export default function Colecoes({ lista, ...resto }: Props) { return lista ? <Playlist key={lista} id={lista} {...resto}/> : <Todas {...resto}/>; }

function Todas({ catalogo, navegar, notificar }: Omit<Props, 'lista'>) {
 const favoritos = useFavoritos(), [aba, setAba] = useState<'favoritos' | 'playlists'>('favoritos'), [listas, setListas] = useState<ResumoPlaylist[] | null>(null), [criando, setCriando] = useState(false), [nome, setNome] = useState(''), [grupo, setGrupo] = useState(false), [erro, setErro] = useState('');
 const carregar = useCallback(async () => { try { setListas((await requisicaoSocial<{ playlists: ResumoPlaylist[] }>({ acao: 'colecoes' })).playlists); setErro(''); } catch (e) { setErro(mensagemErro(e)); } }, []);
 useEffect(() => { queueMicrotask(() => void carregar()); }, [carregar]);
 const titulos = catalogo.filter(t => favoritos.has(t.id)), capa = (id: string) => catalogo.find(t => t.id === id)?.poster;
 async function criar() { if (!nome.trim()) return; try { const r = await requisicaoSocial<{ id: string }>(null, { acao: 'playlist', operacao: 'criar', nome: nome.trim(), grupo }); navegar('colecoes', { lista: r.id }); } catch (e) { notificar(mensagemErro(e)); } }
 return <section className="colecoes"><header className="page-heading"><h1>Coleções</h1></header>
  <div className="abas-gema" role="group" aria-label="Coleções"><button type="button" aria-pressed={aba === 'favoritos'} onClick={() => setAba('favoritos')}><Heart size={17}/>Favoritos <small>{titulos.length}</small></button><button type="button" aria-pressed={aba === 'playlists'} onClick={() => setAba('playlists')}><Lock size={17}/>Playlists <small>{listas?.length ?? ''}</small></button></div>
  {aba === 'favoritos' ? titulos.length ? <div className="anime-grid">{titulos.map(t => <Cartao key={t.id} titulo={t} abrir={id => navegar('titulo', { id })}/>)}</div>
   : <div className="empty-state"><Heart size={34}/><p>Toque no coração de um anime para guardar aqui.</p><button className="button button-primary" onClick={() => navegar('catalogo')}>Ver acervo</button></div>
  : <>{erro && <p role="alert" className="social-erro">{erro}</p>}<ul className="playlists">
   <li>{criando ? <form className="playlist-nova" onSubmit={e => { e.preventDefault(); void criar(); }}><input autoFocus value={nome} maxLength={60} onChange={e => setNome(e.target.value)} placeholder="Nome da playlist" aria-label="Nome da playlist"/>
    <span role="group" aria-label="Quem vê"><button type="button" aria-pressed={!grupo} onClick={() => setGrupo(false)}><Lock size={15}/>Só eu</button><button type="button" aria-pressed={grupo} onClick={() => setGrupo(true)}><Users size={15}/>Em grupo</button></span>
    <span><button type="submit" className="button button-primary" disabled={!nome.trim()}>Criar</button><button type="button" className="button" onClick={() => setCriando(false)}>Cancelar</button></span></form>
    : <button type="button" className="playlist-criar" onClick={() => setCriando(true)}><Plus size={30}/>Nova playlist</button>}</li>
   {listas?.map((l, i) => <li key={l.id} style={{ '--i': i } as CSSProperties}><button type="button" className="playlist-cartao" onClick={() => navegar('colecoes', { lista: l.id })}>
    <span className="playlist-leque">{!l.capas.length && <Gema corte="marquise" cor="#6d7dff" tamanho={64}/>}{l.capas.map(capa).filter(Boolean).slice(0, 4).map((src, n) => <img key={n} src={src} alt="" loading="lazy" style={{ '--n': n } as CSSProperties}/>)}</span>
    <strong>{l.nome}</strong><small>{l.grupo ? <Users size={13}/> : <Lock size={13}/>}{l.total} {l.total === 1 ? 'anime' : 'animes'}{l.grupo ? ` · ${l.membros + 1} pessoas` : ''}</small></button></li>)}
  </ul></>}
 </section>;
}

function Playlist({ id, catalogo, usuarioId, navegar, notificar }: Omit<Props, 'lista'> & { id: string }) {
 const [dados, setDados] = useState<Detalhe | null>(null), [erro, setErro] = useState(''), [amigos, setAmigos] = useState<PessoaSocial[] | null>(null), [nome, setNome] = useState<string | null>(null), [sorteado, setSorteado] = useState('');
 const carregar = useCallback(async () => { try { setDados((await requisicaoSocial<{ playlist: Detalhe }>({ acao: 'playlist', id })).playlist); setErro(''); } catch (e) { setErro(mensagemErro(e)); } }, [id]);
 useEffect(() => { queueMicrotask(() => void carregar()); }, [carregar]);
 async function mudar(operacao: string, extra: Record<string, unknown> = {}, sair = false, feito = '') { try { await requisicaoSocial(null, { acao: 'playlist', operacao, id, ...extra }); if (feito) notificar(feito); if (sair) navegar('colecoes'); else await carregar(); } catch (e) { notificar(mensagemErro(e)); } }
 async function convidar() { if (amigos) { setAmigos(null); return; } try { setAmigos((await requisicaoSocial<PainelAmizades>({ acao: 'amizades' })).amigos); } catch (e) { notificar(mensagemErro(e)); } }
 if (!dados) return <div className="empty-state">{erro ? <><p role="alert">{erro}</p><button className="button" onClick={() => navegar('colecoes')}>Minhas coleções</button></> : <p role="status">Abrindo playlist…</p>}</div>;
 const itens = dados.itens.flatMap(i => { const t = catalogo.find(x => x.id === i.tituloId); return t ? [{ ...i, titulo: t }] : []; });
 return <section className="colecoes"><header className="page-heading playlist-topo"><div><button type="button" className="playlist-voltar" onClick={() => navegar('colecoes')}><ArrowLeft size={16}/>Coleções</button>
   {nome === null ? <h1>{dados.nome}{dados.minha && <button type="button" aria-label="Renomear playlist" onClick={() => setNome(dados.nome)}><Pencil size={17}/></button>}</h1>
    : <form className="playlist-renomear" onSubmit={e => { e.preventDefault(); if (nome.trim()) void mudar('renomear', { nome: nome.trim() }, false, 'Nome salvo!').then(() => setNome(null)); }}><input autoFocus value={nome} maxLength={60} aria-label="Novo nome" onChange={e => setNome(e.target.value)}/><button className="button button-primary">Salvar</button></form>}
   <span className="playlist-pessoas">{dados.grupo ? <>{[dados.autor, ...dados.membros].map(p => <span key={p.id} title={p.nome}><AvatarComunidade nome={p.nome} avatar={p.avatar} pequeno/>{dados.minha && p.id !== dados.autor.id && <button type="button" aria-label={`Tirar ${p.nome}`} onClick={async () => { if (await confirmar({ titulo: `Tirar ${p.nome} da playlist?`, acao: 'Tirar', perigo: true })) await mudar('sair', { alvoId: p.id }, false, `${p.nome} saiu da playlist.`); }}><X size={11}/></button>}</span>)}</> : <><Lock size={14}/>Só você vê</>}</span></div>
  <div className="playlist-acoes">{itens.length > 1 && <button type="button" className="button button-primary" onClick={() => setSorteado(itens[Math.floor(Math.random() * itens.length)].tituloId)}><Dices size={18}/>Sortear</button>}
   {dados.minha && dados.grupo && <button type="button" className="button" aria-expanded={!!amigos} onClick={() => void convidar()}><UserPlus size={18}/>Convidar</button>}
   {dados.minha ? <button type="button" className="button" onClick={async () => { if (await confirmar({ titulo: `Excluir “${dados.nome}”?`, texto: dados.grupo ? 'A playlist some para todo mundo do grupo.' : 'A playlist some e não volta.', acao: 'Excluir', perigo: true })) await mudar('excluir', {}, true, 'Playlist excluída.'); }}><Trash2 size={18}/>Excluir</button>
    : <button type="button" className="button" onClick={async () => { if (await confirmar({ titulo: 'Sair desta playlist?', acao: 'Sair', perigo: true })) await mudar('sair', {}, true, 'Você saiu da playlist.'); }}><LogOut size={18}/>Sair</button>}</div></header>
  {amigos && <div className="playlist-convites">{amigos.filter(a => !dados.membros.some(m => m.id === a.id)).map(a => <button key={a.id} type="button" onClick={() => void mudar('convidar', { alvoId: a.id }, false, `${a.nome} entrou na playlist!`)}><AvatarComunidade nome={a.nome} avatar={a.avatar} pequeno/>{a.nome}<Plus size={16}/></button>)}{!amigos.some(a => !dados.membros.some(m => m.id === a.id)) && <p>Todos os seus amigos já estão aqui.</p>}</div>}
  {itens.length ? <div className="anime-grid">{itens.map(i => <div key={i.tituloId} className="playlist-item" data-sorteado={sorteado === i.tituloId}><Cartao titulo={i.titulo} abrir={t => navegar('titulo', { id: t })}/>{(dados.minha || i.autor.id === usuarioId) && <button type="button" className="playlist-tirar" aria-label={`Tirar ${i.titulo.nome}`} onClick={() => void mudar('tirar', { tituloId: i.tituloId }, false, `${i.titulo.nome} saiu da playlist.`)}><X size={15}/></button>}{dados.grupo && <span className="playlist-quem">{i.autor.nome}</span>}</div>)}</div>
   : <div className="empty-state"><p>Abra um anime e toque em Playlist para colocar aqui.</p><button className="button button-primary" onClick={() => navegar('catalogo')}>Ver acervo</button></div>}
 </section>;
}
