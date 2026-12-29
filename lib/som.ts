'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { categoriasDoTitulo } from './categorias';
import type { MotorSom } from './som-motor';
import { TEMAS_SOM, temaDaCategoria, temaSom } from './som-temas';

export type PreferenciasSom = { ligado: boolean; volume: number; tema: string; /** Troca para o tema da categoria na página do anime. */ combinar: boolean; efeitos: boolean };
export type EstadoSom = PreferenciasSom & { tocando: boolean; /** Um player pausou a trilha. */ pausado: boolean; convite: boolean; atual: string };
const CHAVE = 'yokira-som', PADRAO: PreferenciasSom = { ligado: false, volume: .6, tema: 'sakura', combinar: true, efeitos: false };
const INICIAL: EstadoSom = { ...PADRAO, tocando: false, pausado: false, convite: false, atual: 'sakura' };
let estado = INICIAL, lido = false, motor: MotorSom | null = null, contexto: AudioContext | null = null, categoria: string | undefined, players = 0, videoTocando = false, espera: ReturnType<typeof setTimeout> | undefined;
const ouvintes = new Set<() => void>();
const mudar = (n: Partial<EstadoSom>) => { estado = { ...estado, ...n }; ouvintes.forEach(f => f()); };
function ler() {
 if (lido || typeof window === 'undefined') return; lido = true;
 try {
  const v = JSON.parse(localStorage.getItem(CHAVE) || '{}') as Partial<PreferenciasSom>;
  estado = { ...estado, ligado: v.ligado === true, efeitos: v.efeitos === true, combinar: v.combinar !== false, volume: typeof v.volume === 'number' && v.volume >= 0 && v.volume <= 1 ? v.volume : PADRAO.volume, tema: TEMAS_SOM.some(t => t.id === v.tema) ? v.tema! : PADRAO.tema };
 } catch { /* Sem armazenamento, valem os padrões. */ }
}
const guardar = () => { try { const { ligado, volume, tema, combinar, efeitos } = estado; localStorage.setItem(CHAVE, JSON.stringify({ ligado, volume, tema, combinar, efeitos })); } catch { /* Vale só nesta visita. */ } };
const deveTocar = () => estado.ligado && !estado.pausado && !players && !videoTocando && document.visibilityState === 'visible';
/** O navegador só libera áudio depois de um toque; antes disso, o primeiro toque na página liga a trilha. */
async function acordar() {
 try {
  if (!contexto) {
   const Classe = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!Classe) return false;
   contexto = new Classe({ latencyHint: 'playback' });
   // No iPhone, avisa que é som de fundo: respeita a chave de silencioso.
   const sessao = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (sessao) sessao.type = 'ambient';
  }
  if (contexto.state !== 'running') await Promise.race([contexto.resume(), new Promise(r => setTimeout(r, 400))]);
  if (contexto.state !== 'running') return false;
  if (!motor) motor = new (await import('./som-motor')).MotorSom(contexto);
  return true;
 } catch { return false; }
}
let desligar: ReturnType<typeof setTimeout> | undefined;
async function aplicar() {
 clearTimeout(desligar);
 if (!deveTocar()) {
  if (motor && contexto) { motor.volume(0, .7); desligar = setTimeout(() => { motor?.trocar(null, .1); if (document.visibilityState === 'hidden') void contexto?.suspend(); }, 800); }
  if (estado.tocando) mudar({ tocando: false }); return;
 }
 if (!await acordar() || !motor || !deveTocar()) return;
 const tema = (estado.combinar && temaDaCategoria(categoria)) || temaSom(estado.tema);
 // Curva: metade do controle soa como metade do volume.
 motor.trocar(tema); motor.volume(estado.volume ** 1.6 * 1.5);
 if (!estado.tocando || estado.atual !== tema.id) mudar({ tocando: true, atual: tema.id });
}
export function ajustarSom(n: Partial<PreferenciasSom>) { ler(); mudar({ ...n, ...(n.ligado ? { pausado: false, convite: false } : {}) }); guardar(); void aplicar(); }
/** Resposta ao convite que aparece depois do vídeo. */
export function responderConvite(sim: boolean) { mudar({ convite: false, pausado: !sim }); if (sim) void aplicar(); }
export function efeitoSom(tipo: Parameters<MotorSom['efeito']>[0]) {
 ler(); if (!estado.efeitos || players || videoTocando || document.visibilityState !== 'visible' || !navigator.userActivation?.hasBeenActive && !contexto) return;
 void acordar().then(ok => { if (ok) motor?.efeito(tipo, .5 + estado.volume); });
}
function playerMudou() {
 clearTimeout(espera);
 if (players || videoTocando) { if (estado.ligado && (!estado.pausado || estado.convite)) mudar({ pausado: true, convite: false }); void aplicar(); return; }
 // Pequena espera: avançar o vídeo ou passar de episódio também pausa por um instante.
 if (estado.ligado && estado.pausado) espera = setTimeout(() => mudar({ convite: true }), 1400);
}
/** Para players de outros sites, que não avisam quando tocam: enquanto estão abertos, a trilha fica quieta. */
export function usePlayerExterno(aberto: boolean) { useEffect(() => { if (!aberto) return; players++; playerMudou(); return () => { players--; playerMudou(); }; }, [aberto]); }
/** Tema da categoria enquanto a tela estiver aberta. */
export function useSomDaCategoria(generos: readonly string[]) {
 const id = categoriasDoTitulo(generos)[0];
 useEffect(() => { if (!id) return; categoria = id; void aplicar(); return () => { if (categoria === id) { categoria = undefined; setTimeout(() => void aplicar(), 60); } }; }, [id]);
}
const assinar = (f: () => void) => { ler(); ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export const useSom = () => useSyncExternalStore(assinar, () => { ler(); return estado; }, () => INICIAL);
/** Liga os ouvintes da página. Chamado uma vez, pelo portal. */
export function ligarSom() {
 ler(); const video = (e: Event) => e.target instanceof HTMLMediaElement && !e.target.closest('.yp-previa-video,.camera') ? e.target : null;
 const ativos = new Set<HTMLMediaElement>(), conferir = () => { ativos.forEach(v => { if (!v.isConnected || v.paused || v.ended) ativos.delete(v); }); const tem = ativos.size > 0; if (tem !== videoTocando) { videoTocando = tem; playerMudou(); } };
 const tocou = (e: Event) => { const v = video(e); if (v && !(v.muted && v.loop)) { ativos.add(v); conferir(); } }, parou = (e: Event) => { if (video(e)) conferir(); };
 const toque = () => { if (estado.ligado && !estado.tocando) void aplicar(); }, visivel = () => void aplicar();
 document.addEventListener('play', tocou, true); for (const t of ['pause', 'ended', 'emptied']) document.addEventListener(t, parou, true);
 document.addEventListener('pointerup', toque); document.addEventListener('keydown', toque); document.addEventListener('visibilitychange', visivel);
 // Sair da página do vídeo remove o elemento sem avisar.
 const vigia = setInterval(() => { if (videoTocando) conferir(); }, 1000);
 return () => { clearInterval(vigia); clearTimeout(espera); document.removeEventListener('play', tocou, true); for (const t of ['pause', 'ended', 'emptied']) document.removeEventListener(t, parou, true); document.removeEventListener('pointerup', toque); document.removeEventListener('keydown', toque); document.removeEventListener('visibilitychange', visivel); };
}
