import { entre, escolher, misturar } from './jogos-efeitos';
/** Motor dos dois jogos de ação. A tela tem medida própria em cada aparelho; o tempo é o real, então a velocidade é igual em 60 ou 120 Hz. */
export type Placar = { pontos: number; vidas: number; combo: number; tempo?: number };
export type Som = 'toque' | 'aviso' | 'premio' | 'mensagem';
export type Motor = { parar: () => void; pausar: (sim: boolean) => void };
type Opcoes = { placar: (p: Placar) => void; fim: (pontos: number) => void; som: (s: Som) => void; calma: boolean };
const imagens = new Map<string, HTMLImageElement>();
const figura = (src: string) => { let i = imagens.get(src); if (!i) { i = new Image(); i.src = src; imagens.set(src, i); } return i; };
const pronta = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0;
export const ITENS = ['onigiri', 'dango', 'melancia', 'daruma', 'taiyaki', 'lamen'] as const;
const SUCO: Record<string, string> = { onigiri: '#ffffff', dango: '#ff9cc2', melancia: '#ff4560', daruma: '#ff5a4a', taiyaki: '#ffb14d', lamen: '#ffc65c' };
/** Aquece as imagens antes da partida, para nada aparecer pela metade. */
export function aquecer() { for (const n of [...ITENS, 'bomba', 'peixe', 'lanterna-pedra', 'vaso', 'caixa']) figura(`/jogos/${n}.svg`); for (const n of ['/jogos/praia.svg', '/festas/cidade.svg', '/festas/vila.svg', '/mascote/gato.webp', '/mascote/gato2.webp']) figura(n); }
function palco(canvas: HTMLCanvasElement, quadro: (dt: number, t: number) => void) {
 const c = canvas.getContext('2d')!, m = { w: 0, h: 0, c }; let id = 0, antes = 0, t = 0, vivo = true, pausado = false;
 const medir = () => { const r = Math.min(2, devicePixelRatio || 1); m.w = canvas.clientWidth; m.h = canvas.clientHeight; canvas.width = Math.round(m.w * r); canvas.height = Math.round(m.h * r); c.setTransform(r, 0, 0, r, 0, 0); };
 const olho = new ResizeObserver(medir); olho.observe(canvas); medir();
 const passo = (agora: number) => { if (!vivo) return; id = requestAnimationFrame(passo); const dt = Math.min(.034, (agora - antes) / 1000); antes = agora; if (pausado) { if (!t) quadro(0, 0); return; } if (document.visibilityState !== 'visible') return; t += dt; quadro(dt, t); };
 antes = performance.now(); id = requestAnimationFrame(passo);
 return { m, parar: () => { vivo = false; cancelAnimationFrame(id); olho.disconnect(); }, pausar: (s: boolean) => { pausado = s; } };
}
type Gota = { x: number; y: number; vx: number; vy: number; r: number; vida: number; total: number; cor: string };
type Letreiro = { x: number; y: number; texto: string; cor: string; vida: number; tam: number };
function letreiros(c: CanvasRenderingContext2D, l: Letreiro[], dt: number, w: number) { return l.filter(e => { e.vida -= dt; if (e.vida <= 0) return false; const n = 1 - e.vida / 1.1, s = n < .16 ? .5 + n / .16 * .7 : 1.2 - Math.min(.2, (n - .16) * 1.4); c.save(); c.font = `700 ${e.tam}px Inter,system-ui,sans-serif`; const meia = c.measureText(e.texto).width * .6 + 14; c.translate(Math.max(meia, Math.min(w - meia, e.x)), Math.max(96, e.y - n * 46)); c.scale(s, s); c.globalAlpha = Math.min(1, e.vida * 3); c.textAlign = 'center'; c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = '#120a28d9'; c.strokeText(e.texto, 0, 0); c.fillStyle = e.cor; c.fillText(e.texto, 0, 0); c.restore(); return true; }); }
function gotas(c: CanvasRenderingContext2D, l: Gota[], dt: number) { return l.filter(p => { p.vida -= dt; if (p.vida <= 0) return false; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.globalAlpha = Math.min(1, p.vida / p.total * 1.6); c.fillStyle = p.cor; c.beginPath(); c.ellipse(p.x, p.y, p.r * (.6 + p.vida / p.total * .5), p.r * (.6 + p.vida / p.total * .5) * 1.25, Math.atan2(p.vy, p.vx) + 1.57, 0, 6.3); c.fill(); return true; }); }

