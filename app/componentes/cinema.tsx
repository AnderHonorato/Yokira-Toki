'use client';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Info, Play, Plus, X } from 'lucide-react';
import { marcarCapa } from '@/lib/transicao';
import { useTela } from '@/lib/tela';
import { temConta } from '@/lib/favoritos';
import { tocarTitulo } from '@/lib/titulo-cliente';
import { recentes } from '@/lib/acervo-util';
import { SeloNovo, type Titulo } from './catalogo';
import './cinema.css';

type Nav = (p: string, v?: Record<string, string>) => void;
type Base = { lista: string[]; salvar: (id: string) => void; navegar: Nav };
const dados = (t: Titulo) => [t.ano, t.tipo, t.episodios > 1 ? `${t.episodios} episódios` : `${t.duracao} min`].join(' · ');
const Salvar = ({ t, lista, salvar, navegar, curto }: Base & { t: Titulo; curto?: boolean }) => { const tem = lista.includes(t.id), nome = tem ? 'Na lista' : 'Minha lista'; return <button type="button" className={curto ? 'cn-redondo' : 'cn-botao cn-claro'} aria-label={curto ? `${nome}: ${t.nome}` : undefined} title={curto ? nome : undefined} onClick={() => tem ? navegar('listas', { editar: t.id }) : salvar(t.id)}>{tem ? <Check size={20}/> : <Plus size={20}/>}{!curto && nome}</button>; };

