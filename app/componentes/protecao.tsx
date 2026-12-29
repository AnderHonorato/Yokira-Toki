'use client';
import { useEffect } from 'react';
import './protecao.css';

const LIVRE = 'input,textarea,select,[contenteditable=true],[data-copiavel],.administracao-area';
const livre = (alvo: EventTarget | null) => alvo instanceof Element && !!alvo.closest(LIVRE);
/** Copiar só pelos botões do próprio site. Campos de digitação e a área da equipe seguem normais, e o menu dos links continua, para abrir em nova aba. */
export default function Protecao() {
 useEffect(() => {
  const barrar = (e: Event) => { if (livre(e.target) || (e.type === 'contextmenu' && e.target instanceof Element && e.target.closest('a[href]'))) return; e.preventDefault(); };
  const teclas = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && ['s', 'u', 'a'].includes(e.key.toLowerCase()) && !livre(e.target)) e.preventDefault(); };
  const eventos = ['copy', 'cut', 'contextmenu', 'dragstart'] as const;
  for (const nome of eventos) document.addEventListener(nome, barrar);
  document.addEventListener('keydown', teclas);
  return () => { for (const nome of eventos) document.removeEventListener(nome, barrar); document.removeEventListener('keydown', teclas); };
 }, []);
 return null;
}
