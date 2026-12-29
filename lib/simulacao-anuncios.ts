'use client';
import { useSyncExternalStore } from 'react';

/** Só vale no navegador do administrador: visitantes nunca veem a simulação. */
export type Simulacao = { anuncios: boolean; bloqueador: 'desligado' | 'detectar' | 'mostrar' };
const CHAVE = 'yokira-simulacao-anuncios';
const EVENTO = 'yokira:simulacao';
const PADRAO: Simulacao = { anuncios: false, bloqueador: 'desligado' };
let bruto: string | null = null;
let atual = PADRAO;

function ler(): Simulacao {
  let texto: string | null = null;
  try { texto = localStorage.getItem(CHAVE); } catch { /* Armazenamento indisponível. */ }
  if (texto === bruto) return atual;
  bruto = texto;
  try {
    const v = JSON.parse(texto || '{}') as Partial<Simulacao>;
    atual = { anuncios: v.anuncios === true, bloqueador: v.bloqueador === 'detectar' || v.bloqueador === 'mostrar' ? v.bloqueador : 'desligado' };
  } catch { atual = PADRAO; }
  return atual;
}
function assinar(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  window.addEventListener('storage', avisar);
  return () => { window.removeEventListener(EVENTO, avisar); window.removeEventListener('storage', avisar); };
}
export function salvarSimulacao(nova: Simulacao) {
  try { localStorage.setItem(CHAVE, JSON.stringify(nova)); } catch { /* Armazenamento indisponível. */ }
  window.dispatchEvent(new Event(EVENTO));
}
export function useSimulacao(): Simulacao { return useSyncExternalStore(assinar, ler, () => PADRAO); }
