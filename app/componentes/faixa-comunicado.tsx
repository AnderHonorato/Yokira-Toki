'use client';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, ChevronRight, Crown, Flower2, Info, Leaf, PartyPopper, TriangleAlert } from 'lucide-react';
import type { Comunicado, ComunicadoVigente, Tom } from '@/lib/comunicados';
import { lerDestino } from '@/lib/site-config';
import { useVezDaJanela } from './vez-janela';
import './faixa-comunicado.css';

export const ICONES_TOM = { info: Info, festa: PartyPopper, atencao: TriangleAlert, sakura: Flower2, ouro: Crown, jade: Leaf } as const satisfies Record<Tom, unknown>;
const MOLDURAS: Record<Tom, string> = { info: 'gelo', festa: 'infinita', atencao: 'samurai', sakura: 'sakura', ouro: 'imperial', jade: 'dragao' };
const CHAVE = 'yokira-avisos-fechados', PERMANENCIA = 7000;
const guardados = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(CHAVE) || '[]'); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };
type Navegar = (pagina: string, valores?: Record<string, string>) => void;

/**
 * Avisos da equipe para quem visita. A faixa fica até a equipe encerrar ou o prazo acabar, por isso é fina
 * e não tem botão de fechar; a janela aparece uma vez, se a tela estiver livre.
 */
