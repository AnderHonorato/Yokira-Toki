import type { CSSProperties } from 'react';
import './borda-capa.css';

/** Borda de joia em volta da capa. A arte tem cantos fixos e lados que esticam com a largura. */
export function BordaCapa({ id, canto = 44 }: { id?: string; canto?: number }) {
 if (!id || id === 'nenhuma') return null;
 return <span className="borda-capa" aria-hidden="true" style={{ '--b-arte': `url(/emblemas/borda-${id}.webp)`, '--b-canto': `${canto}px` } as CSSProperties}><i/></span>;
}
