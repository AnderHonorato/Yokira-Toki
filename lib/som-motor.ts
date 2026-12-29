import { compor, nota, type TemaSom, type Textura, type Timbre } from './som-temas';

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
type Faixa = { tema: TemaSom; saida: GainNode; parar: () => void };
/** Toca os temas com Web Audio. Funciona igual ao vivo e em OfflineAudioContext (usado nos testes). */
export class MotorSom {
 readonly geral: GainNode; private eco: ConvolverNode; private efeitos: GainNode; private notas = new Map<string, AudioBuffer>(); private ruido?: AudioBuffer; private faixa?: Faixa;
 constructor(readonly ctx: BaseAudioContext, private sorteio: () => number = Math.random) {
  const limite = ctx.createDynamicsCompressor(); limite.threshold.value = -16; limite.ratio.value = 5; limite.attack.value = .01; limite.release.value = .3; limite.connect(ctx.destination);
  this.geral = ctx.createGain(); this.geral.gain.value = 0; this.geral.connect(limite);
  this.efeitos = ctx.createGain(); this.efeitos.gain.value = .5; this.efeitos.connect(limite);
  this.eco = ctx.createConvolver(); this.eco.buffer = this.sala(); const volta = ctx.createGain(); volta.gain.value = .55; this.eco.connect(volta).connect(this.geral);
 }
 private sala() {
  const { ctx } = this, n = Math.floor(ctx.sampleRate * 2.8), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const p = i / n; lp += ((Math.random() * 2 - 1) - lp) * (.55 - .45 * p); d[i] = lp * (1 - p) ** 3.2 * .5; } }
  return b;
 }
 private branco() {
  if (this.ruido) return this.ruido;
  const { ctx } = this, n = ctx.sampleRate * 4, b = ctx.createBuffer(2, n, ctx.sampleRate), cola = Math.floor(ctx.sampleRate * .25);
  // As pontas se cruzam para o laço não estalar.
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), r = Float32Array.from({ length: n + cola }, () => Math.random() * 2 - 1); for (let i = 0; i < n; i++) { const p = i / cola; d[i] = p < 1 ? r[i] * Math.sqrt(p) + r[n + i] * Math.sqrt(1 - p) : r[i]; } }
  return this.ruido = b;
 }
 /** Desenha a nota uma vez e guarda: tocar depois quase não pesa no celular. */
 private amostra(timbre: Timbre, midi: number) {
  const chave = timbre + midi, pronta = this.notas.get(chave); if (pronta) return pronta;
  const { ctx } = this, sr = ctx.sampleRate, f = hz(midi), dur = { koto: 2.4, piano: 3, caixinha: 2.2, sino: 4, flauta: 2.2 }[timbre], n = Math.floor(sr * dur), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  if (timbre === 'koto') {
   const p = Math.max(2, Math.round(sr / f)), linha = new Float32Array(p); let lp = 0;
   for (let i = 0; i < p; i++) { lp += ((Math.random() * 2 - 1) - lp) * .5; linha[i] = lp; }
   const media = linha.reduce((a, v) => a + v, 0) / p; for (let i = 0; i < p; i++) linha[i] -= media;
   const perda = .9968 - Math.max(0, midi - 60) * .00012; for (let i = 0; i < n; i++) { const j = i % p, v = linha[j]; linha[j] = (v * .52 + linha[(j + 1) % p] * .48) * perda; d[i] = v; }
  } else {
   const parciais: [number, number, number][] = timbre === 'piano' ? [[1, 1, 1.1], [2, .42, .75], [3, .2, .5], [4.01, .09, .35], [5.02, .05, .25]] : timbre === 'caixinha' ? [[1, 1, .8], [2, .18, .4], [3.01, .3, .28], [5.4, .12, .12]] : timbre === 'sino' ? [[1, 1, 1.7], [2.0, .5, 1.2], [2.76, .24, .7], [4.1, .12, .4], [5.4, .07, .25]] : [[1, 1, 9], [2, .22, 9], [3, .07, 9]];
   for (const [m, v, q] of parciais) { if (f * m > sr * .45) continue; const w = 2 * Math.PI * f * m / sr, k = Math.exp(-1 / (q * sr)); let e = v, fase = Math.random() * 6.28; for (let i = 0; i < n; i++) { const t = i / sr; fase += timbre === 'flauta' ? w * (1 + .0045 * Math.sin(2 * Math.PI * 5 * t) * Math.min(1, t * 1.6)) : w; d[i] += Math.sin(fase) * e; e *= k; } }
   if (timbre === 'flauta') { let ar = 0; for (let i = 0; i < n; i++) { const t = i / sr; ar += ((Math.random() * 2 - 1) - ar) * .12; d[i] = (d[i] + ar * .16) * Math.min(1, t / .14) * Math.min(1, (dur - t) / .9); } }
  }
  let pico = 0; for (let i = 0; i < n; i++) pico = Math.max(pico, Math.abs(d[i]));
  const sobe = Math.floor(sr * .003), desce = Math.floor(sr * .12); for (let i = 0; i < n; i++) d[i] = d[i] / (pico || 1) * Math.min(1, i / sobe) * Math.min(1, (n - i) / desce);
  if (this.notas.size > 90) this.notas.delete(this.notas.keys().next().value!);
  this.notas.set(chave, b); return b;
 }
 private tocar(destino: AudioNode, timbre: Timbre, midi: number, em: number, volume: number, lado = 0, eco = .5) {
  const { ctx } = this, s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), e = ctx.createGain();
  s.buffer = this.amostra(timbre, midi);
  // A corda do koto só aceita tamanho inteiro; aqui ela volta para a afinação exata.
  if (timbre === 'koto') s.playbackRate.value = hz(midi) * (Math.max(2, Math.round(ctx.sampleRate / hz(midi))) + .48) / ctx.sampleRate;
  g.gain.value = volume; p.pan.value = lado; e.gain.value = eco; s.connect(g).connect(p).connect(destino); p.connect(e).connect(this.eco); s.start(Math.max(0, em));
  s.onended = () => { p.disconnect(); e.disconnect(); };
 }
 private acorde(destino: AudioNode, t: TemaSom, graus: readonly number[], em: number, dura: number) {
  const { ctx } = this, filtro = ctx.createBiquadFilter(), g = ctx.createGain(), e = ctx.createGain(); filtro.type = 'lowpass'; filtro.Q.value = .4;
  filtro.frequency.setValueAtTime(t.brilho * .45, em); filtro.frequency.linearRampToValueAtTime(t.brilho, em + dura * .55); filtro.frequency.linearRampToValueAtTime(t.brilho * .5, em + dura + 2);
  g.gain.setValueAtTime(0, em); g.gain.linearRampToValueAtTime(.05 * t.pad, em + dura * .32); g.gain.setValueAtTime(.05 * t.pad, em + dura * .8); g.gain.linearRampToValueAtTime(0, em + dura + 2); e.gain.value = .45;
  filtro.connect(g).connect(destino); g.connect(e).connect(this.eco);
  graus.slice(0, 4).forEach((gr, i) => { for (const afina of [-6, 6]) { const o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sawtooth'; o.frequency.value = hz(nota(t, gr) + (i === 0 ? 0 : 12)); o.detune.value = afina + i; o.connect(filtro); o.start(em); o.stop(em + dura + 2.1); if (i === 0 && afina > 0) o.onended = () => { g.disconnect(); e.disconnect(); }; } });
  const baixo = ctx.createOscillator(), bg = ctx.createGain(); baixo.type = 'sine'; baixo.frequency.value = hz(nota(t, graus[0]) - (nota(t, graus[0]) > 52 ? 12 : 0)); bg.gain.setValueAtTime(0, em); bg.gain.linearRampToValueAtTime(.11, em + .25); bg.gain.exponentialRampToValueAtTime(.02, em + dura); bg.gain.linearRampToValueAtTime(0, em + dura + .4); baixo.connect(bg).connect(destino); baixo.start(em); baixo.stop(em + dura + .5);
 }
 private batida(destino: AudioNode, tipo: 'bumbo' | 'taiko' | 'chiado' | 'caixa' | 'tique', em: number, v: number) {
  const { ctx } = this, g = ctx.createGain(); g.connect(destino);
  if (tipo === 'bumbo' || tipo === 'taiko') { const o = ctx.createOscillator(), f = tipo === 'taiko' ? 88 : 105, q = tipo === 'taiko' ? .7 : .28; o.frequency.setValueAtTime(f, em); o.frequency.exponentialRampToValueAtTime(f * .45, em + q * .6); g.gain.setValueAtTime(0, em); g.gain.linearRampToValueAtTime(v, em + .006); g.gain.exponentialRampToValueAtTime(.0008, em + q); o.connect(g); o.start(em); o.stop(em + q + .02); o.onended = () => g.disconnect(); if (tipo === 'taiko') { const e = ctx.createGain(); e.gain.value = .35; g.connect(e).connect(this.eco); } return; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), q = { chiado: .05, caixa: .16, tique: .025 }[tipo]; s.buffer = this.branco(); f.type = tipo === 'caixa' ? 'bandpass' : 'highpass'; f.frequency.value = { chiado: 7500, caixa: 1700, tique: 3800 }[tipo]; f.Q.value = .7;
  g.gain.setValueAtTime(v, em); g.gain.exponentialRampToValueAtTime(.0008, em + q); s.connect(f).connect(g); s.start(em, this.sorteio() * 3, q + .05); s.onended = () => g.disconnect();
 }
 private fundo(destino: AudioNode, tipo: Textura) {
  const { ctx } = this, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), nos: AudioScheduledSourceNode[] = [s]; s.buffer = this.branco(); s.loop = true;
  const [tp, fr, q, v, ritmo, soma] = ({ chuva: ['bandpass', 2600, .35, .05, .07, .012], vento: ['bandpass', 420, .8, .05, .09, .035], mar: ['lowpass', 620, .3, .055, .11, .042], noite: ['highpass', 5200, .2, .006, .1, .002], vinil: ['bandpass', 3400, .4, .009, .2, .002], brasa: ['lowpass', 170, .8, .13, .06, .06] } as const)[tipo];
  f.type = tp; f.frequency.value = fr; f.Q.value = q; g.gain.value = v; const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = ritmo; a.gain.value = soma; o.connect(a).connect(g.gain); nos.push(o);
  s.connect(f).connect(g).connect(destino); nos.forEach(x => x.start()); return () => nos.forEach(x => { try { x.stop(); } catch { /* Já parou. */ } });
 }
 /** Agenda o compasso seguinte. Devolve em quanto tempo ele termina. */
 private compasso(f: Faixa, estado: { n: number; frase?: (number | null)[] }, em: number) {
  const { tema: t, saida } = f, passo = 60 / t.bpm / 2, dura = passo * 16, graus = t.acordes[estado.n % t.acordes.length], r = this.sorteio;
  this.acorde(saida, t, graus, em, dura);
  // Um respiro a cada oito compassos.
  const calado = estado.n % 8 === 7; estado.frase = compor(t, graus, r, estado.frase);
  if (!calado) estado.frase.forEach((g, i) => { if (g !== null) this.tocar(saida, t.melodia, nota(t, g) + 12 * (t.oitava - 1) + (t.oitava === 3 ? 0 : t.tom < 46 ? 12 : 0), em + i * passo + r() * .018, (i % 4 ? .1 : .14) * (.75 + r() * .5) * (t.melodia === 'sino' || t.melodia === 'flauta' ? .7 : 1), (r() - .5) * .8, .6); });
  if (t.ritmo && estado.n > 0) for (let i = 0; i < 16; i++) {
   const q = em + i * passo, k = i % 8;
   if (t.ritmo === 'lofi') { if (k === 0 || (k === 5 && r() < .6)) this.batida(saida, 'bumbo', q, .2); if (k === 4) this.batida(saida, 'caixa', q + .012, .055); this.batida(saida, 'chiado', q + (i % 2 ? passo * .16 : 0), i % 2 ? .012 : .02); }
   else if (t.ritmo === 'taiko') { if (k === 0) this.batida(saida, 'taiko', q, .24); else if ((k === 3 || k === 6) && r() < .55) this.batida(saida, 'taiko', q, .11); }
   else if (t.ritmo === 'pulso') { if (k === 0 || k === 4) this.batida(saida, 'bumbo', q, .1); if (i % 2) this.batida(saida, 'chiado', q, .012); }
   else if (i % 2 === 0) this.batida(saida, 'tique', q, i % 4 ? .025 : .04);
  }
  estado.n++; return em + dura;
 }
 /** Troca de tema com as duas trilhas se cruzando. `ate` só existe nos testes: agenda tudo de uma vez. */
 trocar(tema: TemaSom | null, cruza = 2.5, ate?: number) {
  const { ctx } = this, agora = ctx.currentTime, velha = this.faixa;
  if (velha?.tema.id === tema?.id) return;
  if (velha) { velha.saida.gain.cancelScheduledValues(agora); velha.saida.gain.setValueAtTime(velha.saida.gain.value, agora); velha.saida.gain.linearRampToValueAtTime(0, agora + cruza); velha.parar(); this.faixa = undefined; }
  if (!tema) return;
  const saida = ctx.createGain(); saida.gain.setValueAtTime(0, agora); saida.gain.linearRampToValueAtTime(1, agora + cruza); saida.connect(this.geral);
  const estado = { n: 0 }; let proximo = agora + .12, fim: (() => void) | undefined; const f: Faixa = { tema, saida, parar: () => {} };
  if (tema.textura) fim = this.fundo(saida, tema.textura);
  const agendar = () => { if (proximo < ctx.currentTime) proximo = ctx.currentTime + .1; while (proximo < (ate ?? ctx.currentTime + 2.5)) proximo = this.compasso(f, estado, proximo); };
  agendar();
  const relogio = ate === undefined ? setInterval(agendar, 700) : undefined;
  f.parar = () => { clearInterval(relogio); setTimeout(() => { fim?.(); saida.disconnect(); }, cruza * 1000 + 300); };
  this.faixa = f;
 }
 volume(v: number, em = 1.2) { const g = this.geral.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + em); }
 /** Sons curtos de resposta, todos na mesma escala para combinarem com qualquer trilha. */
 efeito(tipo: 'toque' | 'aviso' | 'bau' | 'premio' | 'mensagem', volume = 1) {
  const t = this.ctx.currentTime + .02, d = this.efeitos, n = (timbre: Timbre, m: number, q: number, v: number) => this.tocar(d, timbre, m, t + q, v * volume, (this.sorteio() - .5) * .5, .7);
  if (tipo === 'toque') n('caixinha', 86, 0, .1);
  if (tipo === 'mensagem') { n('caixinha', 79, 0, .12); n('caixinha', 84, .07, .1); }
  if (tipo === 'aviso') [74, 79, 83].forEach((m, i) => n('sino', m, i * .11, .16));
  if (tipo === 'bau') { this.batida(d, 'taiko', t, .5 * volume); [50, 57, 62, 66, 69, 74, 78, 81, 86].forEach((m, i) => n('koto', m, .12 + i * .055, .22)); }
  if (tipo === 'premio') { [62, 69, 74, 78].forEach(m => n('sino', m, 0, .17)); [86, 90, 93, 98].forEach((m, i) => n('caixinha', m, .18 + i * .1, .13)); }
 }
}