/** Corte ninja: um minuto, três vidas; só a bomba tira vida. Três ou mais num corte só valem combo. */
export function ninja(canvas: HTMLCanvasElement, o: Opcoes): Motor {
 type Alvo = { x: number; y: number; vx: number; vy: number; a: number; g: number; r: number; nome: string; ouro: boolean };
 type Metade = Alvo & { corte: number; lado: number; vida: number };
 let alvos: Alvo[] = [], metades: Metade[] = [], suco: Gota[] = [], textos: Letreiro[] = [], manchas: { x: number; y: number; r: number; cor: string; vida: number; f: number[] }[] = [], raios: { x: number; y: number; a: number; vida: number }[] = [];
 let trilha: { x: number; y: number; t: number }[] = [], pontos = 0, vidas = 3, tempo = 60, prox = .5, noCorte = 0, ultimo = 0, tremor = 0, clarao = 0, acabou = false, avisado = 0, cortando = false;
 const contar = () => o.placar({ pontos, vidas, combo: noCorte, tempo: Math.max(0, tempo) });
 const poeira = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), v: entre(.01, .03), r: entre(1, 2.6), f: entre(0, 6) }));
 const lancar = () => {
  const { w, h } = p.m, r = Math.max(34, Math.min(58, w * .075)), dif = 1 - tempo / 60, n = Math.random() < .28 + dif * .3 ? Math.round(entre(3, 4 + dif * 2)) : Math.round(entre(1, 2.4)), xs = misturar(Array.from({ length: 7 }, (_, i) => i));
  for (let i = 0; i < n; i++) { const x = w * (.12 + xs[i % 7] * .127), sobe = h * entre(.62, .92), vy = -Math.sqrt(2 * 760 * sobe), bomba = i > 0 ? Math.random() < .1 + dif * .14 : Math.random() < dif * .22; alvos.push({ x, y: h + r + i * 30, vx: (w * entre(.3, .7) - x) / (-vy / 760 * 2) * 1.2, vy, a: entre(0, 6), g: entre(-2.6, 2.6), r, nome: bomba ? 'bomba' : escolher(ITENS), ouro: !bomba && Math.random() < .06 }); }
 };
 const cortar = (x0: number, y0: number, x1: number, y1: number) => {
  const dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy; if (len < 9) return;
  alvos = alvos.filter(q => {
   const k = Math.max(0, Math.min(1, ((q.x - x0) * dx + (q.y - y0) * dy) / len)); if (Math.hypot(q.x - x0 - dx * k, q.y - y0 - dy * k) > q.r * .82) return true;
   if (q.nome === 'bomba') { vidas--; noCorte = 0; tremor = .6; clarao = 1; textos.push({ x: q.x, y: q.y, texto: 'Bum!', cor: '#ff6b7a', vida: 1.1, tam: 40 }); for (let i = 0; i < 40; i++) { const a = entre(0, 6.3), v = entre(120, 620); suco.push({ x: q.x, y: q.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: entre(3, 9), vida: .9, total: .9, cor: escolher(['#ffb84d', '#ff5f4d', '#4a5270']) }); } o.som('aviso'); contar(); if (vidas <= 0) terminar(); return false; }
   const a = Math.atan2(dy, dx), cor = q.ouro ? '#ffd84d' : SUCO[q.nome]; noCorte++; ultimo = .28; pontos += q.ouro ? 50 : 10; o.som('toque');
   for (const lado of [-1, 1]) metades.push({ ...q, corte: a - q.a, lado, vx: q.vx * .5 - Math.sin(a) * lado * 130, vy: Math.min(q.vy, 0) * .4 + Math.cos(a) * lado * 90 - 60, g: q.g + lado * 2.4, vida: 1.6 });
   for (let i = 0; i < 16; i++) { const b = a + entre(-.7, .7) + (i % 2 ? Math.PI : 0), v = entre(80, 460); suco.push({ x: q.x, y: q.y, vx: Math.cos(b) * v, vy: Math.sin(b) * v, r: entre(2, 6.5), vida: .8, total: .8, cor: i % 5 ? cor : '#fff' }); }
   raios.push({ x: q.x, y: q.y, a, vida: .22 }); manchas.push({ x: q.x, y: q.y, r: q.r * entre(.7, 1.1), cor, vida: 3, f: Array.from({ length: 12 }, () => entre(.55, 1.15)) }); if (manchas.length > 14) manchas.shift();
   if (q.ouro) textos.push({ x: q.x, y: q.y - 20, texto: '+50', cor: '#ffe27a', vida: 1.1, tam: 34 }); contar(); return false;
  });
 };
 function fecharCombo() { if (noCorte >= 3) { const b = noCorte * 15; pontos += b; const z = trilha.at(-1) || { x: p.m.w / 2, y: p.m.h / 2 }; textos.push({ x: z.x, y: z.y - 30, texto: `${noCorte} de uma vez! +${b}`, cor: '#8df4ff', vida: 1.1, tam: 26 }); o.som('mensagem'); } noCorte = 0; contar(); }
 function terminar() { if (acabou) return; acabou = true; fecharCombo(); setTimeout(() => o.fim(pontos), 700); }
 const onde = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
 const desce = (e: PointerEvent) => { cortando = true; canvas.setPointerCapture?.(e.pointerId); trilha = [{ ...onde(e), t: performance.now() }]; }, move = (e: PointerEvent) => { if (!cortando || acabou) return; for (const s of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const q = onde(s), u = trilha.at(-1); if (u) cortar(u.x, u.y, q.x, q.y); trilha.push({ ...q, t: performance.now() }); } }, sobe = () => { cortando = false; };
 canvas.addEventListener('pointerdown', desce); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', sobe); canvas.addEventListener('pointercancel', sobe);
 const p = palco(canvas, (dt, s) => {
  const { c, w, h } = p.m; if (!acabou) { tempo -= dt; if (Math.ceil(tempo) !== avisado) { avisado = Math.ceil(tempo); contar(); } if (tempo <= 0) terminar(); prox -= dt; if (prox <= 0) { lancar(); prox = entre(.75, 1.35) * (.55 + tempo / 60 * .45); } }
  if (noCorte) { ultimo -= dt; if (ultimo <= 0) fecharCombo(); }
  c.save(); if (tremor > 0) { tremor -= dt; if (!o.calma) c.translate(entre(-1, 1) * tremor * 22, entre(-1, 1) * tremor * 22); }
  const f = c.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#150c33'); f.addColorStop(.6, '#3a1d5c'); f.addColorStop(1, '#7a2f5c'); c.fillStyle = f; c.fillRect(-30, -30, w + 60, h + 60);
  const L = Math.min(w, h) * .3, g = c.createRadialGradient(w * .5, h * .4, L * .2, w * .5, h * .4, L * 2.1); g.addColorStop(0, '#ff8a6a66'); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#ffb08a'; c.globalAlpha = .9; c.beginPath(); c.arc(w * .5, h * .4, L, 0, 6.3); c.fill(); c.globalAlpha = 1;
  const v = figura('/festas/cidade.svg'); if (pronta(v)) { const H = Math.max(90, h * .26); c.globalAlpha = .85; for (let x = -((s * 6) % (H * 8)); x < w; x += H * 8) c.drawImage(v, x, h - H + 2, H * 8, H); c.globalAlpha = 1; }
  for (const z of poeira) { z.y -= z.v * dt; if (z.y < 0) z.y = 1; c.globalAlpha = .3 + Math.sin(s * 2 + z.f) * .25; c.fillStyle = '#ffd9a8'; c.beginPath(); c.arc(z.x * w + Math.sin(s + z.f) * 12, z.y * h, z.r, 0, 6.3); c.fill(); } c.globalAlpha = 1;
  manchas = manchas.filter(q => { q.vida -= dt; if (q.vida <= 0) return false; c.globalAlpha = Math.min(.28, q.vida * .12); c.fillStyle = q.cor; c.beginPath(); q.f.forEach((k, i) => { const a = i / 12 * 6.283, X = q.x + Math.cos(a) * q.r * k, Y = q.y + Math.sin(a) * q.r * k; if (i) c.quadraticCurveTo(q.x + Math.cos(a - .26) * q.r * .72, q.y + Math.sin(a - .26) * q.r * .72, X, Y); else c.moveTo(X, Y); }); c.fill(); return true; }); c.globalAlpha = 1;
  alvos = alvos.filter(q => { q.vy += 760 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.g * dt; if (q.vy > 0 && q.y > h + q.r * 2) return false; const i = figura(`/jogos/${q.nome}.svg`); c.save(); c.translate(q.x, q.y); if (q.ouro || q.nome === 'bomba') { const z = c.createRadialGradient(0, 0, q.r * .4, 0, 0, q.r * 1.7); z.addColorStop(0, q.ouro ? '#ffe27acc' : `rgba(255,70,90,${.35 + Math.sin(s * 12) * .2})`); z.addColorStop(1, 'transparent'); c.fillStyle = z; c.fillRect(-q.r * 2, -q.r * 2, q.r * 4, q.r * 4); } c.rotate(q.a); if (pronta(i)) c.drawImage(i, -q.r, -q.r, q.r * 2, q.r * 2); c.restore(); return true; });
  metades = metades.filter(q => { q.vida -= dt; q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.g * dt; if (q.vida <= 0 || q.y > h + q.r * 2) return false; const i = figura(`/jogos/${q.nome}.svg`); c.save(); c.translate(q.x, q.y); c.rotate(q.a + q.corte); c.beginPath(); c.rect(-q.r * 1.5, q.lado > 0 ? 0 : -q.r * 1.5, q.r * 3, q.r * 1.5); c.clip(); c.rotate(-q.corte); if (pronta(i)) c.drawImage(i, -q.r, -q.r, q.r * 2, q.r * 2); c.restore(); return true; });
  suco = gotas(c, suco, dt); c.globalAlpha = 1;
  raios = raios.filter(q => { q.vida -= dt; if (q.vida <= 0) return false; c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.globalAlpha = q.vida / .22; c.fillStyle = '#fff'; const z = 150 * (1.2 - q.vida / .22 * .5); c.beginPath(); c.moveTo(-z, 0); c.quadraticCurveTo(0, -5, z, 0); c.quadraticCurveTo(0, 5, -z, 0); c.fill(); c.restore(); return true; });
  const agora = performance.now(); trilha = trilha.filter(q => agora - q.t < 130); if (trilha.length > 1) { for (const [cor, larg] of [['#7ad8ff55', 22], ['#bfefff', 10], ['#ffffff', 4]] as const) { c.strokeStyle = cor; c.lineCap = 'round'; for (let i = 1; i < trilha.length; i++) { c.lineWidth = larg * (i / trilha.length); c.beginPath(); c.moveTo(trilha[i - 1].x, trilha[i - 1].y); c.lineTo(trilha[i].x, trilha[i].y); c.stroke(); } } }
  textos = letreiros(c, textos, dt, w); c.globalAlpha = 1; c.restore();
  if (clarao > 0) { clarao -= dt * 2.6; c.fillStyle = `rgba(255,120,110,${Math.max(0, clarao) * (o.calma ? .18 : .5)})`; c.fillRect(0, 0, w, h); }
 });
 contar(); return { parar: () => { p.parar(); canvas.removeEventListener('pointerdown', desce); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', sobe); canvas.removeEventListener('pointercancel', sobe); }, pausar: p.pausar };
}

/** Corrida do gato: toque para pular, de novo no ar para o segundo pulo. Peixe vale ponto; lámen liga o turbo. */
export function corrida(canvas: HTMLCanvasElement, o: Opcoes): Motor {
 type Coisa = { x: number; y: number; r: number; nome: string; tipo: 'pedra' | 'peixe' | 'turbo'; f: number };
 let coisas: Coisa[] = [], chispas: Gota[] = [], textos: Letreiro[] = [], y = 0, vy = 0, pulos = 0, vel = 330, dist = 0, pontos = 0, vidas = 3, prox = 1.1, turbo = 0, ferido = 0, combo = 0, acabou = false, morto = 0, marcado = -1, gira = 0, amassa = 0, segura = false;
 const estrelas = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random() * .6, r: entre(.6, 1.8), f: entre(0, 6) }));
 const contar = () => o.placar({ pontos: Math.floor(pontos), vidas, combo });
 const chao = () => p.m.h * .82, tam = () => Math.max(92, Math.min(150, p.m.h * .3));
 const pular = () => { if (acabou) return; if (pulos < 2) { vy = -Math.sqrt(2 * 2300 * tam() * (pulos ? 1.05 : 1.45)); if (pulos) gira = 1; pulos++; amassa = -.22; segura = true; o.som('toque'); for (let i = 0; i < 8; i++) chispas.push({ x: p.m.w * .2 + entre(-20, 20), y: chao() - y, vx: entre(-160, 20), vy: entre(-120, -10), r: entre(2, 5), vida: .5, total: .5, cor: pulos > 1 ? '#c79bff' : '#d9c8ff88' }); } };
 const solta = () => { segura = false; if (vy < -420) vy = -420; };
 const semear = () => {
  const { w } = p.m, T = tam(), x = w + 90, dif = Math.min(1, dist / 9000), arco = (x0: number, n: number, alto: number) => { for (let i = 0; i < n; i++) coisas.push({ x: x0 + i * 46, y: T * .35 + Math.sin(i / (n - 1 || 1) * Math.PI) * alto, r: 19, nome: 'peixe', tipo: 'peixe', f: i * .4 }); };
  const quem = escolher(['caixa', 'vaso', 'lanterna-pedra', 'daruma']), r = T * (quem === 'lanterna-pedra' ? .36 : .28);
  if (Math.random() < .2) arco(x, 7, T * .5);
  else { coisas.push({ x: x + 60, y: r * .86, r, nome: quem, tipo: 'pedra', f: 0 }); if (Math.random() < dif * .55) coisas.push({ x: x + 60 + r * 1.7, y: T * .24, r: T * .28, nome: 'caixa', tipo: 'pedra', f: 0 }); if (Math.random() < .6) arco(x - 55, 5, T * 1.05); }
  if (Math.random() < .055 && turbo <= 0) coisas.push({ x: x + 260, y: T * 1.05, r: 28, nome: 'lamen', tipo: 'turbo', f: 0 });
  prox = entre(1.05, 1.75) * (1 - dif * .28);
 };
 const tecla = (e: KeyboardEvent) => { if (e.code !== 'Space' && e.code !== 'ArrowUp') return; if ((e.target as HTMLElement)?.closest?.('input,textarea,button')) return; e.preventDefault(); if (!e.repeat) pular(); }, solteTecla = (e: KeyboardEvent) => { if (e.code === 'Space' || e.code === 'ArrowUp') solta(); };
 canvas.addEventListener('pointerdown', pular); addEventListener('pointerup', solta); addEventListener('keydown', tecla); addEventListener('keyup', solteTecla);
 const p = palco(canvas, (dt, s) => {
  const { c, w, h } = p.m, C = chao(), T = tam(), gx = w * .2, v = acabou ? vel * Math.max(0, 1 - morto * 2.2) : vel * (turbo > 0 ? 1.55 : 1); if (acabou) morto += dt;
  dist += v * dt; if (!acabou) { vel = Math.min(760, 330 + dist * .021); pontos += v * dt * .02; turbo -= dt; ferido -= dt; prox -= dt * (turbo > 0 ? 1.4 : 1); if (prox <= 0) semear(); if (Math.floor(pontos) !== marcado) { marcado = Math.floor(pontos); contar(); } }
  vy += (segura && vy < 0 ? 1900 : 2900) * dt; y -= vy * dt; if (y <= 0) { if (vy > 300) { amassa = .26; for (let i = 0; i < 6; i++) chispas.push({ x: gx + entre(-24, 24), y: C, vx: entre(-150, 60), vy: entre(-110, -20), r: entre(2, 5), vida: .4, total: .4, cor: '#d9c8ff77' }); } y = 0; vy = 0; pulos = 0; gira = 0; } amassa *= Math.exp(-9 * dt); if (gira) gira = Math.max(0.001, gira - dt * 2.1);
  const f = c.createLinearGradient(0, 0, 0, C); f.addColorStop(0, '#120b30'); f.addColorStop(.55, '#46277a'); f.addColorStop(1, '#f0785a'); c.fillStyle = f; c.fillRect(0, 0, w, h);
  for (const e of estrelas) { c.globalAlpha = .35 + Math.sin(s * 2 + e.f) * .3; c.fillStyle = '#fff'; c.beginPath(); c.arc((e.x * w - dist * .008 % w + w) % w, e.y * C, e.r, 0, 6.3); c.fill(); } c.globalAlpha = 1;
  const lua = c.createRadialGradient(w * .72, C * .34, 10, w * .72, C * .34, C * .5); lua.addColorStop(0, '#fff4d8'); lua.addColorStop(.18, '#fff0c8'); lua.addColorStop(.2, '#ffd08a55'); lua.addColorStop(1, 'transparent'); c.fillStyle = lua; c.fillRect(0, 0, w, C);
  for (const [src, k, H, a] of [['/festas/cidade.svg', .07, h * .34, .5], ['/jogos/praia.svg', .22, h * .4, 1]] as const) { const i = figura(src); if (!pronta(i)) continue; const W = H * 8; c.globalAlpha = a; for (let x = -((dist * k) % W); x < w; x += W) c.drawImage(i, x, C - H + 4, W + 1, H); } c.globalAlpha = 1;
  // Varal de lanternas e o calçadão de madeira.
  for (let i = -1, vao = 300, d = (dist * .55) % vao; i * vao - d < w + vao; i++) { const x = i * vao - d; c.strokeStyle = '#1a1030'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, C); c.lineTo(x, C - T * 1.9); c.stroke(); c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, C - T * 1.88); c.quadraticCurveTo(x + vao / 2, C - T * 1.45, x + vao, C - T * 1.88); c.stroke(); for (const [q, cor] of [[.25, '#ff8a4f'], [.5, '#ffd36b'], [.75, '#ff7eae']] as const) { const X = x + vao * q, Y = C - T * 1.88 + 2 * q * (1 - q) * T * .43 + 14 + Math.sin(s * 2 + X * .01) * 2, z = c.createRadialGradient(X, Y, 2, X, Y, 34); z.addColorStop(0, cor); z.addColorStop(.3, cor + '88'); z.addColorStop(1, 'transparent'); c.fillStyle = z; c.fillRect(X - 34, Y - 34, 68, 68); c.fillStyle = cor; c.beginPath(); c.ellipse(X, Y, 10, 13, 0, 0, 6.3); c.fill(); } }
  const pi = c.createLinearGradient(0, C, 0, h); pi.addColorStop(0, '#7a4a3c'); pi.addColorStop(.12, '#54304a'); pi.addColorStop(1, '#1c1030'); c.fillStyle = pi; c.fillRect(0, C, w, h - C); c.fillStyle = '#ffb27a'; c.fillRect(0, C, w, 3); c.strokeStyle = '#1c103088'; c.lineWidth = 2; for (let x = -(dist % 64); x < w + 60; x += 64) { c.beginPath(); c.moveTo(x, C + 3); c.lineTo(x - 26, h); c.stroke(); }
  if (turbo > 0) { c.strokeStyle = '#ffffff44'; for (let i = 0; i < 12; i++) { const X = w - ((s * 1700 + i * 331) % (w + 300)), Y = (i * 97) % C; c.lineWidth = 1 + i % 3; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + 130, Y); c.stroke(); } }
  coisas = coisas.filter(q => {
   q.x -= v * dt; if (q.x < -120) return false; if (turbo > 0 && q.tipo === 'peixe' && Math.abs(q.x - gx) < 230) { q.x += (gx - q.x) * 7 * dt; q.y += (y + T * .4 - q.y) * 7 * dt; }
   const sobe = q.tipo === 'pedra' ? 0 : Math.sin(s * 4 + q.f) * 5, X = q.x, Y = C - q.y + sobe, i = figura(`/jogos/${q.nome}.svg`), dx = X - gx, dy = Y - (C - y - T * .36);
   if (!acabou && Math.abs(dx) < q.r * .66 + T * .2 && Math.abs(dy) < q.r * .7 + T * .24) {
    if (q.tipo === 'peixe') { combo++; const g = 5 + Math.min(20, Math.floor(combo / 5) * 5); pontos += g; textos.push({ x: X, y: Y - 14, texto: `+${g}`, cor: '#ffe27a', vida: .7, tam: 20 }); for (let k = 0; k < 7; k++) chispas.push({ x: X, y: Y, vx: entre(-160, 160), vy: entre(-220, 40), r: entre(2, 4), vida: .5, total: .5, cor: '#ffd84d' }); if (combo % 10 === 0) o.som('mensagem'); contar(); return false; }
    if (q.tipo === 'turbo') { turbo = 5.5; o.som('premio'); textos.push({ x: gx + 60, y: C - T * 1.5, texto: 'Turbo!', cor: '#8df4ff', vida: 1.1, tam: 38 }); return false; }
    if (turbo > 0) { pontos += 15; for (let k = 0; k < 18; k++) chispas.push({ x: X, y: Y, vx: entre(60, 620), vy: entre(-520, 60), r: entre(3, 8), vida: .8, total: .8, cor: escolher(['#ffb84d', '#c79bff', '#8d6b4a']) }); return false; }
    if (ferido <= 0) { vidas--; combo = 0; ferido = 1.5; o.som('aviso'); for (let k = 0; k < 14; k++) chispas.push({ x: gx, y: C - y - T * .4, vx: entre(-320, 200), vy: entre(-320, 20), r: entre(2, 6), vida: .7, total: .7, cor: '#ff74ec' }); contar(); if (vidas <= 0) { acabou = true; vy = -620; y = Math.max(y, 1); setTimeout(() => o.fim(Math.floor(pontos)), 1300); } }
   }
   if (q.tipo !== 'pedra') { const z = c.createRadialGradient(X, Y, 3, X, Y, q.r * 1.8); z.addColorStop(0, q.tipo === 'turbo' ? '#8df4ff99' : '#ffd84d77'); z.addColorStop(1, 'transparent'); c.fillStyle = z; c.fillRect(X - q.r * 2, Y - q.r * 2, q.r * 4, q.r * 4); }
   if (pronta(i)) { c.save(); c.translate(X, Y); if (q.tipo === 'peixe') c.scale(Math.cos(s * 3 + q.f) * .25 + .85, 1); c.drawImage(i, -q.r, -q.r, q.r * 2, q.r * 2); c.restore(); } return true;
  });
  // O gato: folha de quadros do mascote.
  const sus = acabou || ferido > 1.1, folha = figura(sus ? '/mascote/gato2.webp' : '/mascote/gato.webp'), ar = y > 2, col = sus ? 4 : ar ? (vy < 0 ? 3 : 5) : Math.floor(s * (v / 330) * 15) % 8, lin = 2;
  c.save(); c.globalAlpha = .3 * Math.max(.2, 1 - y / (T * 3)); c.fillStyle = '#000'; c.beginPath(); c.ellipse(gx, C + 5, T * .34 * Math.max(.5, 1 - y / (T * 4)), 6, 0, 0, 6.3); c.fill(); c.restore();
  if (turbo > 0 || Math.random() < .5) chispas.push({ x: gx - T * .3, y: C - y - T * entre(.2, .6), vx: -v * entre(.3, .7), vy: entre(-120, 30), r: entre(2, turbo > 0 ? 9 : 4), vida: .45, total: .45, cor: turbo > 0 ? escolher(['#8df4ff', '#ff74ec', '#ffffff']) : '#c05bff' });
  chispas = gotas(c, chispas, dt); c.globalAlpha = ferido > 0 && !acabou && Math.sin(s * 34) > 0 ? .35 : 1;
  if (pronta(folha)) { c.save(); c.translate(gx, C - y - T * .42); if (turbo > 0) { c.shadowColor = '#8df4ff'; c.shadowBlur = 26; } c.rotate(acabou ? morto * 5 : gira > .01 ? (1 - gira) * 6.283 : Math.max(-.3, Math.min(.35, vy / 3400))); c.scale(1 + amassa, 1 - amassa); c.drawImage(folha, col * 200, lin * 200, 200, 200, -T * .58, -T * .72, T * 1.16, T * 1.16); c.restore(); }
  c.globalAlpha = 1; textos = letreiros(c, textos, dt, w); c.globalAlpha = 1;
 });
 contar(); return { parar: () => { p.parar(); canvas.removeEventListener('pointerdown', pular); removeEventListener('pointerup', solta); removeEventListener('keydown', tecla); removeEventListener('keyup', solteTecla); }, pausar: p.pausar };
}
