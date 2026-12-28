'use client';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, Clock, Crown, Trophy } from 'lucide-react';
import { REGRA_EMPATE, faltam, type Chave, type Confronto, type Rodada } from '@/lib/eventos-comunidade';
import { avisarPortal, exigirConta, mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import type { Titulo } from './catalogo';
import { Gema } from './gema';
import './mata-mata.css';

type Navegar = (p: string, v?: Record<string, string>) => void;
type Painel = { mes: string; nome: string; proximoEm: number; chave: Chave | null; meus: Record<string, string>; historico: { mes: string; rotulo: string; nome: string; campeaoId: string }[] };
type Achar = (id: string | null) => Titulo | undefined;
const parte = (n: number | null, outro: number | null) => { const t = (n || 0) + (outro || 0); return n === null || !t ? null : Math.round(n / t * 100); };

/** Um confronto pequeno, usado na chave. */
export function ParDaChave({ c, achar, meu, escolher, atual }: { c: Confronto; achar: Achar; meu?: string; escolher?: () => void; atual?: boolean }) {
 const lado = (id: string | null, numero: number, votos: number | null) => { const t = achar(id); return <span data-venceu={!!c.vencedor && c.vencedor === id} data-caiu={!!c.vencedor && c.vencedor !== id} data-meu={!!id && meu === id}>
  {t ? <img src={t.poster} alt="" loading="lazy"/> : <i/>}<strong>{t?.nome || (id ? 'Fora do acervo' : 'A definir')}</strong>{id && <small>{votos ?? `nº ${numero}`}</small>}</span>; };
 const dentro = <>{lado(c.a, c.numeroA, c.votosA)}{lado(c.b, c.numeroB, c.votosB)}</>;
 return escolher ? <button type="button" className="mata-par" aria-pressed={atual} aria-label={`${achar(c.a)?.nome || 'A definir'} contra ${achar(c.b)?.nome || 'A definir'}`} onClick={escolher}>{dentro}</button> : <div className="mata-par">{dentro}</div>;
}
/** A chave inteira: dos dois lados até a final no computador; uma rodada por vez no celular. */
export function QuadroDaChave({ chave, achar, meus = {}, foco, escolher }: { chave: Chave; achar: Achar; meus?: Record<string, string>; foco?: number; escolher?: (confronto: number) => void }) {
 const [vista, setVista] = useState(chave.aberta || (chave.campeao ? chave.rodadas.length : 1)), final = chave.rodadas[chave.rodadas.length - 1], antes = chave.rodadas.slice(0, -1);
 const par = (r: Rodada, i: number) => <ParDaChave key={i} c={r.confrontos[i]} achar={achar} meu={meus[`${r.rodada}-${i}`]} atual={r.estado === 'aberta' && foco === i} escolher={escolher && r.estado === 'aberta' ? () => escolher(i) : undefined}/>;
 const coluna = (r: Rodada, direita: boolean) => { const meio = r.confrontos.length / 2; return <div className="mata-coluna" key={`${r.rodada}${direita}`} data-estado={r.estado}><h3>{r.nome}</h3><div>{Array.from({ length: meio }, (_, i) => par(r, direita ? meio + i : i))}</div></div>; };
 const unica = chave.rodadas[vista - 1] || chave.rodadas[0];
 return <><div className="mata-quadro" style={{ '--n': antes.length * 2 + 1 } as CSSProperties}>{antes.map(r => coluna(r, false))}<div className="mata-coluna mata-final" data-estado={final.estado}><h3><Trophy size={16} aria-hidden="true"/>Final</h3><div>{par(final, 0)}</div></div>{[...antes].reverse().map(r => coluna(r, true))}</div>
  <div className="mata-uma"><nav aria-label="Rodadas">{chave.rodadas.map(r => <button type="button" key={r.rodada} aria-pressed={r === unica} onClick={() => setVista(r.rodada)}>{r.nome}</button>)}</nav><div key={unica.rodada}>{unica.confrontos.map((_, i) => par(unica, i))}</div></div></>;
}
function Duelo({ c, r, indice, meu, achar, ocupado, votar }: { c: Confronto; r: Rodada; indice: number; meu?: string; achar: Achar; ocupado: boolean; votar: (id: string) => void }) {
 const carta = (id: string | null, numero: number, votos: number | null, outro: number | null, lado: string) => { const t = achar(id), pct = meu ? parte(votos, outro) : null; return <button type="button" className="mata-carta" data-lado={lado} data-escolhida={!!id && meu === id} data-outra={!!meu && meu !== id} disabled={!t || ocupado} aria-pressed={!!id && meu === id} aria-label={t ? `Votar em ${t.nome}` : 'A definir'} onClick={() => t && votar(t.id)}>
  {t && <img src={t.poster} alt=""/>}<span className="mata-numero">{numero || ''}</span><span className="mata-rotulo"><strong>{t?.nome || 'Fora do acervo'}</strong>{pct !== null && <b>{pct}%</b>}</span>{pct !== null && <i style={{ '--p': pct / 100 } as CSSProperties}/>}</button>; };
 return <div className="mata-duelo" key={`${r.rodada}-${indice}`} role="group" aria-label={`${r.nome}, confronto ${indice + 1} de ${r.confrontos.length}`}>{carta(c.a, c.numeroA, c.votosA, c.votosB, 'a')}<span className="mata-vs" aria-hidden="true"><Gema corte="marquise" cor="#ff7a5c" tamanho={112}/><b>VS</b></span>{carta(c.b, c.numeroB, c.votosB, c.votosA, 'b')}</div>;
}
export default function MataMata({ catalogo, navegar }: { catalogo: Titulo[]; navegar: Navegar }) {
 const [p, setP] = useState<Painel | null>(null), [erro, setErro] = useState(''), [foco, setFoco] = useState<number | null>(null), [ocupado, setOcupado] = useState(false), espera = useRef<ReturnType<typeof setTimeout> | null>(null);
 const carregar = useCallback(() => requisicaoSocial<Painel>({ acao: 'mata-mata' }).then(r => { setP(r); setErro(''); return r; }).catch(e => { setErro(mensagemErro(e)); return null; }), []);
 useEffect(() => { void carregar(); return () => { if (espera.current) clearTimeout(espera.current); }; }, [carregar]);
 if (!p) return <p role={erro ? 'alert' : 'status'}>{erro || 'Montando a arena…'}</p>;
 const achar: Achar = id => id ? catalogo.find(t => t.id === id) : undefined, { chave, meus } = p, aberta = chave?.rodadas.find(r => r.estado === 'aberta');
 const semVoto = (r: Rodada, votos: Record<string, string>) => r.confrontos.findIndex((_, i) => !votos[`${r.rodada}-${i}`]);
 const pendente = aberta ? semVoto(aberta, meus) : -1, indice = Math.min(foco ?? Math.max(0, pendente), (aberta?.confrontos.length || 1) - 1), feitos = aberta ? aberta.confrontos.filter((_, i) => meus[`${aberta.rodada}-${i}`]).length : 0;
 const escolher = (i: number) => { if (espera.current) clearTimeout(espera.current); setFoco(i); };
 async function votar(id: string) {
  if (!aberta || !exigirConta()) return;
  const novo = !meus[`${aberta.rodada}-${indice}`];
  setOcupado(true); escolher(indice);
  try {
   await requisicaoSocial(null, { acao: 'mata-votar', rodada: aberta.rodada, confronto: indice, tituloId: id });
   const r = await carregar();
   // O resultado fica na tela um instante antes de entrar o próximo confronto.
   if (novo && r) espera.current = setTimeout(() => { const rodada = r.chave?.rodadas.find(x => x.estado === 'aberta'), proximo = rodada ? semVoto(rodada, r.meus) : -1; if (proximo >= 0) setFoco(proximo); }, 1900);
  } catch (e) { avisarPortal(mensagemErro(e)); void carregar(); } finally { setOcupado(false); }
 }
 const campeao = achar(chave?.campeao || null), historico = p.historico.flatMap(h => { const t = achar(h.campeaoId); return t ? [{ ...h, t }] : []; });
 return <div className="mata"><header className="mata-topo"><h2>{p.nome}</h2><span><Clock size={16} aria-hidden="true"/>{aberta ? `${aberta.nome} · ${faltam(aberta.fim)}` : `Próximo em ${faltam(p.proximoEm)}`}</span></header>
  {campeao && <button type="button" className="mata-campeao" onClick={() => navegar('titulo', { id: campeao.id })}><span className="mata-raios" aria-hidden="true"/><span className="mata-confete" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--x': `${(i * 37) % 100}%`, '--d': `${3 + (i * 7) % 5}s`, '--a': `-${(i * 11) % 7}s`, '--c': ['#ffd479', '#ff82b5', '#5cb6ff', '#8fe08b'][i % 4] } as CSSProperties}/>)}</span>
    <img src={campeao.poster} alt=""/><span className="mata-campeao-nome"><small><Crown size={18} aria-hidden="true"/>Campeão de {p.mes}</small><strong>{campeao.nome}</strong></span></button>}
  {aberta && chave && <><Duelo c={aberta.confrontos[indice]} r={aberta} indice={indice} meu={meus[`${aberta.rodada}-${indice}`]} achar={achar} ocupado={ocupado} votar={id => void votar(id)}/>
    <div className="mata-passos" role="group" aria-label={`${feitos} de ${aberta.confrontos.length} votados`}>{aberta.confrontos.map((_, i) => <button type="button" key={i} aria-label={`Confronto ${i + 1}`} aria-pressed={i === indice} data-feito={!!meus[`${aberta.rodada}-${i}`]} onClick={() => escolher(i)}><i/></button>)}{pendente >= 0 && pendente !== indice && <button type="button" className="mata-proximo" onClick={() => escolher(pendente)}>Próximo<ArrowRight size={16} aria-hidden="true"/></button>}</div></>}
  {chave ? <><QuadroDaChave key={chave.aberta || 0} chave={chave} achar={achar} meus={meus} foco={aberta ? indice : undefined} escolher={i => { escolher(i); document.querySelector('.mata-duelo')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }}/><p className="mata-regra">{REGRA_EMPATE}</p></>
   : <div className="mata-vazio"><Gema corte="marquise" cor="#ff7a5c" tamanho={110}/><p>A próxima arena abre em {faltam(p.proximoEm)}.</p></div>}
  {historico.length > 0 && <section className="mata-historico"><h2>Campeões</h2><div>{historico.map(({ mes, rotulo, t }, i) => <button type="button" key={mes} style={{ '--i': i } as CSSProperties} onClick={() => navegar('titulo', { id: t.id })}><img src={t.poster} alt="" loading="lazy"/><strong>{t.nome}</strong><small>{rotulo}</small></button>)}</div></section>}
 </div>;
}
