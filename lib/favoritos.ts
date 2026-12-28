'use client';
import { useSyncExternalStore } from 'react';
import { requisicaoSocial } from './social-cliente';

/** Um só conjunto de favoritos para todos os corações da tela. */
let usuario = '', ids: ReadonlySet<string> = new Set();
const VAZIO: ReadonlySet<string> = new Set(), ouvintes = new Set<() => void>();
const mudar = (novo: ReadonlySet<string>) => { ids = novo; ouvintes.forEach(o => o()); };
export function definirUsuarioFavoritos(id: string) {
 if (id === usuario) return;
 usuario = id; mudar(VAZIO);
 if (id) void requisicaoSocial<{ favoritos: string[] }>({ acao: 'colecoes' }).then(r => { if (usuario === id) mudar(new Set(r.favoritos)); }).catch(() => {});
}
export const temConta = () => !!usuario;
export const useFavoritos = () => useSyncExternalStore(o => { ouvintes.add(o); return () => { ouvintes.delete(o); }; }, () => ids, () => VAZIO);
export async function alternarFavorito(tituloId: string) {
 const antes = ids, novo = new Set(ids), favorito = !novo.has(tituloId);
 if (favorito) novo.add(tituloId); else novo.delete(tituloId);
 mudar(novo);
 try { await requisicaoSocial(null, { acao: 'favoritar', tituloId, favorito }); window.dispatchEvent(new Event('yokira:pontos')); return favorito; } catch (e) { mudar(antes); throw e; }
}
/** Pede para o portal avisar ou levar ao login, sem passar funções por todos os cartões. */
export const avisarPortal = (texto: string, entrar = false) => window.dispatchEvent(new CustomEvent('yokira:aviso', { detail: { texto, entrar } }));
export const exigirConta = () => { if (temConta()) return true; avisarPortal('Entre para continuar.', true); return false; };
export const mensagemErro = (e: unknown) => e instanceof Error ? e.message : 'Não foi possível concluir agora.';
