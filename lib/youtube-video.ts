type Tocador = {
 playVideo(): void; pauseVideo(): void; seekTo(s: number, buscar: boolean): void; getCurrentTime(): number; getDuration(): number; getVideoLoadedFraction(): number;
 setVolume(n: number): void; mute(): void; unMute(): void; setPlaybackRate(n: number): void; getIframe(): HTMLIFrameElement; destroy(): void; getVideoData?: () => { title?: string };
};
type Opcoes = { host: string; width: string; height: string; videoId: string; playerVars: Record<string, string | number>; events: { onReady(): void; onStateChange(e: { data: number }): void; onError(e: { data: number }): void; onPlaybackRateChange(e: { data: number }): void; onPlaybackQualityChange(e: { data: string }): void } };
type Api = { Player: new (alvo: HTMLElement, opcoes: Opcoes) => Tocador };
declare global { interface Window { YT?: Partial<Api>; onYouTubeIframeAPIReady?: () => void } }

const NITIDEZ: Record<string, string> = { highres: '4320p', hd2160: '2160p', hd1440: '1440p', hd1080: '1080p', hd720: '720p', large: '480p', medium: '360p', small: '240p', tiny: '144p' };
let api: Promise<Api> | null = null;
function carregarApi() {
 return api ??= new Promise<Api>((certo, errado) => {
  if (window.YT?.Player) { certo(window.YT as Api); return; }
  const script = document.createElement('script'), falhar = () => { clearTimeout(limite); api = null; script.remove(); errado(new Error('YouTube indisponível')); }, limite = setTimeout(falhar, 15_000);
  window.onYouTubeIframeAPIReady = () => { clearTimeout(limite); certo(window.YT as Api); };
  script.src = 'https://www.youtube.com/iframe_api'; script.async = true; script.onerror = falhar; document.head.appendChild(script);
 });
}
/** Veste o player do YouTube com a parte de HTMLVideoElement que o Yōkira usa: a sala, a linha quente e o progresso nem percebem a diferença. */
export class VideoYoutube extends EventTarget {
 qualidade = ''; readyState = 0; paused = true; ended = false; seeking = false; duration = 0; titulo = ''; erro = 0;
 private tocador: Tocador | null = null; private vez = 0; private relogio?: ReturnType<typeof setInterval>; private busca?: ReturnType<typeof setTimeout>;
 private som = 1; private mudo = false; private ritmo = 1; private alvo = 0; private querTocar = false;
 private avisar(nome: string) { this.dispatchEvent(new Event(nome)); }
 async ligar(caixa: HTMLElement, id: string, inicio: number, legendas: boolean, tocar: boolean) {
  this.desligar(); const vez = this.vez; this.erro = 0; this.alvo = inicio; this.querTocar = tocar;
  let yt: Api; try { yt = await carregarApi(); } catch { if (vez === this.vez) { this.erro = -1; this.avisar('error'); } return; }
  if (vez !== this.vez) return;
  const lugar = document.createElement('div'); caixa.replaceChildren(lugar);
  this.tocador = new yt.Player(lugar, {
   host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%', videoId: id,
   playerVars: { controls: 0, disablekb: 1, fs: 0, rel: 0, playsinline: 1, iv_load_policy: 3, hl: 'pt-BR', cc_lang_pref: 'pt', ...(legendas ? { cc_load_policy: 1 } : {}), ...(inicio > 0 ? { start: Math.floor(inicio) } : {}), origin: location.origin },
   events: {
    onReady: () => {
     if (vez !== this.vez || !this.tocador) return;
     this.readyState = 4; this.volume = this.som; this.muted = this.mudo; this.playbackRate = this.ritmo; this.ler(); this.avisar('loadedmetadata');
     this.relogio = setInterval(() => { this.ler(); this.avisar('timeupdate'); }, 250);
     if (this.querTocar) this.tocador.playVideo();
    },
    onStateChange: ({ data }) => { if (vez === this.vez) this.estado(data); },
    onError: ({ data }) => { if (vez !== this.vez) return; this.desligar(); this.erro = data; this.avisar('error'); },
    onPlaybackQualityChange: ({ data }) => { this.qualidade = NITIDEZ[data] || ''; this.avisar('qualidade'); },
    onPlaybackRateChange: ({ data }) => { this.ritmo = data; this.avisar('ratechange'); },
   },
  });
 }
 private ler() { const t = this.tocador; if (!t) return; this.duration = t.getDuration?.() || this.duration; this.titulo = t.getVideoData?.().title || this.titulo; }
 private estado(n: number) {
  if (n === 1) { const antes = this.paused; this.paused = false; this.ended = false; this.ler(); if (antes) this.avisar('play'); this.avisar('playing'); }
  else if (n === 3) this.avisar('waiting');
  else if (n === 2 || n === 0) { const antes = this.paused; this.paused = true; this.ended = n === 0; if (!antes) this.avisar('pause'); if (n === 0) this.avisar('ended'); }
 }
 get currentTime() { return this.seeking ? this.alvo : this.tocador && this.readyState ? this.tocador.getCurrentTime() || 0 : this.alvo; }
 set currentTime(s: number) {
  this.alvo = Math.max(0, s); if (!this.tocador || !this.readyState) return;
  this.seeking = true; this.ended = false; this.tocador.seekTo(this.alvo, true); clearTimeout(this.busca);
  this.busca = setTimeout(() => { this.seeking = false; this.avisar('seeked'); }, 500);
 }
 get carregado() { return this.readyState ? this.tocador?.getVideoLoadedFraction() || 0 : 0; }
 get volume() { return this.som; }
 set volume(n: number) { this.som = Math.max(0, Math.min(1, n)); if (this.readyState) this.tocador?.setVolume(Math.round(this.som * 100)); this.avisar('volumechange'); }
 get muted() { return this.mudo; }
 set muted(sim: boolean) { this.mudo = sim; if (this.readyState) { if (sim) this.tocador?.mute(); else this.tocador?.unMute(); } this.avisar('volumechange'); }
 get playbackRate() { return this.ritmo; }
 set playbackRate(n: number) { if (n === this.ritmo && this.readyState && n === 1) return; this.ritmo = n; if (this.readyState) this.tocador?.setPlaybackRate(n); }
 async play() { this.querTocar = true; if (this.readyState) this.tocador?.playVideo(); }
 pause() { this.querTocar = false; if (this.readyState) this.tocador?.pauseVideo(); }
 ir(s: number) { this.currentTime = s; }
 definirSom(volume: number, mudo: boolean) { this.volume = volume; this.muted = mudo; }
 definirRitmo(n: number) { this.playbackRate = n; }
 quadro() { return this.readyState ? this.tocador?.getIframe() ?? null : null; }
 desligar() {
  this.vez++; clearInterval(this.relogio); clearTimeout(this.busca); this.alvo = this.currentTime; this.seeking = false; this.readyState = 0;
  if (!this.paused) { this.paused = true; this.avisar('pause'); }
  try { this.tocador?.destroy(); } catch { /* O quadro já saiu da página. */ } this.tocador = null;
 }
}
