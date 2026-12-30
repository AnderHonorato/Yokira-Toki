import { useSyncExternalStore } from 'react';

/** Ajustes de tela e acessibilidade. São da pessoa, guardados só neste aparelho. */
export type Estilo = 'yokira' | 'cinema';
export type EscolhaFesta = 'auto' | 'natal' | 'anonovo' | 'verao' | 'nenhuma';
export type Festa = 'natal' | 'anonovo' | 'verao' | '';
export type Tela = { estilo: Estilo; festa: EscolhaFesta; largura: 'auto' | 'junto' | 'cheia'; tamanho: 90 | 100 | 110 | 125; contraste: boolean; calma: boolean; luz: boolean; vidro: boolean; pet: boolean };
export const TELA_PADRAO: Tela = { estilo: 'yokira', festa: 'auto', largura: 'auto', tamanho: 100, contraste: false, calma: false, luz: true, vidro: true, pet: true };
export const TAMANHOS = [90, 100, 110, 125] as const;
const CHAVE = 'yokira-tela', EVENTO = 'yokira:tela';
let bruto: string | null = null, atual = TELA_PADRAO;
export function normalizarTela(v: unknown): Tela {
 const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
 return { estilo: o.estilo === 'cinema' ? 'cinema' : 'yokira', festa: o.festa === 'natal' || o.festa === 'anonovo' || o.festa === 'verao' || o.festa === 'nenhuma' ? o.festa : 'auto', largura: o.largura === 'junto' || o.largura === 'cheia' ? o.largura : 'auto', tamanho: TAMANHOS.find(t => t === o.tamanho) || 100, contraste: o.contraste === true, calma: o.calma === true, luz: o.luz !== false, vidro: o.vidro !== false, pet: o.pet !== false };
}
/** No automático, a data do aparelho decide: Natal em dezembro, Ano Novo na virada, Festival de Verão no resto de janeiro. */
export function festaDe(escolha: EscolhaFesta, hoje = new Date()): Festa {
 if (escolha !== 'auto') return escolha === 'nenhuma' ? '' : escolha;
 const m = hoje.getMonth(), d = hoje.getDate();
 return m === 11 ? d <= 26 ? 'natal' : 'anonovo' : m === 0 ? d <= 6 ? 'anonovo' : 'verao' : '';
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
 d.estilo = t.estilo; d.festa = festaDe(t.festa);
 d.largura = t.largura; d.tamanho = String(t.tamanho); d.contraste = t.contraste ? 'alto' : ''; d.calma = t.calma ? 'sim' : ''; d.luz = t.luz ? '' : 'nao'; d.vidro = t.vidro ? '' : 'nao';
}
