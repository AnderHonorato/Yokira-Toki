'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export const FAIXAS_VAZIAS = Array<number>(100).fill(0);
export type Marcas = { aberturaInicio: number | null; aberturaFim: number | null; creditos: number | null };
type Extras = { calor: number[]; assistido: number; marcas: Marcas | null };
const INTERVALO = 30_000;
/** Conta só o tempo que passou de fato na tela e manda em pacotes; rever soma de novo. */
export function useCalor(episodioId: string | undefined, logado: boolean, aoVer?: () => void) {
 const [dados, setDados] = useState<Extras | null>(null), pacote = useRef(new Map<number, number>()), ultimo = useRef(-1), envio = useRef(0), visto = useRef(''), aoVerRef = useRef(aoVer);
 useEffect(() => { aoVerRef.current = aoVer; }, [aoVer]);
 const carregar = useCallback(async () => {
  if (!episodioId) return;
  try { const r = await fetch('/api/yokira?acao=episodio-extras&episodioId=' + encodeURIComponent(episodioId)); if (r.ok) setDados(await r.json() as Extras); } catch { /* A linha é um extra: sem rede, o vídeo segue. */ }
 }, [episodioId]);
 const enviar = useCallback((final = false) => {
  if (!episodioId || !logado || (!final && Date.now() - envio.current < INTERVALO)) return;
  let resta = 60; const faixas: [number, number][] = [];
  for (const [faixa, s] of pacote.current) { const inteiro = Math.min(resta, final ? Math.round(s) : Math.floor(s)); if (inteiro < 1) continue; faixas.push([faixa, inteiro]); resta -= inteiro; pacote.current.set(faixa, s - inteiro); }
  envio.current = Date.now(); if (!faixas.length) return;
  void fetch('/api/yokira', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'calor', episodioId, faixas }) }).then(() => { if (!final) void carregar(); }).catch(() => {});
 }, [episodioId, logado, carregar]);
 useEffect(() => {
  queueMicrotask(() => void carregar()); const guardado = pacote.current; guardado.clear(); ultimo.current = -1; envio.current = Date.now();
  const sair = () => enviar(true); window.addEventListener('pagehide', sair);
  return () => { window.removeEventListener('pagehide', sair); enviar(true); guardado.clear(); };
 }, [carregar, enviar]);
 const contar = useCallback((v: HTMLVideoElement, fim = false) => {
  if (!episodioId || !v.duration || !Number.isFinite(v.duration)) return;
  const passou = v.currentTime - ultimo.current; ultimo.current = v.currentTime;
  if (!v.seeking && passou > 0 && passou < 2) { const f = Math.min(99, Math.floor((v.currentTime / v.duration) * 100)); pacote.current.set(f, (pacote.current.get(f) || 0) + passou); }
  if (logado && visto.current !== episodioId && (fim || v.currentTime / v.duration > .9)) {
   visto.current = episodioId;
   void fetch('/api/yokira', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'episodio-visto', episodioId, visto: true }) }).then(() => aoVerRef.current?.()).catch(() => { visto.current = ''; });
  }
  enviar(fim);
 }, [episodioId, logado, enviar]);
 const setMarcas = useCallback((marcas: Marcas) => setDados(d => ({ calor: d?.calor || FAIXAS_VAZIAS, assistido: d?.assistido || 0, marcas })), []);
 return { calor: dados?.calor, assistido: dados?.assistido || 0, marcas: dados?.marcas || null, setMarcas, contar };
}
type Preferencias = { volume: number; mudo: boolean; velocidade: number; autoProximo: boolean; pularAbertura: boolean; preencher: boolean; repetir: boolean; legenda: number };
const PADRAO: Preferencias = { volume: 1, mudo: false, velocidade: 1, autoProximo: true, pularAbertura: false, preencher: false, repetir: false, legenda: 100 };
function ler(): Preferencias {
 try { const v = JSON.parse(localStorage.getItem('yokira-player') || '{}') as Record<string, unknown>;
  const n = (k: 'volume' | 'velocidade' | 'legenda', a: number, b: number) => typeof v[k] === 'number' && v[k] >= a && v[k] <= b ? v[k] : PADRAO[k], b = (k: 'mudo' | 'autoProximo' | 'pularAbertura' | 'preencher' | 'repetir') => typeof v[k] === 'boolean' ? v[k] : PADRAO[k];
  return { volume: n('volume', 0, 1), velocidade: n('velocidade', .5, 2), legenda: n('legenda', 70, 180), mudo: b('mudo'), autoProximo: b('autoProximo'), pularAbertura: b('pularAbertura'), preencher: b('preencher'), repetir: b('repetir') };
 } catch { return PADRAO; }
}
/** O player só monta no navegador, depois da busca dos episódios; por isso pode ler direto. */
export function usePreferenciasPlayer() {
 const [pref, setPref] = useState<Preferencias>(() => typeof window === 'undefined' ? PADRAO : ler());
 const mudarPref = useCallback((m: Partial<Preferencias>) => setPref(a => { const novo = { ...a, ...m }; try { localStorage.setItem('yokira-player', JSON.stringify(novo)); } catch { /* Sem armazenamento, vale só agora. */ } return novo; }), []);
 return { pref, mudarPref };
}
