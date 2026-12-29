import { useId } from 'react';
import './luz.css';

/** Chama viva: três camadas que dançam em tempos diferentes, com brilho e fagulhas. */
export function Chama({ tamanho = 22 }: { tamanho?: number }) {
 const id = 'chama' + useId().replace(/[^\w]/g, '');
 return <span className="chama" style={{ width: tamanho, height: tamanho * 1.25 }} aria-hidden="true"><i/><svg viewBox="0 0 24 30">
  <defs><linearGradient id={id + 'a'} x1="0" y1="1" x2="0" y2="0"><stop stopColor="#ff4d2e"/><stop offset=".55" stopColor="#ff8a2b"/><stop offset="1" stopColor="#ffc44d"/></linearGradient><linearGradient id={id + 'b'} x1="0" y1="1" x2="0" y2="0"><stop stopColor="#ff9a2e"/><stop offset="1" stopColor="#ffe27a"/></linearGradient></defs>
  <path className="chama-fora" fill={`url(#${id}a)`} d="M12.6 1c.7 4.2-1.5 6.4-3.700 8.800C6.500 12.400 4 15 4 19.200 4 24.600 7.600 29 12 29s8-4.300 8-9.600c0-3.500-1.600-5.900-3.200-8-.4 1.700-1.200 2.800-2.500 3.500C15.200 9.800 15.600 4.800 12.600 1z"/>
  <path className="chama-meio" fill={`url(#${id}b)`} d="M12.400 12.500c.3 2.600-1.200 3.900-2.500 5.400-1.200 1.400-2.100 2.700-2.100 4.900C7.800 26.300 9.700 29 12 29s4.300-2.500 4.300-5.900c0-2-.8-3.500-1.700-4.700-.3.900-.8 1.500-1.400 1.900.4-2.700.4-5.600-.8-7.800z"/>
  <path className="chama-dentro" fill="#fff6d0" d="M12 20.500c.2 1.500-1.900 2.700-1.900 5 0 2 .8 3.500 1.900 3.500s2-1.500 2-3.400c0-2.200-1.700-3.200-2-5.100z"/>
  <circle className="fagulha" cx="8" cy="9" r=".8"/><circle className="fagulha" cx="16.500" cy="7" r=".65"/><circle className="fagulha" cx="12" cy="4" r=".55"/>
 </svg></span>;
}