/** Fileira de pôsteres: o que recebe o foco se abre e mostra a cena, como numa TV. */
function Fileira({ nome, itens, top, ver, ...base }: Base & { nome: string; itens: Titulo[]; top?: boolean; ver?: () => void }) {
 const trilho = useRef<HTMLUListElement>(null), [aberto, setAberto] = useState(''), espera = useRef(0), [lados, setLados] = useState([false, false]);
 useEffect(() => { const el = trilho.current; if (!el) return; const medir = () => setLados([el.scrollLeft > 8, el.scrollLeft + el.clientWidth < el.scrollWidth - 8]); medir(); el.addEventListener('scroll', medir, { passive: true }); const o = new ResizeObserver(medir); o.observe(el); return () => { el.removeEventListener('scroll', medir); o.disconnect(); clearTimeout(espera.current); }; }, []);
 const andar = (s: number) => { setAberto(''); trilho.current?.scrollBy({ left: s * trilho.current.clientWidth * .82, behavior: 'smooth' }); };
 const abrir = (id: string, em: HTMLElement, ms: number) => { if (top || !matchMedia('(hover:hover) and (min-width:761px)').matches) return; clearTimeout(espera.current); espera.current = window.setTimeout(() => { setAberto(id); setTimeout(() => em.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' }), 330); }, ms); };
 const fechar = () => { clearTimeout(espera.current); setAberto(''); };
 if (!itens.length) return null;
 return <section className="cn-fileira" data-top={top || undefined}><h2>{ver ? <button type="button" onClick={ver}>{nome}<ChevronRight size={20}/></button> : nome}</h2>
  <div className="cn-trilho" onPointerLeave={fechar}>
   {lados[0] && <button type="button" className="cn-seta" data-lado="antes" aria-label={`Voltar em ${nome}`} onClick={() => andar(-1)}><ChevronLeft size={34}/></button>}
   <ul ref={trilho}>{itens.map((t, i) => <li key={t.id} data-aberto={aberto === t.id} onPointerEnter={e => abrir(t.id, e.currentTarget, aberto ? 160 : 380)}>
    {top && <span className="cn-numero" aria-hidden="true">{i + 1}</span>}
    <a className="cn-cartao" href={'/anime/' + t.slug} draggable={false} onFocus={e => { if (e.currentTarget.matches(':focus-visible')) abrir(t.id, e.currentTarget.parentElement!, 60); }} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); marcarCapa(e.currentTarget.querySelector('img')); base.navegar('titulo', { id: t.id }); }}>
     <img src={t.poster} alt={t.nome} loading="lazy"/>{aberto === t.id && <span className="cn-cena"><img src={t.capa || t.poster} alt=""/><b>{t.nome}</b></span>}<SeloNovo titulo={t}/>{t.status === 'Em exibição' && <em>Novos episódios</em>}</a>
    {aberto === t.id && <div className="cn-ficha"><p><b>{t.generos.slice(0, 2).join(' · ')}</b> · {dados(t)}</p><p>{t.sinopse}</p></div>}
    {aberto === t.id && <Salvar t={t} {...base} curto/>}
   </li>)}</ul>
   {lados[1] && <button type="button" className="cn-seta" data-lado="depois" aria-label={`Avançar em ${nome}`} onClick={() => andar(1)}><ChevronRight size={34}/></button>}
  </div></section>;
}
function Cartaz({ itens, ...base }: Base & { itens: Titulo[] }) {
 const { calma } = useTela(), [n, setN] = useState(0), [parado, setParado] = useState(false), t = itens[n % itens.length];
 useEffect(() => { if (parado || calma || itens.length < 2) return; const id = setInterval(() => { if (document.visibilityState === 'visible') setN(x => (x + 1) % itens.length); }, 9000); return () => clearInterval(id); }, [parado, calma, itens.length, n]);
 return <section className="cn-cartaz" aria-label="Em destaque" onPointerEnter={() => setParado(true)} onPointerLeave={() => setParado(false)} onFocus={() => setParado(true)} onBlur={() => setParado(false)}>
  <div className="cn-fundo" key={t.id} aria-hidden="true"><img src={t.capa || t.poster} alt=""/><img className="cn-em-pe" src={t.poster} alt=""/></div>
  <div className="cn-texto" key={'t' + t.id}><span className="cn-selo">{t.status === 'Em exibição' ? 'Em exibição' : t.tipo}</span><h1>{t.nome}</h1><p className="cn-dados">{t.nota > 0 && <b>{Math.round(t.nota * 10)}% de aprovação</b>} {dados(t)}</p><p className="cn-sinopse">{t.sinopse}</p><p className="cn-generos">{t.generos.slice(0, 3).join(' · ')}</p>
   <div className="cn-acoes"><button type="button" className="cn-botao" onClick={() => void tocarTitulo(t.id, temConta(), base.navegar)}><Play size={22} fill="currentColor"/>Assistir</button><Salvar t={t} {...base}/><button type="button" className="cn-redondo cn-info" aria-label={`Mais sobre ${t.nome}`} title="Mais informações" onClick={() => base.navegar('titulo', { id: t.id })}><Info size={21}/></button></div></div>
  {itens.length > 1 && <div className="cn-pontos" role="group" aria-label="Escolher destaque">{itens.map((x, i) => <button key={x.id} type="button" aria-label={x.nome} aria-current={i === n} data-parado={parado || calma} onClick={() => setN(i)}><i/></button>)}</div>}
 </section>;
}
/** Página inicial no estilo de streaming. O que não vira fileira continua embaixo, em `resto`. */
export default function InicioCinema({ dados: todos, resto, continuar, ...base }: Base & { dados: Titulo[]; resto: ReactNode; continuar?: ReactNode }) {
 const generos = useRef<HTMLDialogElement>(null), { navegar, lista } = base;
 const f = useMemo(() => {
  const nota = [...todos].sort((a, b) => b.nota - a.nota), conta = new Map<string, number>(); for (const t of todos) for (const g of t.generos) conta.set(g, (conta.get(g) || 0) + 1);
  const destaques = nota.filter(t => t.capa).slice(0, 6);
  return { nota, destaques: destaques.length ? destaques : nota.slice(0, 6), novos: [...new Set([...recentes(todos), ...[...todos].sort((a, b) => b.ano - a.ano || b.nota - a.nota)])], generos: [...conta].sort((a, b) => b[1] - a[1]).map(x => x[0]) };
 }, [todos]);
 if (!todos.length) return <>{resto}</>;
 const cat = (v: Record<string, string>) => navegar('catalogo', v), minha = todos.filter(t => lista.includes(t.id));
 return <div className="cn">
  <nav className="cn-pilulas" aria-label="Filtrar"><button type="button" onClick={() => cat({ tipo: 'Série' })}>Séries</button><button type="button" onClick={() => cat({ tipo: 'Filme' })}>Filmes</button><button type="button" onClick={() => cat({ ordem: 'ano' })}>Novidades</button><button type="button" onClick={() => generos.current?.showModal()}>Categorias<ChevronDown size={16}/></button></nav>
  <Cartaz itens={f.destaques} {...base}/>
  <div className="cn-fileiras">
   {continuar}
   <Fileira nome="Minha lista" itens={minha} ver={() => navegar('listas')} {...base}/>
   <Fileira nome="Top 10 do Yokira" itens={f.nota.slice(0, 10)} top ver={() => navegar('top100')} {...base}/>
   <Fileira nome="Em exibição" itens={todos.filter(t => t.status === 'Em exibição')} ver={() => cat({ status: 'Em exibição' })} {...base}/>
   <Fileira nome="Novidades" itens={f.novos.slice(0, 18)} ver={() => cat({ ordem: 'ano' })} {...base}/>
   {f.generos.slice(0, 4).map(g => <Fileira key={g} nome={g} itens={f.nota.filter(t => t.generos.includes(g)).slice(0, 18)} ver={() => cat({ genero: g })} {...base}/>)}
   <Fileira nome="Filmes" itens={f.nota.filter(t => t.tipo === 'Filme')} ver={() => cat({ tipo: 'Filme' })} {...base}/>
  </div>
  <div className="cn-resto">{resto}</div>
  <dialog ref={generos} className="cn-categorias" aria-label="Categorias" onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }}><div>{f.generos.map((g, i) => <button key={g} type="button" style={{ '--i': i } as CSSProperties} onClick={() => { generos.current?.close(); cat({ genero: g }); }}>{g}</button>)}</div><button type="button" className="cn-fechar" aria-label="Fechar" onClick={() => generos.current?.close()}><X size={26}/></button></dialog>
 </div>;
}
