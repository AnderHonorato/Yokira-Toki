'use client';
import { BotaoDenunciar } from './denuncia';
import { confirmar } from '@/lib/confirmar';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, EyeOff, LogOut, MessageSquare, Search, Send, Shield, Trash2, Users } from 'lucide-react';
import { requisicaoSocial } from '@/lib/social-cliente';
import { exigirConta, mensagemErro } from '@/lib/favoritos';
import { haQuanto, type Autor, type ReacaoMensagem } from '@/lib/comunidade';
import CartaoPerfil, { AvatarComunidade } from './cartao-perfil';
import { EmblemaNivel } from './emblema-nivel';
import type { Titulo } from './catalogo';
import './social.css';
import './clubes.css';
import './texto-forum.css';
import BotaoReagir from './botao-reagir';
import { Reagidas, useReacoes, Veu } from './mensagem-social';

type Resumo = { tituloId: string; membros: number; meu: boolean; semana: number };
type Mensagem = { id: string; corpo: string; criadoEm: number; autor: Autor; spoiler: boolean; reacoes: ReacaoMensagem[] };
type Clube = { marca: string; mais: boolean; tituloId: string; meu: boolean; membros: number; ranking: { pontos: number; autor: Autor }[]; mensagens: Mensagem[] };
type Props = { catalogo: Titulo[]; id?: string; usuarioId: string; moderador: boolean; navegar: (p: string, v?: Record<string, string>) => void; notificar: (t: string) => void };
export default function Clubes(props: Props) { const t = props.id && props.catalogo.find(x => x.id === props.id); return t ? <Dentro key={t.id} {...props} titulo={t}/> : <Lista {...props}/>; }
function Lista({ catalogo, navegar }: Props) {
 const [clubes, setClubes] = useState<Resumo[]>([]), [busca, setBusca] = useState(''), [erro, setErro] = useState('');
 useEffect(() => { let vivo = true; void requisicaoSocial<{ clubes: Resumo[] }>({ acao: 'clubes' }).then(r => { if (vivo) setClubes(r.clubes); }).catch(e => { if (vivo) setErro(mensagemErro(e)); }); return () => { vivo = false; }; }, []);
 const q = busca.trim().toLocaleLowerCase(), por = new Map(clubes.map(c => [c.tituloId, c]));
 const lista = catalogo.filter(t => !q || t.nome.toLocaleLowerCase().includes(q)).sort((a, b) => Number(!!por.get(b.id)?.meu) - Number(!!por.get(a.id)?.meu) || (por.get(b.id)?.membros || 0) - (por.get(a.id)?.membros || 0) || b.nota - a.nota).slice(0, 48);
 return <section className="clubes"><header className="page-heading"><h1>Clubes</h1><label className="clubes-busca"><Search size={17}/><input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Achar um anime" aria-label="Buscar clube"/></label></header>
  {erro && <p role="alert" className="social-erro">{erro}</p>}
  <ul className="clubes-grade">{lista.map((t, i) => { const c = por.get(t.id); return <li key={t.id} style={{ '--i': i % 12 } as CSSProperties}><button type="button" onClick={() => navegar('clubes', { id: t.id })}><img src={t.capa || t.poster} alt="" loading="lazy"/><span>{c?.meu && <em><Shield size={13}/>Seu clube</em>}<strong>{t.nome}</strong><small><Users size={13}/>{c?.membros || 0}{!!c?.semana && <><MessageSquare size={13}/>{c.semana}</>}</small></span></button></li>; })}</ul>
  {!lista.length && <p className="clubes-vazio">Nenhum anime com esse nome.</p>}</section>;
}
function Fala({ m, meu }: { m: Mensagem; meu: boolean }) { const uso = useReacoes('clube', m.id, m.reacoes); return <><Veu ativo={m.spoiler}><p translate="no">{m.corpo}</p></Veu><span className="comentario-pe">{meu && <BotaoReagir {...uso}/>}<Reagidas {...uso}/></span></>; }
function Dentro({ titulo, usuarioId, moderador, navegar, notificar }: Props & { titulo: Titulo }) {
 const [clube, setClube] = useState<Clube | null>(null), [corpo, setCorpo] = useState(''), [ocupado, setOcupado] = useState(false);
 const [erro, setErro] = useState(''), [spoiler, setSpoiler] = useState(false), [buscando, setBuscando] = useState(false), marca = useRef('');
 /** Completa traz o ranking; leve só a conversa, e nada quando ninguém falou. */
 const carregar = useCallback(async (leve = false) => {
  const r = await requisicaoSocial<Clube & { igual?: true }>({ acao: 'clube', id: titulo.id, ...(leve ? { leve: '1', marca: marca.current } : {}) });
  if (r.igual) return false; marca.current = r.marca;
  setClube(c => { const velhas = c && r.mais ? c.mensagens.filter(m => m.criadoEm < (r.mensagens.at(-1)?.criadoEm || 0)) : []; return { ...r, ranking: r.ranking || c?.ranking || [], mais: velhas.length ? c!.mais : r.mais, mensagens: [...r.mensagens, ...velhas] }; }); return true;
 }, [titulo.id]);
 useEffect(() => {
  let vivo = true, falhas = 0, quieto = 0, t: ReturnType<typeof setTimeout>;
  const rodar = async (leve: boolean) => { clearTimeout(t); try { if (!document.hidden) { quieto = await carregar(leve) ? 0 : quieto + 1; falhas = 0; if (vivo) setErro(''); } } catch (e) { falhas++; if (vivo) setErro(mensagemErro(e)); } if (vivo) t = setTimeout(() => void rodar(!!marca.current), falhas ? Math.min(180_000, 15_000 * 2 ** falhas) : quieto > 6 ? 45_000 : 15_000); };
  const voltou = () => { if (!document.hidden) void rodar(!!marca.current); }; void rodar(false); document.addEventListener('visibilitychange', voltou); return () => { vivo = false; clearTimeout(t); document.removeEventListener('visibilitychange', voltou); };
 }, [carregar]);
 async function antigas() { if (!clube?.mensagens.length) return; setBuscando(true); try { const r = await requisicaoSocial<Clube>({ acao: 'clube', id: titulo.id, antes: String(clube.mensagens.at(-1)!.criadoEm) }); setClube(c => c && { ...c, mais: r.mais, mensagens: [...c.mensagens, ...r.mensagens] }); } catch (e) { setErro(mensagemErro(e)); } finally { setBuscando(false); } }
 async function agir(operacao: string, extra: Record<string, unknown> = {}) { if (!exigirConta()) return false; setOcupado(true); try { await requisicaoSocial(null, { acao: 'clube', operacao, tituloId: titulo.id, ...extra }); if (operacao === 'apagar') setClube(c => c && { ...c, mensagens: c.mensagens.filter(m => m.id !== extra.id) }); await carregar(); return true; } catch (e) { notificar(mensagemErro(e)); return false; } finally { setOcupado(false); } }
 return <section className="clubes"><div className="clube-topo" style={{ backgroundImage: `linear-gradient(90deg,var(--bg) 4%,transparent),linear-gradient(0deg,var(--bg),transparent 60%),url('${titulo.capa || titulo.poster}')` }}><button type="button" onClick={() => navegar('clubes')}><ArrowLeft size={16}/>Clubes</button><h1>{titulo.nome}</h1>
   <span><Users size={16}/>{clube?.membros ?? '…'}{clube && (clube.meu ? <button type="button" className="button" disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: `Sair do clube de ${titulo.nome}?`, acao: 'Sair', perigo: true }) && await agir('sair')) notificar('Você saiu do clube.'); }}><LogOut size={16}/>Sair</button> : <button type="button" className="button button-primary" disabled={ocupado} onClick={() => void agir('entrar').then(ok => { if (ok) notificar('Bem-vindo ao clube!'); })}><Shield size={17}/>Entrar no clube</button>)}</span></div>
  <div className="clube-colunas"><section aria-label="Conversa"><h2>Conversa</h2>
   {clube?.meu && <form onSubmit={e => { e.preventDefault(); if (corpo.trim()) void agir('mensagem', { corpo: corpo.trim(), spoiler }).then(ok => { if (ok) { setCorpo(''); setSpoiler(false); } }); }}><input value={corpo} maxLength={500} onChange={e => setCorpo(e.target.value)} placeholder="Fale com o clube" aria-label="Mensagem"/>{!!corpo.trim() && <button type="button" className="chat-spoiler" aria-pressed={spoiler} aria-label="Marcar como spoiler" title="Spoiler" onClick={() => setSpoiler(v => !v)}><EyeOff size={18}/></button>}<button className="button button-primary" aria-label="Enviar" disabled={ocupado || !corpo.trim()}><Send size={17}/></button></form>}
   {erro && <p role="status" className="clube-falha">{erro}</p>}
   <ul className="clube-conversa">{clube?.mensagens.map((m, i) => <li key={m.id} data-minha={m.autor.id === usuarioId} style={{ '--i': Math.min(i, 8) } as CSSProperties}><CartaoPerfil pessoa={{ ...m.autor, relacao: 'nenhuma' }} usuarioId={usuarioId || undefined} navegar={navegar}><AvatarComunidade nome={m.autor.nome} avatar={m.autor.avatar} pequeno/></CartaoPerfil><div><span><b>{m.autor.nome}</b><time>{haQuanto(m.criadoEm)}</time></span><Fala m={m} meu={!!clube.meu}/></div>{usuarioId && m.autor.id !== usuarioId && <BotaoDenunciar tipo="clube" id={m.id} nome={m.autor.nome}/>}{(m.autor.id === usuarioId || moderador) && <button type="button" aria-label="Apagar mensagem" onClick={async () => { if (await confirmar({ titulo: 'Apagar esta mensagem?', acao: 'Apagar', perigo: true }) && await agir('apagar', { id: m.id })) notificar('Mensagem apagada.'); }}><Trash2 size={15}/></button>}</li>)}</ul>
   {clube?.mais && <button type="button" className="carregar-mais" disabled={buscando} onClick={() => void antigas()}>{buscando ? 'Buscando…' : 'Mensagens anteriores'}</button>}
   {clube && !clube.mensagens.length && <p className="clubes-vazio">{clube.meu ? 'Puxe o primeiro assunto.' : 'Entre para começar a conversa.'}</p>}</section>
   <section aria-label="Ranking do clube"><h2>Ranking</h2><ol className="clube-ranking">{clube?.ranking.map((r, i) => <li key={r.autor.id} data-lugar={i + 1} style={{ '--i': i } as CSSProperties}><i>{i + 1}</i><CartaoPerfil pessoa={{ ...r.autor, relacao: 'nenhuma' }} usuarioId={usuarioId || undefined} navegar={navegar}><AvatarComunidade nome={r.autor.nome} avatar={r.autor.avatar} pequeno/><span>{r.autor.nome}</span></CartaoPerfil><EmblemaNivel nivel={r.autor.nivel} tamanho={32}/><b>{r.pontos}</b></li>)}</ol><p className="clubes-vazio">Pontos por ver, comentar e conversar.</p></section></div></section>;
}
