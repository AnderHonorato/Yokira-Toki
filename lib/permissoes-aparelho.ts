'use client';
import { useSyncExternalStore } from 'react';
/** Câmera e notificações: pedidas juntas na primeira visita e, se recusadas, só quando a pessoa usar o recurso. */
export type SituacaoPermissao = 'permitido' | 'negado' | 'pedir' | 'indisponivel';
export type Permissoes = { camera: SituacaoPermissao; avisos: SituacaoPermissao; /** A janela da primeira visita já foi respondida. */ respondida: boolean };
const CHAVE = 'yokira-permissoes', EVENTO = 'yokira:permissoes';
let atual: Permissoes | null = null;
const avisos = (): SituacaoPermissao => typeof Notification === 'undefined' ? 'indisponivel' : ({ granted: 'permitido', denied: 'negado', default: 'pedir' } as const)[Notification.permission];
const respondida = () => { try { return !!localStorage.getItem(CHAVE); } catch { return false; } };
const mudar = (n: Partial<Permissoes>) => { atual = { ...ler(), ...n }; window.dispatchEvent(new Event(EVENTO)); };
function ler(): Permissoes {
 if (atual) return atual;
 atual = { camera: navigator.mediaDevices ? 'pedir' : 'indisponivel', avisos: avisos(), respondida: respondida() };
 void navigator.permissions?.query({ name: 'camera' as PermissionName }).then(p => { const v = () => mudar({ camera: ({ granted: 'permitido', denied: 'negado', prompt: 'pedir' } as const)[p.state] }); v(); p.onchange = v; }).catch(() => {});
 return atual;
}
const assinar = (f: () => void) => { window.addEventListener(EVENTO, f); return () => window.removeEventListener(EVENTO, f); };
export const usePermissoes = () => useSyncExternalStore<Permissoes | null>(assinar, ler, () => null);
export function concluirPermissoes() { try { localStorage.setItem(CHAVE, '1'); } catch { /* Vale só nesta visita. */ } mudar({ respondida: true }); }
export async function pedirAvisos() { if (typeof Notification === 'undefined') return false; const r = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission; mudar({ avisos: avisos() }); return r === 'granted'; }
/** Só confirma o acesso: a câmera é desligada na mesma hora. */
export async function pedirCamera() {
 try { const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }); s.getTracks().forEach(t => t.stop()); mudar({ camera: 'permitido' }); return true; }
 catch (e) { mudar({ camera: (e as Error).name === 'NotFoundError' ? 'indisponivel' : 'negado' }); return false; }
}
/** Aviso do aparelho para quem está com o Yōkira aberto em outra aba. */
export async function avisarNoAparelho(titulo: string, corpo: string, destino = '/') {
 if (avisos() !== 'permitido' || document.visibilityState === 'visible') return;
 const opcoes = { body: corpo, icon: '/marca/app-192.png', badge: '/marca/app-192.png', tag: 'yokira', data: destino };
 try { const r = await navigator.serviceWorker?.getRegistration(); if (r) await r.showNotification(titulo, opcoes); else new Notification(titulo, opcoes).onclick = () => window.focus(); } catch { /* Alguns navegadores não aceitam fora do aplicativo instalado. */ }
}
