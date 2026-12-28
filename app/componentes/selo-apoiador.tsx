import { useId } from 'react';
import './selo-apoiador.css';

/** Coração lapidado de quem apoia o site: facetas claras em cima, sombra embaixo e uma luz que passa. */
export function SeloApoiador({ tamanho = 22 }: { tamanho?: number }) {
 const id = useId().replace(/:/g, '');
 return <span className="selo-apoiador" role="img" aria-label="Apoia o site" title="Apoia o site" style={{ width: tamanho, height: tamanho }}><svg viewBox="0 0 48 48" aria-hidden="true">
  <defs><linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffe3ef"/><stop offset=".45" stopColor="#ff7fb4"/><stop offset="1" stopColor="#ff7a3c"/></linearGradient><linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff3da"/><stop offset=".5" stopColor="#ffb679"/><stop offset="1" stopColor="#a13d2c"/></linearGradient><clipPath id={`${id}c`}><path d="M24 43 5 23C1 15 6 6 14 6c5 0 8 3 10 6 2-3 5-6 10-6 8 0 13 9 9 17Z"/></clipPath></defs>
  <path d="M24 46 3 24C-2 14 5 3 14 3c4 0 8 2 10 5 2-3 6-5 10-5 9 0 16 11 11 21Z" fill={`url(#${id}b)`}/><g clipPath={`url(#${id}c)`}><path d="M0 0h48v48H0Z" fill={`url(#${id}a)`}/><path d="m14 6 10 6-7 9L4 19Z" fill="#fff" opacity=".6"/><path d="m34 6-10 6 7 9 13-2Z" fill="#fff" opacity=".3"/><path d="m17 21 7-9 7 9-7 7Z" fill="#fff" opacity=".42"/><path d="m4 19 13 2 7 7v16Z" fill="#c2246c" opacity=".28"/><path d="m44 19-13 2-7 7v16Z" fill="#8f1d2c" opacity=".42"/><path className="selo-luz" d="M-16-4h9L9 52H0Z" fill="#fff" opacity=".7"/></g></svg></span>;
}
