import './selo-yokira.css';

/** Emblema YKA em miniatura: marca quem está com o plano Yokira valendo. */
export function SeloYokira({ tamanho = 34 }: { tamanho?: number }) {
 return <span className="selo-yokira" role="img" aria-label="Plano Yokira" title="Plano Yokira" style={{ width: tamanho, height: tamanho }}><img src={`/marca/emblema-${tamanho > 32 ? 180 : 64}.png`} alt="" decoding="async"/><i aria-hidden="true"/></span>;
}
