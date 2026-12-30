'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import { faltaSono, lerSono, marcarSono } from '@/lib/palco';
import { requisicaoSocial } from '@/lib/social-cliente';

export const FAIXAS_VAZIAS = Array<number>(100).fill(0);
export type Marcas = { aberturaInicio: number | null; aberturaFim: number | null; creditos: number | null };
export type LegendaPronta = { id: string; nome: string };
type Extras = { calor: number[]; assistido: number; marcas: Marcas | null; legendas?: LegendaPronta[] };
const SEM_LEGENDAS: LegendaPronta[] = [];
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
 const setMarcas = useCallback((marcas: Marcas) => setDados(d => ({ ...d, calor: d?.calor || FAIXAS_VAZIAS, assistido: d?.assistido || 0, marcas })), []);
 return { calor: dados?.calor, assistido: dados?.assistido || 0, marcas: dados?.marcas || null, legendas: dados?.legendas || SEM_LEGENDAS, setMarcas, contar };
}
type Preferencias = { volume: number; mudo: boolean; velocidade: number; autoProximo: boolean; pularAbertura: boolean; preencher: boolean; repetir: boolean; legenda: number; altura: number; economizar: boolean; idiomaLegenda: string };
const PADRAO: Preferencias = { volume: 1, mudo: false, velocidade: 1, autoProximo: true, pularAbertura: false, preencher: false, repetir: false, legenda: 100, altura: 0, economizar: false, idiomaLegenda: '' };
function ler(): Preferencias {
 try { const v = JSON.parse(localStorage.getItem('yokira-player') || '{}') as Record<string, unknown>;
  const n = (k: 'volume' | 'velocidade' | 'legenda' | 'altura', a: number, b: number) => typeof v[k] === 'number' && v[k] >= a && v[k] <= b ? v[k] : PADRAO[k], b = (k: 'economizar' | 'mudo' | 'autoProximo' | 'pularAbertura' | 'preencher' | 'repetir') => typeof v[k] === 'boolean' ? v[k] : PADRAO[k];
  return { volume: n('volume', 0, 1), velocidade: n('velocidade', .5, 2), legenda: n('legenda', 70, 180), altura: n('altura', 0, 4320), economizar: b('economizar'), idiomaLegenda: typeof v.idiomaLegenda === 'string' ? v.idiomaLegenda.slice(0, 40) : '', mudo: b('mudo'), autoProximo: b('autoProximo'), pularAbertura: b('pularAbertura'), preencher: b('preencher'), repetir: b('repetir') };
 } catch { return PADRAO; }
}
/** O player só monta no navegador, depois da busca dos episódios; por isso pode ler direto. */
const LEGENDAS = 'yokira-legendas', animeAberto = () => new URLSearchParams(location.search).get('id') || '';
const lerLegendas = (): Record<string, string> => { try { const v: unknown = JSON.parse(localStorage.getItem(LEGENDAS) || '{}'); return v && typeof v === 'object' ? v as Record<string, string> : {}; } catch { return {}; } };
/** Cada anime lembra a sua legenda, até quando ela foi desligada. Sem escolha própria, vale a última usada no site. */
export const legendaDoAnime = (geral: string) => { const l = lerLegendas(), id = animeAberto(); return id && Object.hasOwn(l, id) ? String(l[id]) : geral; };
export function lembrarLegenda(nome: string) { const id = animeAberto(); if (!id) return; const l = lerLegendas(); delete l[id]; try { localStorage.setItem(LEGENDAS, JSON.stringify(Object.fromEntries([...Object.entries(l), [id, nome.slice(0, 40)]].slice(-200)))); } catch { /* Vale só agora. */ } }
export function usePreferenciasPlayer() {
 const [pref, setPref] = useState<Preferencias>(() => typeof window === 'undefined' ? PADRAO : ler());
 const mudarPref = useCallback((m: Partial<Preferencias>) => setPref(a => { const novo = { ...a, ...m }; try { localStorage.setItem('yokira-player', JSON.stringify(novo)); } catch { /* Sem armazenamento, vale só agora. */ } return novo; }), []);
 return { pref, mudarPref };
}
/** Guarda as marcas e diz se deu certo. Só o início, sem o fim, ainda não vai para o servidor. */
export async function guardarMarcas(episodioId: string, m: Marcas, temporada = false) {
 if (m.aberturaInicio !== null && (m.aberturaFim === null || m.aberturaFim <= m.aberturaInicio)) { avisarPortal('Início marcado. Agora marque o fim da abertura.'); return; }
 if (m.aberturaInicio === null && m.aberturaFim !== null) { avisarPortal('Marque primeiro o início da abertura.'); return; }
 try { const r = await requisicaoSocial<{ episodios?: number }>(null, { acao: 'episodio-marcas', episodioId, ...m, temporada }); avisarPortal(temporada ? `Marcas salvas em ${r.episodios} ${r.episodios === 1 ? 'episódio' : 'episódios'}.` : 'Marcas salvas.'); } catch (e) { avisarPortal(mensagemErro(e)); }
}
export function usePausarSozinho(pausar: () => void) {
 const [sono, setEscolha] = useState(lerSono), pausarRef = useRef(pausar);
 useEffect(() => { pausarRef.current = pausar; });
 useEffect(() => {
  if (!sono) return; let t: ReturnType<typeof setTimeout>;
  const olhar = () => { const falta = faltaSono(); if (falta > 0) { t = setTimeout(olhar, falta); return; } pausarRef.current(); marcarSono(0); setEscolha(0); };
  t = setTimeout(olhar, faltaSono()); return () => clearTimeout(t);
 }, [sono]);
 const setSono = useCallback((n: number) => { marcarSono(n); setEscolha(n); }, []);
 return [sono, setSono] as const;
}
/** O melhor nível que não passa da altura pedida; -1 deixa automático. */
export function nivelPara(niveis: { height: number }[], altura: number) {
 if (!altura || !niveis.length) return -1;
 const cabem = niveis.map((n, i) => ({ i, h: n.height })).filter(n => n.h && n.h <= altura + 40).sort((a, b) => b.h - a.h);
 return cabem[0]?.i ?? niveis.map((n, i) => ({ i, h: n.height })).sort((a, b) => a.h - b.h)[0].i;
}
