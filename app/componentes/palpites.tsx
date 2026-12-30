'use client';
import './palpites.css';
/** O que pode ser, quando a pessoa descreve em vez de dizer o nome. */
export function PalpitesFora({ nomes, pedir }: { nomes: string[]; pedir: (nome: string) => void }) {
 if (!nomes.length) return null;
 return <div className="palpites"><p>Também pode ser, mas ainda não temos:</p><div>{nomes.map(n => <button type="button" key={n} className="button button-subtle" onClick={() => pedir(n)}>{n}</button>)}</div></div>;
}
