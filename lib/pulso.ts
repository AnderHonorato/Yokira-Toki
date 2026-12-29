'use client';
import { useSyncExternalStore } from 'react';

/** Uma consulta só para manter a página em dia. Todo mundo que precisa saber de novidade escuta daqui. */
export type Pulso = { chat: number; privadas?: number; sino?: string } & Record<string, unknown>;
const EVENTO = 'yokira:pulso', VISTO = 'yokira-chat-visto', RITMO = 45_000;
let atual: Pulso | null = null, ultima = 0, pedindo = false, versao = () => 0;
const visto = () => { try { const v = Number(localStorage.getItem(VISTO)); if (v) return v; localStorage.setItem(VISTO, String(Date.now())); } catch { /* Sem armazenamento, conta a partir de agora. */ } return Date.now(); };
const avisar = () => window.dispatchEvent(new Event(EVENTO));
export async function pedirPulso(minimo = 4000) {
 if (pedindo || Date.now() - ultima < minimo) return;
 pedindo = true; ultima = Date.now();
 try { const r = await fetch(`/api/yokira?acao=pulso&v=${versao()}&chat=${visto()}`, { cache: 'no-store' }); if (r.ok) { atual = await r.json() as Pulso; avisar(); } } catch { /* O último estado confirmado continua valendo. */ } finally { pedindo = false; }
}
export function ligarPulso(lerVersao: () => number) {
 versao = lerVersao; ultima = 0;
 const visivel = () => { if (document.visibilityState === 'visible') void pedirPulso(); };
 void pedirPulso(0);
 const perto = setInterval(() => { if (document.visibilityState === 'visible') void pedirPulso(); }, RITMO);
 // Em outra aba, só confere de vez em quando, e apenas para quem quer ser avisado pelo aparelho.
 const longe = setInterval(() => { if (document.visibilityState === 'hidden' && typeof Notification !== 'undefined' && Notification.permission === 'granted') void pedirPulso(); }, 240_000);
 window.addEventListener('focus', visivel); document.addEventListener('visibilitychange', visivel);
 return () => { clearInterval(perto); clearInterval(longe); window.removeEventListener('focus', visivel); document.removeEventListener('visibilitychange', visivel); };
}
export const assinarPulso = (f: () => void) => { window.addEventListener(EVENTO, f); return () => window.removeEventListener(EVENTO, f); };
export const lerPulso = () => atual;
export const usePulso = () => useSyncExternalStore(assinarPulso, lerPulso, () => null);
export function chatVisto(em: number) { try { if (em <= Number(localStorage.getItem(VISTO) || 0)) return; localStorage.setItem(VISTO, String(em)); } catch { /* Vale só nesta visita. */ } if (atual?.chat) { atual = { ...atual, chat: 0 }; avisar(); } }
export function privadasLidas(quantas: number) { if (quantas && atual?.privadas) { atual = { ...atual, privadas: Math.max(0, atual.privadas - quantas) }; avisar(); } }
/** Abre a conversa com um amigo: ao lado do site no computador, em página no celular. */
export const conversarCom = (handle: string) => window.dispatchEvent(new CustomEvent('yokira:conversar', { detail: handle }));
