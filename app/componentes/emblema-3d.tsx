'use client';
import type { CSSProperties, ReactNode } from 'react';
import { useMovimentoVisivel } from './movimento-visivel';
import './emblema-3d.css';

type Props = { arquivo: string; asas: boolean; tamanho: number; animado: boolean; cor: string; brilho?: number; rotulo?: string; classe?: string; dados?: Record<string, string | number | boolean | undefined>; children?: ReactNode };
/**
 * Emblema modelado em 3D e entregue em camadas: as asas (ou caudas) ficam atrás e balançam,
 * o corpo flutua e um reflexo percorre só o metal. Abaixo de 64 px usa a versão achatada, bem mais leve.
 */
export default function Emblema3D({ arquivo, asas, tamanho, animado, cor, brilho = .5, rotulo, classe = '', dados, children }: Props) {
 const { referencia, ativo } = useMovimentoVisivel<HTMLSpanElement>(animado), leve = tamanho < 64, base = `/emblemas/${arquivo}`;
 return <span ref={referencia} className={`emblema-3d ${classe}`} data-animado={ativo} data-leve={leve} data-grande={tamanho >= 120} {...dados}
  style={{ '--e-cor': cor, '--e-tam': `${tamanho}px`, '--e-brilho': brilho } as CSSProperties} role={rotulo ? 'img' : undefined} aria-label={rotulo} aria-hidden={!rotulo || undefined}>
  {!leve && <span className="e3-aura"/>}
  {leve ? <img className="e3-camada" src={`${base}-p.webp`} alt="" width={tamanho} height={tamanho} loading="lazy" decoding="async"/> : <>
   {asas && <><img className="e3-camada e3-asa e3-esq" src={`${base}-a.webp`} alt="" decoding="async"/><img className="e3-camada e3-asa e3-dir" src={`${base}-a.webp`} alt="" decoding="async"/></>}
   <span className="e3-corpo"><img className="e3-camada" src={`${base}-c.webp`} alt="" decoding="async"/><i className="e3-reflexo" style={{ maskImage: `url(${base}-c.webp)`, WebkitMaskImage: `url(${base}-c.webp)` }}/>{children}</span>
   {ativo && <span className="e3-centelhas">{[0, 1, 2, 3, 4].map(i => <i key={i} style={{ '--i': i } as CSSProperties}/>)}</span>}
  </>}
  {leve && children}
 </span>;
}
