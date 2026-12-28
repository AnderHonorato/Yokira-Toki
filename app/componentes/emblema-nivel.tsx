'use client';
import { useId, type CSSProperties } from 'react';
import { CORTES, bisel, caminho, contornoEm, facetar, poligono, type Ponto } from '@/lib/lapidacao';
import { DefinirGema, Facetas } from './gema';
import './emblema-nivel.css';
import {MarcaAnimada} from './marca-animada';
import {useMovimentoVisivel} from './movimento-visivel';

type Props = { nivel: number; tamanho?: number; animado?: boolean; rotulo?: string; marca?:boolean };
const faixas = [
 { inicio: 1, nome: 'Iniciante', cor: '#a5a9b8', apoio: '#667084' },
 { inicio: 5, nome: 'Explorador', cor: '#b9b8d0', apoio: '#8c6daf' },
 { inicio: 10, nome: 'Guardião', cor: '#6cbcff', apoio: '#7062df' },
 { inicio: 20, nome: 'Ascendente', cor: '#b883ff', apoio: '#6244df' },
 { inicio: 35, nome: 'Soberano', cor: '#f2cb77', apoio: '#bf792f' },
 { inicio: 50, nome: 'Lendário', cor: '#ff8aa7', apoio: '#a92c7c' },
 { inicio: 75, nome: 'Celestial', cor: '#90f5e5', apoio: '#7b75ff' },
 { inicio: 100, nome: 'Eterno', cor: '#ead1ff', apoio: '#ad67ff' },
 { inicio: 150, nome: 'Infinito', cor: '#ff9ccb', apoio: '#6f7dff' },
];
/** A ornamentação tem teto; o número continua mostrando o nível real. */
export function perfilNivel(valor: number) {
 const nivel = Number.isFinite(valor) ? Math.max(1, Math.floor(valor)) : 1;
 const tier = faixas.findLastIndex(faixa => nivel >= faixa.inicio);
 const faixa = faixas[tier];
 const seguinte = faixas[tier + 1]?.inicio || 200;
 const progresso = Math.min(1, (nivel - faixa.inicio) / (seguinte - faixa.inicio));
 const cor = '#' + [1, 3, 5].map(posicao => Math.round(parseInt(faixa.cor.slice(posicao, posicao + 2), 16) * (1 - progresso * .12) + 255 * progresso * .12).toString(16).padStart(2, '0')).join('');
 return { ...faixa, cor, nivel, tier, progresso, intensidade: Math.min(1, .14 + tier * .1 + progresso * .09) };
}
const C: Ponto = [80, 80];
/** Cada faixa muda a lapidação do cristal central, do fragmento bruto ao prisma infinito. */
const CORPOS: Ponto[][] = [
 [[80, 26], [111, 55], [102, 104], [80, 131], [55, 101], [51, 60]],
 [[80, 25], [103, 42], [115, 70], [101, 108], [80, 132], [59, 108], [45, 70], [57, 42]],
 poligono(6, 49, 0, C, .92),
 [[80, 25], [107, 38], [119, 68], [104, 108], [80, 132], [56, 108], [41, 68], [53, 38]],
 poligono(8, 51, Math.PI / 8, C),
 [[80, 22], [101, 40], [124, 47], [119, 82], [104, 110], [80, 135], [56, 110], [41, 82], [36, 47], [59, 40]],
 poligono(10, 52, 0, C), poligono(12, 53, 0, C), poligono(12, 54, Math.PI / 12, C),
];
const CORPO_FACETAS = CORPOS.map((c, i) => facetar(c, C, i < 2 ? [.88, .5] : [.88, .7, .47]));
const CORPO_BISEL = CORPOS.map(c => [...bisel(c, C, 1.06, .96), ...bisel(c, C, .96, .88).map(f => ({ ...f, luz: -f.luz }))]);
/** Fragmentos de cristal que nascem atrás do corpo; cada faixa acrescenta um par, maior que o anterior. */
const LASCAS = [[118, 58, 11], [62, 58, 11], [142, 66, 13], [38, 66, 13], [92, 70, 12], [270, 70, 12], [22, 74, 15], [158, 74, 15], [118, 76, 14], [62, 76, 14]] as const;
function lasca([graus, alcance, largura]: readonly [number, number, number]) {
 const a = (graus * Math.PI) / 180, u: Ponto = [Math.cos(a), Math.sin(a)], v: Ponto = [-u[1], u[0]];
 const em = (l: number, t: number): Ponto => [80 + u[0] * l + v[0] * t, 80 + u[1] * l + v[1] * t];
 const base = 34, ponta = em(alcance, 0), ombro = alcance - 15, e = largura / 2;
 return [{ d: caminho([ponta, em(ombro, -e), em(base, -e * .7), em(base, -e * .1), em(ombro - 2, -e * .15)]), luz: .5, anel: 0 },
  { d: caminho([ponta, em(ombro - 2, -e * .15), em(base, -e * .1), em(base, e * .7), em(ombro, e)]), luz: -.45, anel: 0 }];
}
const COROA = [[54, 42, 48, 18, 66, 30], [66, 30, 80, 8, 94, 30], [94, 30, 112, 18, 106, 42]] as const;
const ENGASTES = 12;
export function EmblemaNivel({ nivel: valor, tamanho = 96, animado = true, rotulo, marca }: Props) {
 const id = useId().replace(/:/g, ''),{referencia:referenciaMovimento,ativo:movimentoAtivo}=useMovimentoVisivel<HTMLSpanElement>(animado),comMarca=marca??tamanho>=76;
 const { nivel, tier, cor, apoio, progresso, intensidade } = perfilNivel(valor);
 const estilo = { '--nivel-cor': cor, '--nivel-apoio': apoio, '--nivel-intensidade': intensidade, '--nivel-progresso': progresso, width: tamanho, height: tamanho } as CSSProperties;
 const detalhado = tamanho >= 44, raio = tier < 2 ? 62 : 68, lascas = LASCAS.slice(0, Math.min(LASCAS.length, tier * 2)), metal = `url(#${id}-metal)`;
 // Doze engastes: o nível preenche um por vez e, a cada volta, relapida com um corte novo.
 const ganhas = nivel - 1, volta = Math.floor(Math.max(0, ganhas - 1) / ENGASTES), naVolta = ganhas ? ((ganhas - 1) % ENGASTES) + 1 : 0;
 const corteDa = (v: number) => CORTES[v % CORTES.length], matiz = (v: number, i: number) => `hsl(${(205 + v * 53 + i * 9) % 360} ${78 + (v % 3) * 7}% ${58 + (v % 2) * 6}%)`;
 return <span ref={referenciaMovimento} className="emblema-nivel" data-tier={tier} data-marca-original={comMarca} data-animado={movimentoAtivo} style={estilo} role="img" aria-label={rotulo || `Nível ${nivel}`}>
  <svg viewBox="0 0 160 160" fill="none" aria-hidden="true" focusable="false">
   <defs>
    <linearGradient id={`${id}-metal`} x1="28" y1="22" x2="131" y2="139" gradientUnits="userSpaceOnUse"><stop stopColor="#fdfbff"/><stop offset=".22" stopColor={cor}/><stop offset=".48" stopColor={apoio}/><stop offset=".62" stopColor="#fff"/><stop offset=".78" stopColor={cor}/><stop offset="1" stopColor={apoio}/></linearGradient>
    <linearGradient id={`${id}-cristal`} x1="55" y1="25" x2="108" y2="132" gradientUnits="userSpaceOnUse"><stop stopColor={cor}/><stop offset=".45" stopColor={apoio}/><stop offset="1" stopColor={tier >= 5 ? '#3a1550' : '#17142f'}/></linearGradient>
    <linearGradient id={`${id}-prisma`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#7fd8ff"/><stop offset=".35" stopColor="#b99bff"/><stop offset=".65" stopColor="#ff9ccb"/><stop offset="1" stopColor="#ffe0a0"/></linearGradient>
    <clipPath id={`${id}-recorte`}><path d={contornoEm(CORPOS[tier], C, .88)}/></clipPath>
    {detalhado && <><DefinirGema id={`${id}-gema`} corte={corteDa(volta)}/>{volta > 0 && <DefinirGema id={`${id}-antes`} corte={corteDa(volta - 1)}/>}</>}
   </defs>
   {tier >= 6 && detalhado && <g className="nivel-raios">{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M78.5 26L${i % 2 ? '80 -4' : '80 6'}L81.5 26Z`} fill={`url(#${id}-prisma)`} fillOpacity={i % 2 ? .75 : .4} transform={`rotate(${i * 30 + 15} 80 80)`}/>)}</g>}
   {lascas.length > 0 && <g className="nivel-lascas">{lascas.map((l, i) => { const [claro, escuro] = lasca(l); return <g key={i} className="nivel-lasca" style={{ '--i': i } as CSSProperties}>
    <path d={claro.d} fill={i % 4 < 2 ? cor : apoio}/><path d={escuro.d} fill={i % 4 < 2 ? apoio : cor}/><Facetas lista={[claro, escuro]}/></g>; })}</g>}
   <g className="nivel-casco">
    <path d={contornoEm(CORPOS[tier], C, 1.06)} fill={metal}/><Facetas lista={CORPO_BISEL[tier]} forca={.95}/>
    <path d={contornoEm(CORPOS[tier], C, .88)} fill={`url(#${id}-cristal)`}/>
    <Facetas lista={CORPO_FACETAS[tier]} classe="nivel-facetas" forca={.8}/>
    <g clipPath={`url(#${id}-recorte)`}><path className="nivel-reflexo" d="m-20 10 24-10 99 160-24 10Z" fill="#fff" fillOpacity=".28"/>
     {tier >= 3 && <path className="nivel-refracao" d="M30 118 80 62l58 40-58 12Z" fill={`url(#${id}-prisma)`} fillOpacity={.16 + tier * .03}/>}</g>
   </g>
   {tier >= 4 && <g className="nivel-coroa">{COROA.map(([a, b, c, d, e, f], i) => <g key={i}><path d={`M${a} ${b}L${c} ${d}L${e} ${f}Z`} fill={metal}/><path d={`M${c} ${d}L${e} ${f}L${(a + e) / 2} ${(b + f) / 2}Z`} fill="#0a0518" fillOpacity=".35"/></g>)}
    <path d="m54 42 26-6 26 6-3 7-23-5-23 5Z" fill={metal} stroke="#fff" strokeOpacity=".35" strokeWidth=".6"/>
    {detalhado && [[48, 17, .3], [80, 7, .42], [112, 17, .3]].map(([x, y, e], i) => <use key={i} href={`#${id}-gema`} style={{ color: i === 1 ? '#ff8fbe' : cor }} transform={`translate(${x} ${y}) scale(${e})`}/>)}</g>}
   {tier >= 8 && <path className="nivel-infinito" d="M80 80C50 28 4 40 4 80s46 52 76 0 76-40 76 0-46 52-76 0Z" stroke={`url(#${id}-prisma)`} strokeWidth="3" strokeLinecap="round" pathLength="100"/>}
   <path d={comMarca ? 'M57 112h46l7 10-7 10H57l-7-10Z' : contornoEm(CORPOS[tier], C, .5)} fill="#0b0819" fillOpacity={comMarca ? .86 : .62} stroke={metal} strokeWidth="1.5"/>
   <text x="80" y={comMarca ? 129.5 : 91.5} textAnchor="middle" fill="#fff" fontFamily="var(--mono),monospace" fontWeight="700" fontSize={(comMarca ? 20 : detalhado ? 32 : 42) * Math.min(1, (comMarca ? 3 : 2.3) / String(nivel).length)}>{nivel}</text>
   {detalhado && <g className="nivel-joias">{Array.from({ length: ENGASTES }, (_, i) => {
    const cheia = i < naVolta, usa = cheia ? volta : volta - 1, nova = i === naVolta - 1, a = (i * 30 * Math.PI) / 180 - Math.PI / 2, x = 80 + Math.cos(a) * raio, y = 80 + Math.sin(a) * raio;
    if (usa < 0) return null;
    return <g key={i} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${i * 30})`}><g className={nova ? 'nivel-joia nivel-joia-nova' : 'nivel-joia'} style={{ '--i': i } as CSSProperties}>
     <path d="M-5 3.5-3.2 8h6.400L5 3.5 2.6 5.800h-5.200Z" fill={metal}/><use href={`#${id}-${cheia ? 'gema' : 'antes'}`} transform={`scale(${nova ? .82 : .68})`} style={{ color: matiz(usa, i) }}/></g></g>;
   })}</g>}
   {tier >= 2 && detalhado && <g className="nivel-centelhas" fill="#fff">{Array.from({ length: Math.min(8, tier + 1) }, (_, i) => { const a = i * 2.4, r = 40 + (i * 13) % 34; return <path key={i} style={{ '--i': i } as CSSProperties} d="M0-5l1.1 3.900L5 0 1.1 1.1 0 5-1.1 1.1-5 0-1.1-1.100Z" transform={`translate(${(80 + Math.cos(a) * r).toFixed(1)} ${(80 + Math.sin(a) * r).toFixed(1)}) scale(${.6 + (i % 3) * .25})`}/>; })}</g>}
  </svg>
  {comMarca&&<span className="nivel-marca" aria-hidden="true"><MarcaAnimada tamanho={Math.round(tamanho*.4)} destaque={tier>=2} animado={movimentoAtivo}/></span>}
 </span>;
}

/** Nome da faixa. "Infinito", a única sem limite, ganha letreiro próprio. */
export function NomeNivel({ nivel }: { nivel: number }) {
 const { nome } = perfilNivel(nivel);
 return nome === 'Infinito' ? <PalavraInfinito/> : <>{nome}</>;
}
export function PalavraInfinito() {
 return <span className="palavra-infinito"><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M24 12C17 2 4 3 4 12s13 10 20 0 20-9 20 0-13 10-20 0Z" pathLength="100"/></svg><b>Infinito</b></span>;
}
