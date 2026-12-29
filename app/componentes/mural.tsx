'use client';
import { BotaoDenunciar } from './denuncia';
import { confirmar } from '@/lib/confirmar';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { requisicaoSocial } from '@/lib/social-cliente';
import { avisarPortal, exigirConta, mensagemErro } from '@/lib/favoritos';
import { haQuanto, REACOES, type Autor } from '@/lib/comunidade';
import type { Compatibilidade } from '@/lib/compatibilidade';
import CartaoPerfil, { AvatarComunidade } from './cartao-perfil';
import { Gema } from './gema';
import type { Titulo } from './catalogo';
import './mural.css';
import './mensagem-social.css';

type Dados = { maisRecados: boolean; alvoId: string; recados: { id: string; corpo: string; criadoEm: number; autor: Autor }[]; reacoes: Record<string, number>; minha: string | null; favoritos: string[]; compatibilidade: Compatibilidade | null };
type Navegar = (p: string, v?: Record<string, string>) => void;
export function Reacoes({ alvoId, contagem = {}, minha, proprio, compacto }: { alvoId: string; contagem?: Record<string, number>; minha: string | null; proprio: boolean; compacto?: boolean }) {
 const [estado, setEstado] = useState({ minha, contagem }), [erro, setErro] = useState(''), [pulso, setPulso] = useState('');
 async function reagir(tipo: string) {
  if (!exigirConta()) return;
  const antes = estado, novo = estado.minha === tipo ? null : tipo, c = { ...estado.contagem };
  if (estado.minha) c[estado.minha] = Math.max(0, (c[estado.minha] || 1) - 1); if (novo) c[novo] = (c[novo] || 0) + 1;
  setEstado({ minha: novo, contagem: c }); setPulso(novo || '');
  try { await requisicaoSocial(null, { acao: 'reagir', alvoId, tipo: novo }); setErro(''); } catch (e) { setEstado(antes); setErro(mensagemErro(e)); }
 }
 return <div className="reacoes" data-compacto={compacto} role="group" aria-label="Reações ao perfil">{REACOES.map(r => <button key={r.id} type="button" disabled={proprio} aria-pressed={estado.minha === r.id} title={r.nome} aria-label={`${r.nome}: ${estado.contagem[r.id] || 0}`} data-pulso={pulso === r.id} style={{ '--c': r.cor } as CSSProperties} onClick={() => void reagir(r.id)}>
  <Gema corte={r.corte} cor={r.cor} tamanho={compacto ? 22 : 28}/>{!compacto && <span>{r.nome}</span>}<b>{estado.contagem[r.id] || 0}</b></button>)}{erro && <p role="alert" className="social-erro">{erro}</p>}</div>;
}
function Sintonia({ dados, catalogo, nome }: { dados: Compatibilidade; catalogo: Titulo[]; nome: string }) {
 const n = dados.porcento;
 return <div className="sintonia"><div className="sintonia-medidor" role="img" aria-label={`${n}% de sintonia`}><svg viewBox="0 0 120 120"><defs><linearGradient id="sintonia-g"><stop stopColor="#4f8bff"/><stop offset=".5" stopColor="#a970ff"/><stop offset="1" stopColor="#ff6fa8"/></linearGradient></defs><circle cx="60" cy="60" r="50" pathLength="100"/><circle cx="60" cy="60" r="50" pathLength="100" strokeDasharray={`${n} 100`}/></svg><strong>{n}%</strong></div>
  <div><b>{n >= 80 ? 'Almas gêmeas de anime' : n >= 55 ? 'Combinam muito' : n >= 30 ? 'Têm o que trocar' : 'Opostos que se completam'}</b><span>{dados.generos.length ? `Você e ${nome} curtem ${dados.generos.join(', ')}` : `Você e ${nome}`}</span>
   <span className="sintonia-capas">{dados.comuns.map(id => catalogo.find(t => t.id === id)).map(t => t && <img key={t.id} src={t.poster} alt={t.nome} title={t.nome} loading="lazy"/>)}</span></div></div>;
}
export default function Mural({ handle, nome, usuarioId, moderador, catalogo, navegar }: { handle: string; nome: string; usuarioId: string; moderador?: boolean; catalogo: Titulo[]; navegar: Navegar }) {
 const [dados, setDados] = useState<Dados | null>(null), [erro, setErro] = useState(''), [corpo, setCorpo] = useState(''), [ocupado, setOcupado] = useState(false);
 const carregar = useCallback(async () => { try { setDados(await requisicaoSocial<Dados>({ acao: 'mural', handle })); setErro(''); } catch (e) { setErro(mensagemErro(e)); } }, [handle]);
 useEffect(() => { queueMicrotask(() => void carregar()); }, [carregar]);
 async function agir(p: Record<string, unknown>) { setOcupado(true); try { await requisicaoSocial(null, p); await carregar(); return true; } catch (e) { setErro(mensagemErro(e)); return false; } finally { setOcupado(false); } }
 async function antigos() { if (!dados?.recados.length) return; setOcupado(true); try { const r = await requisicaoSocial<Dados>({ acao: 'mural', handle, antes: String(dados.recados.at(-1)!.criadoEm) }); setDados(d => d && { ...d, maisRecados: r.maisRecados, recados: [...d.recados, ...r.recados] }); } catch (e) { setErro(mensagemErro(e)); } finally { setOcupado(false); } }
 if (!dados) return erro ? <p role="alert" className="social-erro">{erro}</p> : <p role="status" className="mural-carregando">Carregando mural…</p>;
 const proprio = dados.alvoId === usuarioId, favoritos = dados.favoritos.map(id => catalogo.find(t => t.id === id)).filter(t => !!t);
 return <div className="mural">
  <Reacoes key={dados.alvoId} alvoId={dados.alvoId} contagem={dados.reacoes} minha={dados.minha} proprio={proprio}/>
  <div className="mural-colunas"><div>
   {dados.compatibilidade && <Sintonia dados={dados.compatibilidade} catalogo={catalogo} nome={nome}/>}
   {favoritos.length > 0 && <><h2>Favoritos</h2><div className="mural-favoritos">{favoritos.map(t => <button key={t.id} type="button" onClick={() => navegar('titulo', { id: t.id })} aria-label={t.nome} title={t.nome}><img src={t.poster} alt="" loading="lazy"/></button>)}</div></>}
  </div><div>
   <h2>Mural</h2>
   <form onSubmit={e => { e.preventDefault(); if (!exigirConta() || !corpo.trim()) return; void agir({ acao: 'recado', alvoId: dados.alvoId, corpo: corpo.trim() }).then(ok => { if (ok) setCorpo(''); }); }}><input value={corpo} maxLength={240} onChange={e => setCorpo(e.target.value)} placeholder={proprio ? 'Escreva no seu mural' : `Deixe um recado para ${nome}`} aria-label="Recado"/><button type="submit" className="button button-primary" aria-label="Enviar recado" disabled={ocupado || !corpo.trim()}><Send size={17}/></button></form>
   {erro && <p role="alert" className="social-erro">{erro}</p>}
   <ul className="mural-recados">{dados.recados.map((r, i) => <li key={r.id} style={{ '--i': Math.min(i, 8) } as CSSProperties}><CartaoPerfil pessoa={{ ...r.autor, relacao: 'nenhuma' }} usuarioId={usuarioId || undefined} navegar={navegar}><AvatarComunidade nome={r.autor.nome} avatar={r.autor.avatar} pequeno/></CartaoPerfil>
    <div><span><b translate="no">{r.autor.nome}</b><time dateTime={new Date(r.criadoEm).toISOString()}>{haQuanto(r.criadoEm)}</time></span><p translate="no">{r.corpo}</p></div>{usuarioId && r.autor.id !== usuarioId && <BotaoDenunciar tipo="mural" id={r.id} nome={r.autor.nome}/>}{(proprio || r.autor.id === usuarioId || moderador) && <button type="button" aria-label="Apagar recado" disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: 'Apagar este recado?', acao: 'Apagar', perigo: true }) && await agir({ acao: 'apagar-recado', id: r.id })) avisarPortal('Recado apagado.'); }}><Trash2 size={15}/></button>}</li>)}</ul>
   {dados.maisRecados && <button type="button" className="carregar-mais" disabled={ocupado} onClick={() => void antigos()}>{ocupado ? 'Buscando…' : 'Carregar mais'}</button>}
   {!dados.recados.length && <p className="mural-vazio">Nenhum recado ainda.</p>}
  </div></div>
 </div>;
}
