'use client';
import { BotaoDenunciar } from './denuncia';
import { confirmar } from '@/lib/confirmar';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Eye, EyeOff, Send, Trash2 } from 'lucide-react';
import { requisicaoSocial } from '@/lib/social-cliente';
import { avisarPortal, exigirConta, mensagemErro } from '@/lib/favoritos';
import { haQuanto, type Autor } from '@/lib/comunidade';
import CartaoPerfil, { AvatarComunidade } from './cartao-perfil';
import './comentarios-episodio.css';

type Comentario = { id: string; corpo: string; spoiler: boolean; oculto: boolean; criadoEm: number; autor: Autor };
type Props = { episodioId: string; usuarioId: string; moderador: boolean; versao: number; navegar: (p: string, v?: Record<string, string>) => void };
export default function ComentariosEpisodio({ episodioId, usuarioId, moderador, versao, navegar }: Props) {
 const [lista, setLista] = useState<Comentario[] | null>(null), [corpo, setCorpo] = useState(''), [spoiler, setSpoiler] = useState(false), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false);
 const carregar = useCallback(async () => { try { setLista((await requisicaoSocial<{ comentarios: Comentario[] }>({ acao: 'comentarios-episodio', episodioId })).comentarios); setErro(''); } catch (e) { setErro(mensagemErro(e)); } }, [episodioId]);
 useEffect(() => { queueMicrotask(() => void carregar()); }, [carregar, versao]);
 async function agir(dados: Record<string, unknown>) { setOcupado(true); try { await requisicaoSocial(null, dados); await carregar(); setErro(''); return true; } catch (e) { setErro(mensagemErro(e)); return false; } finally { setOcupado(false); } }
 async function revelar(id: string) { try { const r = await requisicaoSocial<{ comentarios: Comentario[] }>({ acao: 'comentarios-episodio', episodioId, revelar: id }); const c = r.comentarios.find(x => x.id === id); if (c) setLista(l => l?.map(x => x.id === id ? c : x) || null); } catch (e) { setErro(mensagemErro(e)); } }
 return <section className="comentarios-ep" aria-label="Comentários do episódio"><h2>Comentários {lista && <small>{lista.length}</small>}</h2>
  <form onSubmit={e => { e.preventDefault(); if (!exigirConta() || !corpo.trim()) return; void agir({ acao: 'comentar-episodio', episodioId, corpo: corpo.trim(), spoiler }).then(ok => { if (ok) { setCorpo(''); setSpoiler(false); window.dispatchEvent(new Event('yokira:pontos')); } }); }}>
   <textarea value={corpo} maxLength={600} rows={1} onChange={e => setCorpo(e.target.value)} placeholder="O que achou deste episódio?" aria-label="Seu comentário"/>
   <button type="button" className="comentario-spoiler" aria-pressed={spoiler} onClick={() => setSpoiler(!spoiler)} title="Esconder de quem ainda não viu"><EyeOff size={17}/>Spoiler</button>
   <button type="submit" className="button button-primary" disabled={ocupado || !corpo.trim()} aria-label="Comentar"><Send size={17}/></button></form>
  {erro && <p role="alert" className="social-erro">{erro}</p>}
  <ul>{lista?.map((c, i) => <li key={c.id} style={{ '--i': Math.min(i, 8) } as CSSProperties}>
   <CartaoPerfil pessoa={{ ...c.autor, relacao: 'nenhuma' }} usuarioId={usuarioId || undefined} navegar={navegar}><AvatarComunidade nome={c.autor.nome} avatar={c.autor.avatar} pequeno/></CartaoPerfil>
   <div><span className="comentario-topo"><b>{c.autor.nome}</b><time dateTime={new Date(c.criadoEm).toISOString()}>{haQuanto(c.criadoEm)}</time>{c.spoiler && <em>Spoiler</em>}</span>
    {c.oculto ? <button type="button" className="comentario-veu" onClick={() => void revelar(c.id)}><Eye size={16}/>Mostrar spoiler</button> : <p>{c.corpo}</p>}</div>
   {usuarioId && c.autor.id !== usuarioId && !c.oculto && <BotaoDenunciar tipo="episodio" id={c.id} nome={c.autor.nome}/>}
   {(c.autor.id === usuarioId || moderador) && <button type="button" className="comentario-apagar" aria-label="Apagar comentário" disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: 'Apagar este comentário?', acao: 'Apagar', perigo: true }) && await agir({ acao: 'apagar-comentario', id: c.id })) avisarPortal('Comentário apagado.'); }}><Trash2 size={16}/></button>}</li>)}</ul>
  {lista && !lista.length && <p className="comentarios-vazio">Seja a primeira pessoa a comentar.</p>}
 </section>;
}
