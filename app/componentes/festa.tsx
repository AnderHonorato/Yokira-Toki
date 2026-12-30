'use client';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Gamepad2, Sparkles } from 'lucide-react';
import { nevar, soltarFogos, vagalumes, type Cena } from '@/lib/festa-cena';
import { festaDe, useTela } from '@/lib/tela';
import { livre } from '@/lib/mascote';
import './festa.css';

const PEDIDO = 'yokira:fogos';
/** Muda sozinha quando o dia vira, mesmo com a página aberta. */
function useFesta() {
 const { festa: escolha, calma } = useTela(), [agora, setAgora] = useState<Date | null>(null);
 useEffect(() => { const ver = () => setAgora(new Date()); const t0 = setTimeout(ver, 0), t = setInterval(ver, 30_000); return () => { clearTimeout(t0); clearInterval(t); }; }, []);
 return { festa: agora ? festaDe(escolha, agora) : '', calma, pronto: !!agora };
}
const CENAS = { natal: nevar, anonovo: soltarFogos, verao: vagalumes }, parado = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
/** Fogos e lanternas que a pessoa solta: tomam a tela por alguns segundos e vão embora. Sem pedido, nada passa na frente do conteúdo. */
export function Festa({ video }: { video: boolean }) {
 const { festa, calma, pronto } = useFesta(), quadro = useRef<HTMLCanvasElement>(null);
 useEffect(() => { if (pronto) document.documentElement.dataset.festa = festa; }, [festa, pronto]);
 useEffect(() => {
  if (!festa || video || calma || parado()) return;
  let cena: Cena | null = null, fim: ReturnType<typeof setTimeout>; const parar = () => { cena?.parar(); cena = null; };
  const pedir = (e: Event) => { if (!quadro.current) return; cena ||= CENAS[festa](quadro.current, document.documentElement.dataset.theme === 'light'); clearTimeout(fim); fim = setTimeout(parar, festa === 'verao' ? 26_000 : 9000); const p = (e as CustomEvent<{ x?: number; y?: number; n?: number }>).detail || {}; cena.soltar(p.x, p.y, p.n); };
  addEventListener(PEDIDO, pedir); return () => { clearTimeout(fim); removeEventListener(PEDIDO, pedir); parar(); };
 }, [festa, video, calma]);
 if (!festa) return null;
 return <><div className="festa" data-tipo={festa} data-video={video} aria-hidden="true"><canvas ref={quadro}/></div>{!video && !calma && <Visitante key={festa} festa={festa}/>}</>;
}
/** O cabeçalho vestido: paisagem por dentro, beiral pendurado e um enfeite no canto. */
export const EnfeiteTopo = () => <><span className="festa-teto" aria-hidden="true"><i/></span><span className="festa-fio" aria-hidden="true"><i/><b className="festa-galho"/></span></>;
/** O fundo vivo do rodapé. Só trabalha enquanto está à vista. */
export function CenaRodape() {
 const { festa, calma } = useFesta(), quadro = useRef<HTMLCanvasElement>(null);
 useEffect(() => {
  const k = quadro.current; if (!festa || calma || !k || parado()) return; let cena: Cena | null = null;
  const olho = new IntersectionObserver(([e]) => { if (e.isIntersecting) cena ||= CENAS[festa](k, false, Math.max(60, k.parentElement!.clientHeight - k.closest('footer')!.clientHeight)); else { cena?.parar(); cena = null; } });
  olho.observe(k); return () => { olho.disconnect(); cena?.parar(); };
 }, [festa, calma]);
 return festa ? <span className="festa-rodape" aria-hidden="true"><canvas ref={quadro}/></span> : null;
}
const FOFOS = { natal: ['pinguim', 'urso', 'biscoito'], anonovo: ['ovelha', 'mochi', 'gatinho'], verao: ['shiba', 'pintinho', 'melancia'] } as const, VISITA = 'yokira-visita';
/** Lugar vazio de verdade: sem texto, botão nem imagem, nem por baixo. */
function lugarVazio(lado: number) {
 const teto = innerWidth > 760 ? 150 : 60, piso = innerHeight - lado - (innerWidth > 760 ? 24 : 110);
 for (let i = 0; i < 60; i++) {
  const x = 12 + Math.random() * (innerWidth - lado - 24), y = teto + Math.random() * (piso - teto);
  if (livre(x, y, lado, lado) && ![[.1, .1], [.9, .1], [.5, .5], [.1, .9], [.9, .9]].some(([a, b]) => document.elementsFromPoint(x + lado * a, y + lado * b).some(e => e.matches('img,video,iframe,a,button,.mascote,.mascote *,.footer,.footer *')))) return { x, y };
 }
 return null;
}
/** Um fofo de cada vez aparece num canto vazio, acena e vai embora. O descanso entre visitas é de alguns minutos e vale mesmo recarregando. */
function Visitante({ festa }: { festa: keyof typeof FOFOS }) {
 const [visita, setVisita] = useState<{ nome: string; x: number; y: number; lado: number; saindo?: boolean } | null>(null);
 useEffect(() => {
  if (parado()) return; let t: ReturnType<typeof setTimeout>, presente = false, vez = Math.floor(Math.random() * 3);
  const ultima = () => { try { return Number(sessionStorage.getItem(VISITA)) || 0; } catch { return 0; } };
  const sair = () => { if (!presente) return; presente = false; clearTimeout(t); setVisita(v => v && { ...v, saindo: true }); t = setTimeout(() => { setVisita(null); marcar(180_000 + Math.random() * 120_000); }, 450); };
  const marcar = (ms: number) => { t = setTimeout(() => {
   const lado = innerWidth > 760 ? 84 : 60, lugar = document.visibilityState === 'visible' && !document.querySelector('dialog[open],.jg-partida') ? lugarVazio(lado) : null; if (!lugar) return marcar(20_000);
   presente = true; try { sessionStorage.setItem(VISITA, String(Date.now())); } catch { /* O descanso vale só nesta página. */ } setVisita({ nome: FOFOS[festa][vez++ % 3], ...lugar, lado }); t = setTimeout(sair, 7000);
  }, ms); };
  marcar(Math.max(25_000, ultima() + 180_000 - Date.now())); addEventListener('scroll', sair, { passive: true, capture: true }); addEventListener('resize', sair);
  return () => { clearTimeout(t); removeEventListener('scroll', sair, { capture: true }); removeEventListener('resize', sair); };
 }, [festa]);
 return visita && <span className="festa-fofo" data-saindo={visita.saindo} aria-hidden="true" style={{ left: visita.x, top: visita.y, width: visita.lado, height: visita.lado }}><img src={`/festas/fofos/${visita.nome}.svg`} alt=""/></span>;
}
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
