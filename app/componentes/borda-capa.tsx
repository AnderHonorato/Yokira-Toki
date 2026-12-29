import type { CSSProperties } from 'react';
import './borda-capa.css';

/** Borda de joia em volta da capa. A arte tem cantos fixos e lados que esticam com a largura. A do plano envolve o cartão inteiro, com luzes por dentro e o canto arranhado. */
export function BordaCapa({ id, canto = 44 }: { id?: string; canto?: number }) {
 if (!id || id === 'nenhuma') return null;
 const veneno = id === 'yokira';
 return <span className="borda-capa" data-veneno={veneno || undefined} aria-hidden="true" style={{ '--b-arte': `url(/emblemas/borda-${id}.webp)`, '--b-canto': `${canto}px` } as CSSProperties}><i/>{veneno && <><b/><span className="borda-escorre"/><span className="borda-escorre borda-escorre-luz"/>{canto > 30 && <span className="borda-garras"><img src="/emblemas/garras.webp" alt="" decoding="async"/></span>}</>}</span>;
}
