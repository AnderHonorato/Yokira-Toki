'use client';
import { efeitoSom } from '@/lib/som';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { MARCOS, type Marco } from '@/lib/categorias';
import { obterConquista } from '@/lib/conquistas';
import { abrirEmblema } from '@/lib/emblemas';
import { EmblemaConquista } from './emblema-conquista';
import { EmblemaNivel, perfilNivel, NivelTexto } from './emblema-nivel';
import './marcos.css';
import { local } from '@/lib/local';

const CHAMADAS: Record<number, string> = { 25: 'Bom começo!', 50: 'Metade do caminho!', 75: 'Quase lá!' };
export const EVENTO_MARCO = 'yokira:marco', EVENTO_PONTOS = 'yokira:pontos';
/** Chame depois de uma ação que vale ponto: o aviso aparece na hora, sem esperar a próxima atualização. */
export const conferirPontos = () => window.dispatchEvent(new Event(EVENTO_PONTOS));
const idMarco = (m: Marco) => `${m.chave}:${m.marco}`;

/** Avisos de progresso no canto superior direito. Esperam a pessoa sair da tela cheia ou fechar o baú. */
export default function Marcos({ novos, pausado, aoVer }: { novos: Marco[]; pausado: boolean; aoVer: (chaves: string[]) => void }) {
 const [visiveis, setVisiveis] = useState<Marco[]>([]), [cheia, setCheia] = useState(false), mostrados = useRef(new Set<string>()), ver = useRef(aoVer);
 useEffect(() => { ver.current = aoVer; }, [aoVer]);
 useEffect(() => {
  const mudar = () => setCheia(!!document.fullscreenElement), teste = (e: Event) => setVisiveis(v => [...v.slice(-2), (e as CustomEvent<Marco>).detail]);
  document.addEventListener('fullscreenchange', mudar); window.addEventListener(EVENTO_MARCO, teste);
  return () => { document.removeEventListener('fullscreenchange', mudar); window.removeEventListener(EVENTO_MARCO, teste); };
 }, []);
 useEffect(() => {
  const vagas = (window.matchMedia('(max-width:600px)').matches ? 1 : 3) - visiveis.length;
  if (pausado || cheia || vagas < 1 || document.visibilityState !== 'visible') return;
  const entram = novos.filter(m => !mostrados.current.has(idMarco(m))).slice(0, vagas);
  if (!entram.length) return;
  entram.forEach(m => mostrados.current.add(idMarco(m)));
  queueMicrotask(() => setVisiveis(v => [...v, ...entram]));
  ver.current(entram.map(m => m.chave)); efeitoSom('aviso');
 }, [novos, pausado, cheia, visiveis.length]);
 if (!visiveis.length || pausado || cheia) return null;
 return createPortal(<div className="marcos" role="status" aria-live="polite">{visiveis.map(m => <Cartao key={idMarco(m)} marco={m} sair={() => setVisiveis(v => v.filter(o => o !== m))}/>)}</div>, document.body);
}
function Cartao({ marco: m, sair }: { marco: Marco; sair: () => void }) {
 const [saindo, setSaindo] = useState(false), [parado, setParado] = useState(false), sairRef = useRef(sair);
 useEffect(() => { sairRef.current = sair; }, [sair]);
 useEffect(() => { if (parado || saindo) return; const t = setTimeout(() => setSaindo(true), 7000); return () => clearTimeout(t); }, [parado, saindo]);
 useEffect(() => { if (!saindo) return; const t = setTimeout(() => sairRef.current(), 380); return () => clearTimeout(t); }, [saindo]);
 const nivel = Number(/^nivel:(\d+)$/.exec(m.chave)?.[1]) || 0, c = nivel ? undefined : obterConquista(m.chave);
 if (!nivel && !c) return null;
 const meta = c?.meta || 100, cor = c?.cor || perfilNivel(nivel).cor, nome = c?.titulo || `Nível ${nivel + 1}`;
 const abrir = () => { setSaindo(true); abrirEmblema(c ? { tipo: 'conquista', badgeId: c.badgeId, obtidaEm: null, dono: true, estagios: [{ badgeId: c.badgeId, obtidaEm: null, progresso: m.atual, meta }] } : { tipo: 'nivel', nivel, dono: true }); };
 return <article className="marco" data-saindo={saindo} style={{ '--m-cor': cor, '--m-de': `${m.marco - 25}%`, '--m-ate': `${m.marco}%` } as CSSProperties} onPointerEnter={() => setParado(true)} onPointerLeave={() => setParado(false)}>
  <button type="button" className="marco-abrir" onClick={abrir} aria-label={`${CHAMADAS[m.marco]} ${nome}: ${m.atual} de ${meta}. Ver emblema`}>
   <span className="marco-emblema">{c ? <EmblemaConquista badgeId={c.badgeId} tamanho={84} animado rotulo={false}/> : <EmblemaNivel nivel={nivel + 1} tamanho={84}/>}</span>
   <span className="marco-texto"><strong>{CHAMADAS[m.marco]}</strong><span>{c ? nome : <NivelTexto nivel={nivel + 1} rotulo/>}</span>
    <span className="marco-trilha" aria-hidden="true"><i/>{MARCOS.map(p => <b key={p} data-feito={p <= m.marco} data-atual={p === m.marco} style={{ left: `${p}%` }}/>)}</span>
    <small><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M24 12C17 2 4 3 4 12s13 10 20 0 20-9 20 0-13 10-20 0Z"/></svg>{m.atual.toLocaleString(local())}/{meta.toLocaleString(local())}<em>Continue assim</em></small></span>
  </button>
  <button type="button" className="marco-fechar" aria-label="Fechar aviso" onClick={() => setSaindo(true)}><X size={15}/></button>
  <span className="marco-fagulhas" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties}/>)}</span>
 </article>;
}
