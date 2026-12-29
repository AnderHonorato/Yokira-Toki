'use client';
import { BotaoDenunciar } from './denuncia';
import { confirmar } from '@/lib/confirmar';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Clock, Eye, EyeOff, Reply, Send, Trash2, X } from 'lucide-react';
import { requisicaoSocial } from '@/lib/social-cliente';
import { avisarPortal, exigirConta, mensagemErro } from '@/lib/favoritos';
import { haQuanto, type Autor, type ReacaoMensagem } from '@/lib/comunidade';
import { comandoPlayer } from '@/lib/palco';
import { tempo } from '@/lib/tempo-video';
import CartaoPerfil, { AvatarComunidade } from './cartao-perfil';
import './comentarios-episodio.css';
import './texto-forum.css';
import BotaoReagir from './botao-reagir';
import { Reagidas, useReacoes } from './mensagem-social';

type Comentario = { respostaId: string | null; reacoes: ReacaoMensagem[]; id: string; corpo: string; spoiler: boolean; oculto: boolean; segundo: number | null; criadoEm: number; autor: Autor };
type Resposta = { comentarios: Comentario[]; total: number; mais: boolean };
const Reacao = ({ id, reacoes }: { id: string; reacoes: ReacaoMensagem[] }) => { const uso = useReacoes('episodio', id, reacoes); return <><BotaoReagir {...uso}/><Reagidas {...uso}/></>; };
const Respostas = ({ itens, linha }: { itens: Comentario[]; linha: (c: Comentario, i: number) => ReactNode }) => itens.length ? <ul className="comentarios-respostas">{itens.map((c, i) => linha(c, i))}</ul> : null;
type Props = { episodioId: string; usuarioId: string; moderador: boolean; versao: number; navegar: (p: string, v?: Record<string, string>) => void };
export default function ComentariosEpisodio({ episodioId, usuarioId, moderador, versao, navegar }: Props) {
 const [lista, setLista] = useState<Comentario[] | null>(null), [corpo, setCorpo] = useState(''), [spoiler, setSpoiler] = useState(false), [cena, setCena] = useState<number | null>(null), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false);
 const [total, setTotal] = useState(0), [mais, setMais] = useState(false), [para, setPara] = useState<Comentario | null>(null), campo = useRef<HTMLTextAreaElement>(null);
 const carregar = useCallback(async () => { try { const r = await requisicaoSocial<Resposta>({ acao: 'comentarios-episodio', episodioId }); setLista(r.comentarios); setTotal(r.total); setMais(r.mais); setErro(''); } catch (e) { setErro(mensagemErro(e)); } }, [episodioId]);
 useEffect(() => { queueMicrotask(() => void carregar()); }, [carregar, versao]);
 async function agir(dados: Record<string, unknown>) { setOcupado(true); try { await requisicaoSocial(null, dados); await carregar(); setErro(''); return true; } catch (e) { setErro(mensagemErro(e)); return false; } finally { setOcupado(false); } }
 async function revelar(id: string) { try { const r = await requisicaoSocial<{ comentarios: Comentario[] }>({ acao: 'comentarios-episodio', episodioId, revelar: id }); const c = r.comentarios.find(x => x.id === id); if (c) setLista(l => l?.map(x => x.id === id ? c : x) || null); } catch (e) { setErro(mensagemErro(e)); } }
 const raizes = lista?.filter(c => !c.respostaId || !lista.some(x => x.id === c.respostaId)) || [], filhas = (id: string) => (lista || []).filter(c => c.respostaId === id).reverse();
 const responder = (c: Comentario) => { if (!exigirConta()) return; setPara(c); campo.current?.focus(); campo.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
 async function antigos() { if (!raizes.length) return; setOcupado(true); try { const r = await requisicaoSocial<Resposta>({ acao: 'comentarios-episodio', episodioId, antes: String(raizes.at(-1)!.criadoEm) }); setLista(l => { const tem = new Set(l?.map(c => c.id)); return [...(l || []), ...r.comentarios.filter(c => !tem.has(c.id))]; }); setMais(r.mais); } catch (e) { setErro(mensagemErro(e)); } finally { setOcupado(false); } }
 const linha = (c: Comentario, i: number, respostas?: ReactNode) => <li key={c.id} style={{ '--i': Math.min(i, 8) } as CSSProperties}>
   <CartaoPerfil pessoa={{ ...c.autor, relacao: 'nenhuma' }} usuarioId={usuarioId || undefined} navegar={navegar}><AvatarComunidade nome={c.autor.nome} avatar={c.autor.avatar} pequeno/></CartaoPerfil>
   <div><span className="comentario-topo"><b>{c.autor.nome}</b><time dateTime={new Date(c.criadoEm).toISOString()}>{haQuanto(c.criadoEm)}</time>{c.segundo !== null && <button type="button" className="comentario-minuto" title="Ir para a cena" onClick={() => { const p = comandoPlayer(); if (p) p.ir(c.segundo!); else avisarPortal('Escolha o servidor e dê play para pular até a cena.'); }}><Clock size={12}/>{tempo(c.segundo)}</button>}{c.spoiler && <em>Spoiler</em>}</span>
    {c.oculto ? <button type="button" className="comentario-veu" onClick={() => void revelar(c.id)}><Eye size={16}/>Mostrar spoiler</button> : <p translate="no">{c.corpo}</p>}
    {!c.oculto && <span className="comentario-pe"><button type="button" className="comentario-responder" onClick={() => responder(c)}><Reply size={14}/>Responder</button><Reacao id={c.id} reacoes={c.reacoes}/></span>}{respostas}</div>
   {usuarioId && c.autor.id !== usuarioId && !c.oculto && <BotaoDenunciar tipo="episodio" id={c.id} nome={c.autor.nome}/>}
   {(c.autor.id === usuarioId || moderador) && <button type="button" className="comentario-apagar" aria-label="Apagar comentário" disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: 'Apagar este comentário?', acao: 'Apagar', perigo: true }) && await agir({ acao: 'apagar-comentario', id: c.id })) avisarPortal('Comentário apagado.'); }}><Trash2 size={16}/></button>}</li>;
 return <section className="comentarios-ep" aria-label="Comentários do episódio"><h2>Comentários {lista && <small>{total}</small>}</h2>
  {para && <p className="comentario-para"><Reply size={16}/><span>Respondendo <b>{para.autor.nome}</b></span><button type="button" aria-label="Cancelar resposta" onClick={() => setPara(null)}><X size={16}/></button></p>}
  <form onSubmit={e => { e.preventDefault(); if (!exigirConta() || !corpo.trim()) return; void agir({ acao: 'comentar-episodio', episodioId, corpo: corpo.trim(), spoiler, segundo: cena, ...(para ? { respostaId: para.id } : {}) }).then(ok => { if (ok) { setCorpo(''); setSpoiler(false); setCena(null); setPara(null); window.dispatchEvent(new Event('yokira:pontos')); } }); }}>
   <textarea ref={campo} value={corpo} maxLength={600} rows={1} onChange={e => setCorpo(e.target.value)} placeholder="O que achou deste episódio?" aria-label="Seu comentário"/>
   <button type="button" className="comentario-spoiler comentario-cena" aria-pressed={cena !== null} onClick={() => { if (cena !== null) { setCena(null); return; } const s = Math.floor(comandoPlayer()?.tempo() || 0); if (s > 0) setCena(s); else avisarPortal('Dê play no vídeo para marcar a cena.'); }} title="Marcar o minuto da cena"><Clock size={17}/><span>{cena === null ? 'Cena' : tempo(cena)}</span></button>
   <button type="button" className="comentario-spoiler" aria-pressed={spoiler} onClick={() => setSpoiler(!spoiler)} title="Esconder de quem ainda não viu"><EyeOff size={17}/>Spoiler</button>
   <button type="submit" className="button button-primary" disabled={ocupado || !corpo.trim()} aria-label="Comentar"><Send size={17}/></button></form>
  {erro && <p role="alert" className="social-erro">{erro}</p>}
  <ul>{raizes.map((c, i) => linha(c, i, <Respostas itens={filhas(c.id)} linha={linha}/>))}</ul>
  {mais && <button type="button" className="carregar-mais" disabled={ocupado} onClick={() => void antigos()}>{ocupado ? 'Buscando…' : 'Carregar mais'}</button>}
  {lista && !lista.length && <p className="comentarios-vazio">Seja a primeira pessoa a comentar.</p>}
 </section>;
}
