/** Neve, fogos e lanternas. Vivem no fundo do rodapé (`chao` é a altura do cenário); sem `chao`, só aparece o que a pessoa soltar. */
export type Cena = { parar: () => void; soltar: (x?: number, y?: number, quantos?: number) => void };
const entre = (a: number, b: number) => a + Math.random() * (b - a), escolher = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
function tela(canvas: HTMLCanvasElement) {
 const c = canvas.getContext('2d')!; let w = 0, h = 0;
 const caixa = canvas.parentElement!;
 const medir = () => { const r = Math.min(1.5, devicePixelRatio || 1); w = caixa.clientWidth; h = caixa.clientHeight; canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); c.setTransform(r, 0, 0, r, 0, 0); };
 medir(); const olho = new ResizeObserver(medir); olho.observe(caixa);
 return { c, get w() { return w; }, get h() { return h; }, local: (e: PointerEvent) => { const q = canvas.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top] as const; }, soltar: () => olho.disconnect() };
}
function rodar(quadro: (dt: number, t: number) => void) {
 let id = 0, antes = 0, vivo = true;
 const passo = (t: number) => { if (!vivo) return; id = requestAnimationFrame(passo); if (t - antes < 15) return; const dt = Math.min(.05, (t - antes) / 1000 || .016); antes = t; quadro(dt, t / 1000); };
 const ver = () => { cancelAnimationFrame(id); if (vivo && document.visibilityState === 'visible') { antes = performance.now(); id = requestAnimationFrame(passo); } };
 document.addEventListener('visibilitychange', ver); ver();
 return () => { vivo = false; cancelAnimationFrame(id); document.removeEventListener('visibilitychange', ver); };
}
const desenho = (lado: number, f: (c: CanvasRenderingContext2D) => void) => { const k = document.createElement('canvas'); k.width = k.height = lado; f(k.getContext('2d')!); return k; };
/** Cristal de seis pontas, com ramos sorteados: cada modelo sai diferente. */
function cristal(claro: boolean) {
 const ramos = Array.from({ length: 4 }, (_, i) => ({ em: .28 + i * .2, tam: entre(.12, .3) * (1 - i * .13), ang: entre(.8, 1.15) }));
 return desenho(72, c => { c.translate(36, 36); c.strokeStyle = claro ? '#7ea2d8' : '#fff'; c.lineCap = 'round'; c.shadowColor = claro ? '#7ea2d8' : '#bcd9ff'; c.shadowBlur = 5;
  for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -31); c.stroke(); c.lineWidth = 1.5; for (const r of ramos) for (const l of [-1, 1]) { c.beginPath(); c.moveTo(0, -31 * r.em); c.lineTo(l * Math.sin(r.ang) * 31 * r.tam, -31 * r.em - Math.cos(r.ang) * 31 * r.tam); c.stroke(); } } });
}
export function nevar(canvas: HTMLCanvasElement, claro: boolean, chao = 0): Cena {
 if (!chao) return { parar: () => {}, soltar: () => {} };
 const t = tela(canvas), { c } = t, cristais = Array.from({ length: 5 }, () => cristal(claro));
 const cor = claro ? '150,178,224' : '235,244,255', floco = desenho(32, k => { const g = k.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, `rgba(${cor},1)`); g.addColorStop(.35, `rgba(${cor},.85)`); g.addColorStop(1, `rgba(${cor},0)`); k.fillStyle = g; k.fillRect(0, 0, 32, 32); });
 const novo = (y?: number) => { const z = Math.random() ** 1.7, grande = z > .72 && Math.random() < .55; return { x: entre(-60, t.w + 60), y: y ?? entre(-80, -10), z, r: grande ? entre(4, 8) : 1.2 + z * 3, v: 12 + z * 30, fase: entre(0, 7), giro: entre(-.7, .7), a: entre(0, 6), arte: grande ? escolher(cristais) : floco, alfa: grande ? .8 : .35 + z * .6 }; };
 const flocos = Array.from({ length: Math.round(Math.min(80, Math.max(16, t.w * t.h / 13000))) }, () => novo(entre(-40, t.h)));
 let vento = 0, mx = -999, my = -999; const mover = (e: PointerEvent) => { [mx, my] = t.local(e); }; addEventListener('pointermove', mover, { passive: true });
 const parar = rodar((dt, s) => {
  c.clearRect(0, 0, t.w, t.h); vento += ((Math.sin(s * .21) * 10 + Math.sin(s * .073) * 14) - vento) * dt;
  for (const f of flocos) {
   f.y += f.v * dt; f.x += (vento * (.4 + f.z) + Math.sin(s * 1.1 + f.fase) * 13) * dt; f.a += f.giro * dt;
   const dx = f.x - mx, dy = f.y - my, d = dx * dx + dy * dy; if (d < 8100) { const e = Math.sqrt(d) || 1; f.x += dx / e * (90 - e) * 2.4 * dt; f.y += dy / e * (90 - e) * 1.6 * dt; }
   if (f.y > t.h + 20 || f.x < -90 || f.x > t.w + 90) Object.assign(f, novo());
   c.globalAlpha = f.alfa; if (f.arte === floco) c.drawImage(floco, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); else { c.save(); c.translate(f.x, f.y); c.rotate(f.a); c.drawImage(f.arte, -f.r, -f.r, f.r * 2, f.r * 2); c.restore(); }
  }
  c.globalAlpha = 1;
 });
 return { parar: () => { parar(); t.soltar(); removeEventListener('pointermove', mover); c.clearRect(0, 0, t.w, t.h); }, soltar: () => {} };
}
const CORES = [['#ffd98a', '#fff3cf'], ['#5fa0ff', '#cfe2ff'], ['#b57bff', '#ecdcff'], ['#ff6fa8', '#ffd6e6'], ['#54e0b4', '#d5fff1'], ['#ff8a4f', '#ffe0c9']] as const;
type Faisca = { x: number; y: number; px: number; py: number; vx: number; vy: number; vida: number; total: number; cor: string; peso: number; freio: number; larg: number; estala: boolean };
type Foguete = { x: number; y: number; vx: number; vy: number; alvo: number; cor: readonly [string, string]; forma: number; forca: number };
export function soltarFogos(canvas: HTMLCanvasElement, claro: boolean, chao = 0): Cena {
 const t = tela(canvas), { c } = t; let faiscas: Faisca[] = [], foguetes: Foguete[] = [], proximo = 1.5, quieto = 0;
 const papel = Array.from({ length: chao ? Math.round(Math.min(20, t.w / 80)) : 0 }, () => ({ x: entre(0, t.w), y: entre(-t.h, t.h), v: entre(20, 46), l: entre(3, 5), a: entre(0, 6), g: entre(1, 3), cor: escolher(['#ffd98a', '#f2b84b', '#fff3cf', '#a970ff', '#4f8bff', '#ff6fa8']) }));
 const lancar = (x = entre(t.w * .08, t.w * .92), y = chao ? entre(chao * .2, chao * .5) : entre(t.h * .12, t.h * .42), forca = chao ? entre(.4, .62) : entre(.75, 1.2)) => { if (foguetes.length > 14) return; const base = chao || t.h, de = x + entre(-90, 90) * (chao ? .2 : 1), sobe = Math.sqrt(2 * 520 * Math.max(chao ? 30 : 120, base - y)); foguetes.push({ x: de, y: base + 6, vx: (x - de) / (sobe / 520), vy: -sobe, alvo: y, cor: escolher(CORES), forma: Math.floor(entre(0, 5)), forca }); };
 const estourar = (f: Foguete) => {
  if (faiscas.length > 1700) return; const n = Math.round((t.w < 700 ? 58 : 96) * f.forca), segunda = escolher(CORES);
  const por = (a: number, v: number, extra: Partial<Faisca> = {}) => { const vida = entre(.9, 1.6); faiscas.push({ x: f.x, y: f.y, px: f.x, py: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida, total: vida, cor: f.cor[0], peso: 95, freio: 1.7, larg: entre(1.3, 2.3), estala: false, ...extra }); };
  for (let i = 0; i < n; i++) {
   const a = i / n * Math.PI * 2, v = 330 * f.forca;
   if (f.forma === 1) { por(a, v * .95, { larg: 2 }); if (i % 2) por(a, v * .5, { cor: segunda[0] }); }
   else if (f.forma === 2) por(a + entre(-.03, .03), v * entre(.25, .85), { cor: '#ffcf70', vida: entre(1.8, 2.8), total: 2.8, peso: 130, freio: 2.1, larg: 1.6, estala: i % 3 === 0 });
   else if (f.forma === 3) { const h = i / n * Math.PI * 2, hx = 16 * Math.sin(h) ** 3, hy = -(13 * Math.cos(h) - 5 * Math.cos(2 * h) - 2 * Math.cos(3 * h) - Math.cos(4 * h)); por(Math.atan2(hy, hx), Math.hypot(hx, hy) * 17 * f.forca, { cor: '#ff6fa8', vida: 1.5, total: 1.5, peso: 40, larg: 2.2 }); }
   else por(entre(0, 6.283), v * Math.sqrt(entre(.05, 1.15)), { cor: f.forma === 4 ? escolher(CORES)[0] : i % 4 ? f.cor[0] : f.cor[1], estala: i % 5 === 0 });
  }
  faiscas.push({ x: f.x, y: f.y, px: f.x, py: f.y, vx: 0, vy: 0, vida: .3, total: .3, cor: f.cor[1], peso: 0, freio: 0, larg: 130 * f.forca, estala: false });
 };
 const parar = rodar((dt, s) => {
  quieto = faiscas.length || foguetes.length ? 0 : quieto + dt; if (quieto > .7) c.clearRect(0, 0, t.w, t.h); // Tira o rastro que o esmaecer não apaga.
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = `rgba(0,0,0,${1 - Math.pow(.0009, dt)})`; c.fillRect(0, 0, t.w, t.h); c.globalCompositeOperation = claro ? 'source-over' : 'lighter'; c.lineCap = 'round';
  if (chao && (proximo -= dt) <= 0) { lancar(); proximo = entre(3.5, 8); }
  foguetes = foguetes.filter(f => { const y = f.y, x = f.x; f.vy += 520 * dt; f.x += f.vx * dt; f.y += f.vy * dt; c.globalAlpha = 1; c.strokeStyle = '#ffe2a6'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(f.x, f.y); c.stroke(); if (Math.random() < .7) faiscas.push({ x: f.x, y: f.y, px: f.x, py: f.y, vx: entre(-16, 16), vy: entre(20, 70), vida: .45, total: .45, cor: '#ffb85c', peso: 60, freio: 1, larg: 1, estala: false }); if (f.vy >= -70 || f.y <= f.alvo) { estourar(f); return false; } return true; });
  const novas: Faisca[] = [];
  faiscas = faiscas.filter(p => {
   p.vida -= dt; if (p.vida <= 0) { if (p.estala) for (let i = 0; i < 4; i++) { const a = entre(0, 6.283), v = entre(30, 90); novas.push({ x: p.x, y: p.y, px: p.x, py: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: .3, total: .3, cor: '#fff6da', peso: 40, freio: 3, larg: 1, estala: false }); } return false; }
   const k = p.vida / p.total;
   if (p.larg > 20) { const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.larg); g.addColorStop(0, p.cor); g.addColorStop(1, 'transparent'); c.globalAlpha = k * .07; c.fillStyle = g; c.fillRect(p.x - p.larg, p.y - p.larg, p.larg * 2, p.larg * 2); return true; }
   p.px = p.x; p.py = p.y; const fr = Math.exp(-p.freio * dt); p.vx *= fr; p.vy = p.vy * fr + p.peso * dt; p.x += p.vx * dt; p.y += p.vy * dt;
   c.globalAlpha = Math.min(1, k * 1.7) * (k < .35 && Math.random() < .35 ? .35 : 1); c.strokeStyle = p.cor; c.lineWidth = p.larg * (.5 + k * .5); c.beginPath(); c.moveTo(p.px, p.py); c.lineTo(p.x, p.y + .4); c.stroke(); return true;
  }); faiscas.push(...novas);
  c.globalCompositeOperation = 'source-over';
  for (const p of papel) { p.y += p.v * dt; p.x += Math.sin(s * p.g + p.a) * 16 * dt; p.a += p.g * dt; if (p.y > t.h + 12) { p.y = -12; p.x = entre(0, t.w); } c.save(); c.translate(p.x, p.y); c.rotate(p.a * .6); c.scale(1, Math.cos(p.a * 2.2)); c.globalAlpha = .34; c.fillStyle = p.cor; c.beginPath(); c.moveTo(-p.l, -p.l * .35); c.quadraticCurveTo(0, -p.l * .8, p.l, -p.l * .2); c.lineTo(p.l, p.l * .35); c.quadraticCurveTo(0, -p.l * .2, -p.l, p.l * .3); c.fill(); c.restore(); }
  c.globalAlpha = 1;
 });
 return { parar: () => { parar(); t.soltar(); c.clearRect(0, 0, t.w, t.h); }, soltar: (x, y, quantos = 1) => { for (let i = 0; i < quantos; i++) setTimeout(() => lancar(i ? undefined : x, i ? undefined : y, entre(1, 1.4)), i * 190); } };
}

