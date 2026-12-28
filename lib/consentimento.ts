'use client';
import { useSyncExternalStore } from 'react';
export type Consentimento = 'todos' | 'necessarios' | null;
const CHAVE = 'yokira-cookies', EVENTO = 'yokira:cookies';
let memoria: Consentimento = null;
export function lerConsentimento(): Consentimento { try { const v = localStorage.getItem(CHAVE); return v === 'todos' || v === 'necessarios' ? v : memoria; } catch { return memoria; } }
export function guardarConsentimento(v: Consentimento) { memoria = v; try { if (v) localStorage.setItem(CHAVE, v); else localStorage.removeItem(CHAVE); } catch { /* Vale só nesta visita. */ } window.dispatchEvent(new Event(EVENTO)); }
const ouvir = (f: () => void) => { window.addEventListener(EVENTO, f); window.addEventListener('storage', f); return () => { window.removeEventListener(EVENTO, f); window.removeEventListener('storage', f); }; };
/** `undefined` no servidor, para o aviso não piscar antes de ler a escolha. */
export const useConsentimento = () => useSyncExternalStore<Consentimento | undefined>(ouvir, lerConsentimento, () => undefined);
