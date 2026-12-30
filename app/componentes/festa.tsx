'use client';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Gamepad2, Sparkles } from 'lucide-react';
import { nevar, soltarFogos, vagalumes, type Cena } from '@/lib/festa-cena';
import { festaDe, useTela } from '@/lib/tela';
import './festa.css';

const PEDIDO = 'yokira:fogos';
/** Muda sozinha quando o dia vira, mesmo com a página aberta. */
function useFesta() {
 const { festa: escolha, calma } = useTela(), [agora, setAgora] = useState<Date | null>(null);
 useEffect(() => { const ver = () => setAgora(new Date()); const t0 = setTimeout(ver, 0), t = setInterval(ver, 30_000); return () => { clearTimeout(t0); clearInterval(t); }; }, []);
 return { festa: agora ? festaDe(escolha, agora) : '', calma, pronto: !!agora };
}
/** Decoração do site: luzes, galhos, neve ou fogos. Some durante os vídeos. */
export function Festa({ claro, video }: { claro: boolean; video: boolean }) {
 const { festa, calma, pronto } = useFesta(), quadro = useRef<HTMLCanvasElement>(null), cena = useRef<Cena | null>(null);
 useEffect(() => { if (pronto) document.documentElement.dataset.festa = festa; }, [festa, pronto]);
 useEffect(() => {
  if (!festa || video || calma || !quadro.current || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const c = ({ natal: nevar, anonovo: soltarFogos, verao: vagalumes })[festa](quadro.current, claro); cena.current = c;
  // Os fogos do dia a dia estouram atrás da página; os que a pessoa solta vêm para a frente por alguns segundos.
  let volta: ReturnType<typeof setTimeout>; const caixa = quadro.current.parentElement!, frente = () => { caixa.dataset.frente = 'true'; clearTimeout(volta); volta = setTimeout(() => { delete caixa.dataset.frente; }, 6500); };
  const pedir = (e: Event) => { frente(); const p = (e as CustomEvent<{ x?: number; y?: number; n?: number }>).detail || {}; c.soltar(p.x, p.y, p.n); };
  addEventListener(PEDIDO, pedir); return () => { clearTimeout(volta); removeEventListener(PEDIDO, pedir); c.parar(); cena.current = null; };
 }, [festa, video, calma, claro]);
 if (!festa) return null;
 return <div className="festa" data-tipo={festa} data-video={video} aria-hidden="true"><canvas ref={quadro}/></div>;
}
export const FioDeLuzes = () => <span className="festa-fio" aria-hidden="true"><i/><i/><i/><i/><i/><b className="festa-galho"/><b className="festa-galho" data-lado="esquerda"/></span>;
const Casa = ({ n, nome }: { n: number; nome: string }) => <span><b key={n}>{String(n).padStart(2, '0')}</b><small>{nome}</small></span>;
/** Contagem na página inicial; nos dez segundos finais, toma a tela toda. */
export function ContagemFesta({ destaque, jogar }: { destaque: boolean; jogar?: () => void }) {
 const { festa, pronto } = useFesta(), { calma } = useTela(), [agora, setAgora] = useState(0);
 useEffect(() => { if (!festa) return; const t0 = setTimeout(() => setAgora(Date.now()), 0), t = setInterval(() => setAgora(Date.now()), 1000); return () => { clearTimeout(t0); clearInterval(t); }; }, [festa]);
 const hoje = new Date(agora), janeiro = hoje.getMonth() === 0, ano = hoje.getFullYear() + (janeiro ? 0 : 1);
 const alvo = festa === 'natal' ? new Date(hoje.getFullYear(), 11, 25).getTime() : new Date(ano, 0, 1).getTime(), falta = Math.max(0, Math.ceil((alvo - agora) / 1000)), chegou = !falta;
 const naHora = festa === 'anonovo' && !!agora && janeiro && agora - alvo < 9000, reta = festa === 'anonovo' && !chegou && falta <= 10;
 useEffect(() => { if (naHora) dispatchEvent(new CustomEvent(PEDIDO, { detail: { n: 14 } })); }, [naHora]);
 // O lugar já nasce guardado (o tamanho é o mesmo), para a página não descer quando a contagem começa.
 if (!pronto || (festa && !agora)) return destaque ? <section className="festa-contagem festa-espera" aria-hidden="true"><h2>&nbsp;</h2><div className="festa-relogio">{['dias', 'horas', 'min', 'seg'].map(x => <Casa key={x} n={0} nome={x}/>)}</div><span className="button"><Sparkles size={17}/>Soltar fogos</span></section> : null;
 if (!festa) return null;
 const soltarDaqui = (n: number) => (e: MouseEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); dispatchEvent(new CustomEvent(PEDIDO, { detail: { x: r.left + r.width / 2, y: Math.max(90, r.top - 60), n } })); };
 if (festa === 'verao') return destaque ? <section className="festa-contagem" data-tipo="verao" aria-label="Festival de Verão"><i className="festa-brilho" aria-hidden="true"/><h2>Festival de Verão</h2><span className="festa-acoes">{!calma && <button type="button" className="button" onClick={soltarDaqui(7)}><Sparkles size={17}/>Soltar lanternas</button>}{jogar && <button type="button" className="button festa-segundo" onClick={jogar}><Gamepad2 size={17}/>Jogar</button>}</span></section> : null;
 const longe = falta > 86400 * 31, frase = festa === 'natal' ? chegou || longe ? 'Feliz Natal!' : 'Falta pouco para o Natal' : chegou ? `Feliz ${ano}!` : `${ano} está chegando`;
 return <>
  {(reta || naHora) && <div className="festa-virada" role="status" data-chegou={naHora}><b key={falta}>{naHora ? ano : falta}</b><span>{naHora ? 'Feliz ano novo!' : 'Prepare o pedido'}</span></div>}
  {destaque && <section className="festa-contagem" data-tipo={festa} aria-label={frase}><i className="festa-brilho" aria-hidden="true"/><h2>{frase}</h2>
   {!chegou && !longe && <div className="festa-relogio" role="timer" aria-live="off"><Casa n={Math.floor(falta / 86400)} nome="dias"/><Casa n={Math.floor(falta / 3600) % 24} nome="horas"/><Casa n={Math.floor(falta / 60) % 60} nome="min"/><Casa n={falta % 60} nome="seg"/></div>}
   {festa === 'anonovo' && !calma && <button type="button" className="button" onClick={soltarDaqui(5)}><Sparkles size={17}/>Soltar fogos</button>}</section>}
 </>;
}