/** Noite de festival: vaga-lumes que fogem do ponteiro e lanternas de papel que sobem para o céu. */
export function vagalumes(canvas: HTMLCanvasElement, claro: boolean, chao = 0): Cena {
 const t = tela(canvas), { c } = t, luz = (a: string, b: string) => desenho(48, k => { const g = k.createRadialGradient(24, 24, 0, 24, 24, 24); g.addColorStop(0, '#fffbe0'); g.addColorStop(.14, a); g.addColorStop(.4, b); g.addColorStop(1, 'transparent'); k.fillStyle = g; k.fillRect(0, 0, 48, 48); });
 const luzes = claro ? [luz('#ffb545', '#ff9a2e55'), luz('#ff8a6a', '#ff6a5a44')] : [luz('#eaff8a', '#b6f04a55'), luz('#ffe38a', '#ffb84a55')];
 const papel = new Image(); papel.src = '/festas/lanterna-ceu.svg';
 const bichos = Array.from({ length: chao ? Math.round(Math.min(24, Math.max(8, t.w * t.h / 34000))) : 0 }, () => ({ x: entre(0, t.w), y: entre(t.h * .2, t.h), a: entre(0, 6.28), v: entre(10, 26), fase: entre(0, 6.28), ritmo: entre(.7, 1.7), r: entre(5, 11), arte: escolher(luzes), fuga: 0 }));
 let lanternas: { x: number; y: number; v: number; r: number; fase: number; vida: number }[] = [], proxima = entre(2, 5), mx = -999, my = -999;
 const mover = (e: PointerEvent) => { [mx, my] = t.local(e); }; addEventListener('pointermove', mover, { passive: true });
 const lancar = (x = entre(t.w * .04, t.w * .96), y = (chao || t.h) + (chao ? 0 : 60), r = chao ? entre(6, 12) : entre(13, 34)) => { if (lanternas.length < 46) lanternas.push({ x, y, v: 16 + r * 1.1, r, fase: entre(0, 6), vida: 0 }); };
 const parar = rodar((dt, s) => {
  c.clearRect(0, 0, t.w, t.h); if (chao && (proxima -= dt) <= 0) { lancar(); proxima = entre(4, 9); }
  if (papel.complete && papel.naturalWidth) lanternas = lanternas.filter(l => {
   l.vida += dt; l.y -= l.v * dt * Math.min(1, .4 + l.vida * .5); l.x += Math.sin(s * .5 + l.fase) * 12 * dt + 5 * dt; const alto = Math.max(0, Math.min(1, (l.y + (chao ? 0 : 40)) / ((chao || t.h) * (chao ? .5 : .34))));
   c.save(); c.globalAlpha = Math.min(1, l.vida * 2.2) * alto * (claro ? .85 : .8 + Math.sin(s * 7 + l.fase) * .08); c.translate(l.x, l.y); c.rotate(Math.sin(s * .9 + l.fase) * .09); c.drawImage(papel, -l.r, -l.r * 1.375, l.r * 2, l.r * 2.75); c.restore(); return l.y > -70 && alto > 0;
  });
  c.globalCompositeOperation = claro ? 'source-over' : 'lighter';
  for (const b of bichos) {
   const dx = b.x - mx, dy = b.y - my, d = Math.hypot(dx, dy) || 1; if (d < 120) { b.fuga = 1; b.a = Math.atan2(dy, dx); } b.fuga = Math.max(0, b.fuga - dt * .8);
   b.a += Math.sin(s * b.ritmo + b.fase) * 1.6 * dt; const v = b.v * (1 + b.fuga * 7); b.x += Math.cos(b.a) * v * dt; b.y += Math.sin(b.a) * v * .7 * dt;
   if (b.x < -20) b.x = t.w + 18; if (b.x > t.w + 20) b.x = -18; if (b.y < t.h * .1) b.a = 1.2; if (b.y > t.h + 14) b.a = -1.4;
   const p = Math.max(b.fuga, Math.sin(s * b.ritmo * 1.3 + b.fase)); if (p > 0) { c.globalAlpha = p * (claro ? .75 : .95); c.drawImage(b.arte, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); }
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
 });
 return { parar: () => { parar(); t.soltar(); removeEventListener('pointermove', mover); c.clearRect(0, 0, t.w, t.h); }, soltar: (x, y, quantos = 1) => { for (let i = 0; i < quantos * 2; i++) setTimeout(() => lancar(i % 2 ? undefined : (x ?? t.w / 2) + entre(-120, 120), i % 2 ? undefined : (y ?? t.h) + 60, entre(16, 40)), i * 130); } };
}
