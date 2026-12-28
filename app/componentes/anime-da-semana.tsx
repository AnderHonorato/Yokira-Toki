'use client';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { ArrowRight, Check, Clock, Crown, Search } from 'lucide-react';
import { faltam } from '@/lib/eventos-comunidade';
import { avisarPortal, exigirConta, mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import { semAcento, type Titulo } from './catalogo';
import { Gema } from './gema';
import './anime-da-semana.css';

type Navegar = (p: string, v?: Record<string, string>) => void;
type Soma = { tituloId: string; total: number };
type Painel = { termina: number; concorrentes: string[] | null; parcial: Soma[]; votos: number; meu: string | null; campeao: Soma | null };
/** Votação da semana. `compacto` é a versão do início: campeão, quem está na frente e o voto em um toque. */
export default function AnimeDaSemana({ catalogo, navegar, compacto = false }: { catalogo: Titulo[]; navegar: Navegar; compacto?: boolean }) {
 const [p, setP] = useState<Painel | null>(null), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false), [busca, setBusca] = useState('');
 const carregar = useCallback(() => requisicaoSocial<Painel>({ acao: 'anime-semana' }).then(r => { setP(r); setErro(''); }).catch(e => setErro(mensagemErro(e))), []);
 useEffect(() => { void carregar(); }, [carregar]);
 async function votar(id: string) {
  if (ocupado || p?.meu === id || !exigirConta()) return;
  setOcupado(true);
  try { await requisicaoSocial(null, { acao: 'semana-votar', tituloId: id }); await carregar(); avisarPortal('Voto guardado!'); } catch (e) { avisarPortal(mensagemErro(e)); } finally { setOcupado(false); }
 }
 // No início, uma falha aqui só faz a votação sumir; na aba própria, ela é contada.
 if (!p) return compacto ? erro ? null : <div className="semana-espera" aria-hidden="true"/> : <p role={erro ? 'alert' : 'status'}>{erro || 'Carregando votação…'}</p>;
 const achar = (id?: string) => catalogo.find(t => t.id === id), campeao = achar(p.campeao?.tituloId), total = new Map(p.parcial.map(x => [x.tituloId, x.total]));
 const lista = [...(p.concorrentes ? catalogo.filter(t => p.concorrentes!.includes(t.id)) : catalogo)].sort((a, b) => (total.get(b.id) || 0) - (total.get(a.id) || 0) || b.nota - a.nota);
 const meu = achar(p.meu || undefined), topo = lista.slice(0, compacto ? 4 : 6), frente = meu && !topo.includes(meu) ? [...topo.slice(0, -1), meu] : topo, q = semAcento(busca.trim());
 const resto = lista.filter(t => q ? semAcento(t.nome).includes(q) : !frente.includes(t)).slice(0, 24);
 return <section className="semana" data-compacto={compacto} aria-label="Anime da semana"><div className="semana-palco">
   {campeao ? <button type="button" className="semana-campeao" onClick={() => navegar('titulo', { id: campeao.id })}><span className="semana-fundo" style={{ backgroundImage: `url("${campeao.capa || campeao.poster}")` }}/><span className="semana-brilho"/>
     <span className="semana-capa"><img src={campeao.poster} alt=""/></span><span className="semana-nome"><small><Crown size={17} aria-hidden="true"/>Anime da semana</small><strong>{campeao.nome}</strong></span></button>
    : <div className="semana-campeao semana-sem"><Gema corte="estrela" cor="#ffd479" tamanho={110}/><span className="semana-nome"><strong>Quem leva a semana?</strong></span></div>}
   <div className="semana-urna"><header><h2>{meu ? 'Seu voto está valendo' : 'Vote no próximo'}</h2><span><Clock size={15} aria-hidden="true"/>{faltam(p.termina)}</span></header>
    <div className="semana-frente" aria-busy={ocupado}>{frente.map((t, i) => { const votos = total.get(t.id) || 0; return <button type="button" key={t.id} aria-pressed={p.meu === t.id} aria-label={`Votar em ${t.nome}`} disabled={ocupado} style={{ '--i': i, '--p': p.votos ? votos / p.votos : 0 } as CSSProperties} onClick={() => void votar(t.id)}>
      <span><img src={t.poster} alt="" loading="lazy"/>{p.meu === t.id && <b><Check size={20} aria-hidden="true"/></b>}{votos > 0 && <em>{Math.round(votos / p.votos * 100)}%</em>}<i/></span><strong>{t.nome}</strong></button>; })}</div>
    {compacto && lista.length > frente.length && <button type="button" className="semana-todos" onClick={() => navegar('descobrir', { aba: 'semana' })}>Todos os concorrentes<ArrowRight size={16} aria-hidden="true"/></button>}</div></div>
  {!compacto && lista.length > frente.length && <div className="semana-resto"><label><Search size={18} aria-hidden="true"/><input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar concorrente" aria-label="Buscar concorrente"/></label>
   <div>{resto.map((t, i) => <button type="button" key={t.id} aria-pressed={p.meu === t.id} aria-label={`Votar em ${t.nome}`} disabled={ocupado} style={{ '--i': Math.min(i, 14) } as CSSProperties} onClick={() => void votar(t.id)}><img src={t.poster} alt="" loading="lazy"/><span>{t.nome}</span></button>)}{!resto.length && <p>Nenhum concorrente com esse nome.</p>}</div></div>}
 </section>;
}
