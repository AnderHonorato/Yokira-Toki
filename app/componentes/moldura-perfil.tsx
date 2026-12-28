import { bisel, caminho, contornos, contornoEm, facetar, gemas, poligono, type Corte, type Ponto } from '@/lib/lapidacao';
import { Facetas } from './gema';
import './moldura-perfil.css';

type Modelo = { lados: number; metal: [string, string, string]; gema: Corte; cor: string; apoio: string; gemas: number; lascas?: number; coroa?: boolean; asas?: boolean; orbita?: number };
const ACO: Modelo['metal'] = ['#eef4ff', '#7f91b3', '#2b3650'], OURO: Modelo['metal'] = ['#fff3c4', '#dda63a', '#6b3f0c'], ROSA: Modelo['metal'] = ['#ffe6ee', '#dd86a6', '#5e2743'];
const NOITE: Modelo['metal'] = ['#cfc4ff', '#5a48a8', '#1a1240'], GELO: Modelo['metal'] = ['#f2ffff', '#7fd3e6', '#1d5470'], BRASA: Modelo['metal'] = ['#ffe0b8', '#d8582c', '#4a0f12'], ESMERALDA: Modelo['metal'] = ['#e5ffe9', '#4fbf8c', '#0f4a3a'];
/** Cada moldura soma peças à anterior: metal, gemas, lascas de cristal, coroa, asas e gemas em órbita. */
export const MOLDURAS: Record<string, Modelo> = {
 essencial: { lados: 8, metal: ACO, gema: 'brilhante', cor: '#8fb6ff', apoio: '#4f8bff', gemas: 1 },
 cristal: { lados: 8, metal: GELO, gema: 'marquise', cor: '#8ef0ff', apoio: '#4fb8ff', gemas: 4 },
 prisma: { lados: 6, metal: ACO, gema: 'trilhante', cor: '#c59bff', apoio: '#5fd8ff', gemas: 3, lascas: 6 },
 vinculo: { lados: 12, metal: ROSA, gema: 'coracao', cor: '#ff7fb2', apoio: '#ffc2d9', gemas: 4 },
 ametista: { lados: 10, metal: NOITE, gema: 'gota', cor: '#c78bff', apoio: '#7a5cff', gemas: 5, lascas: 5 },
 soberana: { lados: 8, metal: OURO, gema: 'esmeralda', cor: '#5fe3a8', apoio: '#ffd479', gemas: 4, coroa: true },
 dragao: { lados: 7, metal: BRASA, gema: 'marquise', cor: '#ff6a4d', apoio: '#ffb45e', gemas: 7, lascas: 14 },
 eterna: { lados: 12, metal: OURO, gema: 'princesa', cor: '#8fb6ff', apoio: '#fff0b8', gemas: 6, coroa: true, asas: true },
 jade: { lados: 9, metal: ESMERALDA, gema: 'estrela', cor: '#aaffcf', apoio: '#4fdc9c', gemas: 9, lascas: 9, asas: true },
 infinita: { lados: 16, metal: NOITE, gema: 'estrela', cor: '#ffd9f4', apoio: '#ff9be0', gemas: 8, lascas: 16, coroa: true, asas: true, orbita: 6 },
};
const C: Ponto = [0, 0], FORA = 57, DENTRO = 46;
const giroDe = (lados: number) => (lados % 2 ? 0 : Math.PI / lados);
/** Recorte do retrato com o mesmo corte da moldura, em porcentagem da caixa. */
export function recorteMoldura(id: string) {
 const { lados } = MOLDURAS[id] || MOLDURAS.essencial;
 return `polygon(${poligono(lados, DENTRO + 1, giroDe(lados)).map(([x, y]) => `${(50 + x * .877).toFixed(1)}% ${(50 + y * .877).toFixed(1)}%`).join(',')})`;
}
const pena = (i: number): Ponto[] => { const c = 30 + i * 9, a = 12 - i * 2.4; return [[0, 0], [c * .45, -a * .75], [c, -a * .2], [c * .6, a * .4]]; };
function Pedra({ corte, x, y, giro, escala }: { corte: Corte; x: number; y: number; giro: number; escala: number }) {
 return <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${giro.toFixed(0)}) scale(${escala})`}><path d={caminho(contornos[corte])} fill="currentColor" stroke="#0a0718" strokeWidth="1.4"/><Facetas lista={gemas[corte]} forca={1.2}/></g>;
}
export function MolduraPerfil({ id }: { id: string }) {
 const chave = MOLDURAS[id] ? id : 'essencial', m = MOLDURAS[chave], giro = giroDe(m.lados), aro = poligono(m.lados, FORA, giro), uid = `mp-${chave}`;
 const em = (n: number, r: number, desvio = 0) => Array.from({ length: n }, (_, i) => { const g = -90 + desvio + i * 360 / n, a = g * Math.PI / 180; return { x: Math.cos(a) * r, y: Math.sin(a) * r, g: g + 90 }; });
 const lasca = poligono(4, 1).map((_, i) => ([[0, -15], [4.4, 0], [0, 7], [-4.4, 0]] as Ponto[])[i]);
 return <svg className="moldura-perfil" data-moldura={chave} viewBox="-84 -84 168 168" aria-hidden="true" style={{ color: m.cor }}>
  <defs><linearGradient id={`${uid}-m`} x1="0" y1="0" x2="1" y2="1"><stop stopColor={m.metal[0]}/><stop offset=".32" stopColor={m.metal[1]}/><stop offset=".55" stopColor={m.metal[2]}/><stop offset=".78" stopColor={m.metal[1]}/><stop offset="1" stopColor={m.metal[0]}/></linearGradient>
   <linearGradient id={`${uid}-c`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fff"/><stop offset=".35" stopColor={m.cor}/><stop offset="1" stopColor={m.apoio}/></linearGradient>
   <linearGradient id={`${uid}-b`} x1="0" x2="1"><stop offset=".35" stopColor="#fff" stopOpacity="0"/><stop offset=".5" stopColor="#fff" stopOpacity=".9"/><stop offset=".65" stopColor="#fff" stopOpacity="0"/></linearGradient>
   <clipPath id={`${uid}-r`}><path clipRule="evenodd" d={caminho(aro) + contornoEm(aro, C, DENTRO / FORA)}/></clipPath></defs>
  {m.asas && [1, -1].map(l => <g key={l} transform={`translate(${l * 44} 14) scale(${l} 1)`}><g className="mp-asa">{[2, 1, 0].map(i => <g key={i} transform={`rotate(${-38 + i * 24})`}><path d={caminho(pena(i))} fill={`url(#${uid}-c)`} stroke={m.metal[2]} strokeWidth=".8"/><Facetas lista={facetar(pena(i), [18, -2], [1, .5])}/></g>)}</g></g>)}
  {m.lascas && <g className="mp-lascas">{em(m.lascas, 60, 180 / m.lascas).map((p, i) => <g key={i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.g.toFixed(0)}) scale(${i % 2 ? .72 : 1})`}><path d={caminho(lasca)} fill={`url(#${uid}-c)`}/><Facetas lista={facetar(lasca, [0, -2], [1, .45])}/></g>)}</g>}
  <path fillRule="evenodd" d={caminho(aro) + contornoEm(aro, C, DENTRO / FORA)} fill={`url(#${uid}-m)`} stroke={m.metal[2]} strokeWidth="1"/>
  <Facetas lista={bisel(aro, C, 1, .91)} forca={1.1}/><Facetas lista={bisel(aro, C, .88, DENTRO / FORA)} forca={.9}/>
  <path d={contornoEm(aro, C, .895)} fill="none" stroke={m.cor} strokeWidth="1.1" strokeOpacity=".9"/>
  <g clipPath={`url(#${uid}-r)`}><rect className="mp-brilho" x="-84" y="-84" width="168" height="168" fill={`url(#${uid}-b)`}/></g>
  {em(m.gemas, m.lados === 8 && m.gemas === 4 ? 52 : 52, m.coroa ? 360 / m.gemas / 2 : 0).map((p, i) => <g key={i} className="mp-gema" style={{ animationDelay: `${i * -.55}s` }}><Pedra corte={m.gema} x={p.x} y={p.y} giro={p.g} escala={m.gemas > 6 ? .5 : .66}/></g>)}
  {m.coroa && <g transform="translate(0 -56)"><path d="M-19 5L-22 -13L-11 -5L0 -21L11 -5L22 -13L19 5Q0 11 -19 5Z" fill={`url(#${uid}-m)`} stroke={m.metal[2]} strokeWidth="1"/><path d="M-19 5L-11 -5L0 -21L0 8Q-10 8 -19 5Z" fill="#fff" fillOpacity=".22"/><path d="M-17 2Q0 7 17 2" fill="none" stroke={m.metal[0]} strokeWidth="1.2"/>
   <Pedra corte="gota" x={0} y={-5} giro={0} escala={.6}/><Pedra corte="brilhante" x={-13} y={0} giro={0} escala={.28}/><Pedra corte="brilhante" x={13} y={0} giro={0} escala={.28}/></g>}
  {m.orbita && <g className="mp-orbita">{em(m.orbita, 74).map((p, i) => <Pedra key={i} corte={i % 2 ? 'marquise' : 'estrela'} x={p.x} y={p.y} giro={p.g} escala={.36}/>)}</g>}
 </svg>;
}