export default function Comunicados({ itens, logado, navegar, liberado }: { itens: ComunicadoVigente[]; logado: boolean; navegar: Navegar; liberado: boolean }) {
 const [fechados, setFechados] = useState<string[] | null>(null), [lendo, setLendo] = useState<ComunicadoVigente | null>(null), contados = useRef(new Set<string>());
 useEffect(() => { queueMicrotask(() => setFechados(guardados())); }, []);
 const ver = useCallback((id: string, fechar: boolean) => {
  if (logado) void fetch('/api/yokira', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'comunicado-ver', id, fechar }) }).catch(() => {});
 }, [logado]);
 const fechar = (id: string) => {
  const novos = [...guardados().filter(x => x !== id), id].slice(-80);
  try { localStorage.setItem(CHAVE, JSON.stringify(novos)); } catch { /* Vale só nesta visita. */ }
  setFechados(f => [...(f || []), id]); ver(id, true);
 };
 const contar = useCallback((c: ComunicadoVigente) => { if (!logado || c.visto || contados.current.has(c.id)) return; contados.current.add(c.id); ver(c.id, false); }, [ver, logado]);
 if (!fechados) return null;
 const faixas = itens.filter(c => c.formato === 'faixa'), janela = liberado ? itens.find(c => c.formato === 'janela' && !fechados.includes(c.id)) : undefined;
 const ir = (c: Comunicado) => { const d = lerDestino(c.destino); if (d) navegar(d.pagina, d.params); };
 return <>
  {faixas.length > 0 && <Carrossel itens={faixas} aoVer={contar} ir={ir} ler={setLendo}/>}
  {lendo && <Leitura comunicado={lendo} fechar={() => setLendo(null)} ir={() => { setLendo(null); ir(lendo); }}/>}
  {janela && <Janela key={janela.id} comunicado={janela} aoVer={contar} fechar={() => fechar(janela.id)} ir={() => { fechar(janela.id); ir(janela); }}/>}
 </>;
}
type Visual = { comunicado: Comunicado; fechar: () => void; ir: () => void };
type PropsFaixa = { comunicado: Comunicado; ir: () => void; ler?: () => void; total?: number; posicao?: number; proximo?: () => void };
export function FaixaVisual({ comunicado: c, ir, ler, total = 1, posicao = 0, proximo }: PropsFaixa) {
 const Icone = ICONES_TOM[c.tom] || Info, trilho = useRef<HTMLSpanElement>(null), texto = useRef<HTMLSpanElement>(null), [sobra, setSobra] = useState(0);
 useEffect(() => {
  const medir = () => setSobra(Math.max(0, (texto.current?.scrollWidth || 0) - (trilho.current?.clientWidth || 0)));
  const vigia = new ResizeObserver(medir); if (trilho.current) vigia.observe(trilho.current); medir();
  return () => vigia.disconnect();
 }, [c.titulo, c.corpo]);
 return <section className="aviso-faixa" data-tom={c.tom} aria-label="Avisos da equipe" style={{ '--moldura': `url(/emblemas/borda-${MOLDURAS[c.tom] || 'gelo'}.webp)` } as CSSProperties}>
  <span className="aviso-halo" aria-hidden="true"/>
  <span className="aviso-raios" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--x': `${6 + i * 11}%`, '--d': `${(i * 0.73) % 3.6}s`, '--v': `${3.2 + (i % 4) * 0.5}s` } as CSSProperties}/>)}</span>
  <div className="aviso-miolo">
   <span className="aviso-lustro" aria-hidden="true"/>
   <button type="button" className="aviso-ler" key={c.id} aria-label={`${c.titulo}. ${c.corpo}`} title="Ler o aviso" onClick={ler}>
    <span className="aviso-icone" aria-hidden="true"><Icone size={16}/></span>
    <span className="aviso-trilho" ref={trilho} data-corre={sobra > 4} style={{ '--sobra': `${-sobra - 14}px`, '--tempo': `${Math.max(7, 4 + sobra / 34)}s` } as CSSProperties}><span ref={texto}><strong>{c.titulo}</strong>{c.corpo && <span>{c.corpo.replace(/\s+/g, ' ')}</span>}</span></span>
   </button>
   {c.destino && <button type="button" className="aviso-ir" aria-label={c.rotulo || 'Ver'} onClick={ir}><span>{c.rotulo || 'Ver'}</span><ArrowRight size={15} aria-hidden="true"/></button>}
   {total > 1 && <button type="button" className="aviso-proximo" aria-label={`Próximo aviso. ${posicao + 1} de ${total}`} onClick={proximo}><span aria-hidden="true">{Array.from({ length: total }, (_, i) => <i key={i} data-ativo={i === posicao}/>)}</span><ChevronRight size={15} aria-hidden="true"/></button>}
  </div>
  <span className="aviso-moldura" aria-hidden="true"/>
 </section>;
}
function Carrossel({ itens, aoVer, ir, ler }: { itens: ComunicadoVigente[]; aoVer: (c: ComunicadoVigente) => void; ir: (c: Comunicado) => void; ler: (c: ComunicadoVigente) => void }) {
 const [n, setN] = useState(0), pausa = useRef(false), atual = itens[n % itens.length], total = itens.length;
 useEffect(() => { aoVer(atual); }, [aoVer, atual]);
 useEffect(() => {
  if (total < 2) return;
  // Texto comprido fica mais tempo: ele precisa correr inteiro antes de trocar.
  const espera = Math.max(PERMANENCIA, (atual.titulo.length + atual.corpo.length) * 95);
  let gasto = 0; const passo = setInterval(() => { if (pausa.current || document.hidden) return; gasto += 250; if (gasto >= espera) { clearInterval(passo); setN(v => (v + 1) % total); } }, 250);
  return () => clearInterval(passo);
 }, [n, total, atual.titulo, atual.corpo]);
 return <div className="aviso-faixa-entrada" onPointerEnter={e => { if (e.pointerType === 'mouse') pausa.current = true; }} onPointerLeave={() => { pausa.current = false; }} onFocus={e => { pausa.current = e.target.matches(':focus-visible'); }} onBlur={() => { pausa.current = false; }}>
  <FaixaVisual comunicado={atual} total={total} posicao={n % total} proximo={() => setN(v => (v + 1) % total)} ir={() => ir(atual)} ler={() => ler(atual)}/></div>;
}
function Leitura({ comunicado, fechar, ir }: Visual) {
 const janela = useRef<HTMLDialogElement>(null);
 useEffect(() => { const d = janela.current; if (d && !d.open) d.showModal(); return () => d?.close(); }, []);
 return <dialog ref={janela} className="aviso-janela" aria-label={comunicado.titulo} onCancel={e => { e.preventDefault(); fechar(); }} onClick={e => { if (e.target === e.currentTarget) fechar(); }}><JanelaVisual comunicado={comunicado} fechar={fechar} ir={ir}/></dialog>;
}
export function JanelaVisual({ comunicado: c, fechar, ir }: Visual) {
 const Icone = ICONES_TOM[c.tom] || Info;
 return <div className="aviso-janela-corpo" data-tom={c.tom}>
  {c.imagem ? <img src={c.imagem} alt=""/> : <span className="aviso-arte" aria-hidden="true"><Icone size={46}/></span>}
  {c.tom !== 'info' && c.tom !== 'atencao' && <span className="aviso-confete" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 0.31) % 2.4}s`, background: ['#ffcf6e', '#ff7db4', '#7dd3fc', '#a78bfa'][i % 4] }}/>)}</span>}
  <div><h2>{c.titulo}</h2>{c.corpo && <p>{c.corpo}</p>}
   <div className="aviso-acoes"><button type="button" className="button" onClick={fechar}>{c.destino ? 'Agora não' : 'Entendi'}</button>{c.destino && <button type="button" className="button button-primary" onClick={ir}>{c.rotulo || 'Ver'}</button>}</div></div>
 </div>;
}
function Janela({ comunicado, aoVer, fechar, ir }: Visual & { comunicado: ComunicadoVigente; aoVer: (c: ComunicadoVigente) => void }) {
 const janela = useRef<HTMLDialogElement>(null);
 useVezDaJanela(true, janela, { atraso: 1400, paciente: true });
 useEffect(() => {
  const vigia = setInterval(() => { if (janela.current?.open) { aoVer(comunicado); clearInterval(vigia); } }, 500);
  return () => clearInterval(vigia);
 }, [aoVer, comunicado]);
 return <dialog ref={janela} className="aviso-janela" aria-label={comunicado.titulo} onCancel={e => { e.preventDefault(); fechar(); }}><JanelaVisual comunicado={comunicado} fechar={fechar} ir={ir}/></dialog>;
}
