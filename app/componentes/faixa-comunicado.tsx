'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Info, PartyPopper, TriangleAlert, X } from 'lucide-react';
import type { Comunicado, ComunicadoVigente } from '@/lib/comunicados';
import { lerDestino } from '@/lib/site-config';
import { useVezDaJanela } from './vez-janela';
import './faixa-comunicado.css';

const ICONES = { info: Info, festa: PartyPopper, atencao: TriangleAlert }, CHAVE = 'yokira-avisos-fechados';
const guardados = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(CHAVE) || '[]'); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };
type Navegar = (pagina: string, valores?: Record<string, string>) => void;

/** Avisos da equipe para quem visita: uma faixa e, se a tela estiver livre, uma janela. */
export default function Comunicados({ itens, logado, navegar, liberado }: { itens: ComunicadoVigente[]; logado: boolean; navegar: Navegar; liberado: boolean }) {
 const [fechados, setFechados] = useState<string[] | null>(null), contados = useRef(new Set<string>());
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
 const restantes = itens.filter(c => !fechados.includes(c.id)), faixas = restantes.filter(c => c.formato === 'faixa'), janela = liberado ? restantes.find(c => c.formato === 'janela') : undefined;
 const ir = (c: Comunicado) => { fechar(c.id); const d = lerDestino(c.destino); if (d) navegar(d.pagina, d.params); };
 return <>
  {faixas[0] && <Faixa key={faixas[0].id} comunicado={faixas[0]} mais={faixas.length - 1} aoVer={contar} fechar={() => fechar(faixas[0].id)} ir={() => ir(faixas[0])}/>}
  {janela && <Janela key={janela.id} comunicado={janela} aoVer={contar} fechar={() => fechar(janela.id)} ir={() => ir(janela)}/>}
 </>;
}
type Visual = { comunicado: Comunicado; fechar: () => void; ir: () => void };
export function FaixaVisual({ comunicado: c, mais = 0, fechar, ir }: Visual & { mais?: number }) {
 const Icone = ICONES[c.tom];
 return <section className="aviso-faixa" data-tom={c.tom} role={c.tom === 'atencao' ? 'alert' : 'status'}><div>
  <span className="aviso-icone" aria-hidden="true"><Icone size={18}/></span>
  <p><strong>{c.titulo}</strong>{c.corpo && <span>{c.corpo}</span>}</p>
  {c.destino && <button type="button" className="aviso-ir" onClick={ir}>{c.rotulo || 'Ver'}<ArrowRight size={15} aria-hidden="true"/></button>}
  <button type="button" className="aviso-fechar" aria-label={mais ? `Fechar aviso. Ainda ${mais === 1 ? 'há mais 1' : `há mais ${mais}`}` : 'Fechar aviso'} onClick={fechar}>{mais > 0 && <small>+{mais}</small>}<X size={18}/></button>
 </div></section>;
}
function Faixa({ aoVer, ...v }: Visual & { mais: number; comunicado: ComunicadoVigente; aoVer: (c: ComunicadoVigente) => void }) {
 const { comunicado } = v;
 useEffect(() => { aoVer(comunicado); }, [aoVer, comunicado]);
 return <div className="aviso-faixa-entrada"><FaixaVisual {...v}/></div>;
}
export function JanelaVisual({ comunicado: c, fechar, ir }: Visual) {
 const Icone = ICONES[c.tom];
 return <div className="aviso-janela-corpo" data-tom={c.tom}>
  {c.imagem ? <img src={c.imagem} alt=""/> : <span className="aviso-arte" aria-hidden="true"><Icone size={46}/></span>}
  {c.tom === 'festa' && <span className="aviso-confete" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 0.31) % 2.4}s`, background: ['#ffcf6e', '#ff7db4', '#7dd3fc', '#a78bfa'][i % 4] }}/>)}</span>}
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
