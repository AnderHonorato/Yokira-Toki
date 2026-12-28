import { useSyncExternalStore } from 'react';

/** Ajustes de tela e acessibilidade. São da pessoa, guardados só neste aparelho. */
export type Tela = { largura: 'auto' | 'junto' | 'cheia'; tamanho: 90 | 100 | 110 | 125; contraste: boolean; calma: boolean; luz: boolean };
export const TELA_PADRAO: Tela = { largura: 'auto', tamanho: 100, contraste: false, calma: false, luz: true };
export const TAMANHOS = [90, 100, 110, 125] as const;
const CHAVE = 'yokira-tela', EVENTO = 'yokira:tela';
let bruto: string | null = null, atual = TELA_PADRAO;
export function normalizarTela(v: unknown): Tela {
 const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
 return { largura: o.largura === 'junto' || o.largura === 'cheia' ? o.largura : 'auto', tamanho: TAMANHOS.find(t => t === o.tamanho) || 100, contraste: o.contraste === true, calma: o.calma === true, luz: o.luz !== false };
}
function ler() {
 let texto: string | null = null; try { texto = localStorage.getItem(CHAVE); } catch { return atual; }
 if (texto !== bruto) { bruto = texto; try { atual = normalizarTela(JSON.parse(texto || '{}')); } catch { atual = TELA_PADRAO; } }
 return atual;
}
const assinar = (f: () => void) => { addEventListener(EVENTO, f); addEventListener('storage', f); return () => { removeEventListener(EVENTO, f); removeEventListener('storage', f); }; };
export const useTela = () => useSyncExternalStore(assinar, ler, () => TELA_PADRAO);
export function ajustarTela(mudanca: Partial<Tela>) {
 const nova = normalizarTela({ ...ler(), ...mudanca });
 try { localStorage.setItem(CHAVE, JSON.stringify(nova)); } catch { atual = nova; }
 dispatchEvent(new Event(EVENTO));
}
export function aplicarTela(t: Tela) {
 const d = document.documentElement.dataset;
 d.largura = t.largura; d.tamanho = String(t.tamanho); d.contraste = t.contraste ? 'alto' : ''; d.calma = t.calma ? 'sim' : ''; d.luz = t.luz ? '' : 'nao';
}
