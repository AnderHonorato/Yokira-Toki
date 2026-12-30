import { efeitoSom } from './som';

/** O cérebro de Kiri: por onde anda, o que faz e quando fala. A tela só desenha o que sai daqui. */
export type Acao = 'parado' | 'andar' | 'correr' | 'sentado' | 'dormir' | 'feliz' | 'falar' | 'comer' | 'pego' | 'carinho' | 'barriga' | 'susto' | 'tonto' | 'agitado' | 'sacode' | 'lamber';
/** Enfeites que saltam dele: corações, chamas e poeira. */
export type Efeito = 'amor' | 'chama' | 'poeira';
export type Balao = { texto: string; menu: boolean } | null;
export type Dica = { id: string; alvo: string; texto: string };
export const DICAS: Dica[] = [
 { id: 'bau', alvo: '.bau-solto', texto: 'Tem baú esperando você abrir!' },
 { id: 'assistir', alvo: '.detail-copy .button-primary', texto: 'É só tocar aqui e curtir.' },
 { id: 'missoes', alvo: '.jornada-missoes', texto: 'Missões rendem XP todo dia.' },
 { id: 'estante', alvo: '.vitrine-podio li button', texto: 'Toque num emblema para ver de perto.' },
 { id: 'atividade', alvo: '.perfil-atividade-botao', texto: 'Aqui você escolhe o que os outros veem.' },
 { id: 'filtros', alvo: '.catalog-page .filtros-botao,.catalog-page .seletor', texto: 'Misture filtros para achar o anime do dia.' },
 { id: 'busca', alvo: '.search-trigger', texto: 'Ache qualquer anime por aqui.' },
 { id: 'chat', alvo: '.chat-abrir', texto: 'O pessoal conversa aqui. Dá um oi!' },
 { id: 'sino', alvo: '.notificacoes-sino', texto: 'Suas novidades moram neste sino.' },
 { id: 'mais', alvo: 'button.mobile-bottom-link', texto: 'Jogos, salas e listas ficam aqui dentro.' },
];
const FRASES = ['Prrrr… isso é bom!', 'Bora ver mais um episódio?', 'Achei você!', 'Qual é o anime de hoje?', 'Miau! Essa chama não queima, tá?', 'Só mais um, prometo.', 'Você tem cheiro de pipoca.'];
const sorte = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];

/** O trecho da tela está livre? Fundo e cartão vazio servem; texto, imagem e botão, não. */
export function livre(x: number, y: number, l: number, a: number) {
 if (x < 4 || y < 4 || x + l > innerWidth - 4 || y + a > innerHeight - 4) return false;
 const textos = new Set<Element>();
 for (const fx of [.12, .5, .88]) for (const fy of [.25, .8]) {
  const e = document.elementsFromPoint(x + l * fx, y + a * fy).find(q => !q.closest('.mascote'));
  if (!e || e.closest('a,button,input,select,textarea,label,img,video,canvas,iframe,[role=button],.yp-barra')) return false;
  textos.add(e);
 }
 for (const e of textos) for (const n of e.childNodes) {
  if (n.nodeType !== 3 || !n.textContent?.trim()) continue;
  const r = document.createRange(); r.selectNodeContents(n);
  for (const c of r.getClientRects()) if (c.left < x + l && c.right > x && c.top < y + a && c.bottom > y) return false;
 }
 return true;
}

/** Há algo atrás dele que se toca ou se lê? Fundo e enfeite não contam. */
const tapa = (x: number, y: number, t: number) => {
 const e1 = x + t * .2, e2 = x + t * .82, a1 = y + t * .28, a2 = y + t * .92, vistos = new Set<Element>();
 for (const fx of [.28, .52, .76]) for (const fy of [.4, .64, .86]) {
  const pilha = document.elementsFromPoint(x + t * fx, y + t * fy).filter(e => !e.closest('.mascote'));
  if (pilha.some(e => e.closest('a,button,input,select,textarea,label'))) return true;
  if (pilha[0]) vistos.add(pilha[0]);
 }
 for (const e of vistos) for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent?.trim()) { const r = document.createRange(); r.selectNodeContents(n); for (const c of r.getClientRects()) if (c.left < e2 && c.right > e1 && c.top < a2 && c.bottom > a1) return true; }
 return false;
};

/** Distância da borda esquerda, longe do chat. */
const CANTO = 8;

export class Mascote {
 private x = 0; private y = 0; private acao: Acao = 'parado'; private relogio: ReturnType<typeof setTimeout> | undefined; private passo = 0; private solto = true; private quieto = Date.now();
 private faladas = new Set<string>(); private fora: (() => void)[] = []; private rolou = 0;
 private toques: number[] = []; private ultimaGraca = ''; private rastro: { x: number; y: number; em: number } | null = null; private vx = 0; private vy = 0; private viradas: number[] = []; private pontas = [{ em: 0, lado: 0 }, { em: 0, lado: 0 }]; private tontura = 0; private folga: ReturnType<typeof setTimeout> | undefined;
 constructor(private raiz: HTMLElement, private dizer: (b: Balao) => void, private calma: () => boolean, private enfeitar: (e: Efeito) => void) {
  this.x = CANTO; this.y = this.chao(); this.por(this.x, this.y, 0); this.entrar();
  const ouvir = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void, o: AddEventListenerOptions = { passive: true }) => { addEventListener(t, f, o); this.fora.push(() => removeEventListener(t, f, o)); };
  ouvir('scroll', () => { this.ceder(); const s = scrollY; if (Math.abs(s - this.rolou) > 50) { this.rolou = s; if (this.solto && this.y < this.chao() - 4) this.descer(); } });
  ouvir('resize', () => { if (this.solto) { this.x = Math.min(this.x, innerWidth - this.t - 6); this.por(this.x, this.chao(), 0); } });
  ouvir('pointerdown', () => { this.quieto = Date.now(); if (this.acao === 'dormir') this.depois(300); });
  const vista = () => { clearTimeout(this.relogio); if (!document.hidden) this.depois(1500); }; document.addEventListener('visibilitychange', vista); this.fora.push(() => document.removeEventListener('visibilitychange', vista));
 }
 desligar() { this.passo++; clearTimeout(this.relogio); clearTimeout(this.folga); this.fora.forEach(f => f()); }
 /** Até onde ele pode parar à direita, no chão: nunca atrás do botão do chat. */
 private direita() { const c = document.querySelector('.chat-abrir')?.getBoundingClientRect(), y = this.chao(); return c?.width && c.bottom > y && c.top < y + this.t && c.left > innerWidth / 2 ? c.left - this.t - 2 : innerWidth - this.t - 6; }
 private get t() { return this.raiz.offsetWidth || 84; }
 private get corpo() { return this.raiz.firstElementChild as HTMLElement; }
 /** Em cima da barra no celular, no pé da janela no computador. Os pés ficam 7% acima do fim do desenho. */
 private chao() { const b = document.querySelector('.mobile-bottom-nav')?.getBoundingClientRect(), c = document.querySelector('.catalog-page .filter-search'), campo = c && getComputedStyle(c).position === 'fixed' ? c.getBoundingClientRect().top : innerHeight, topo = Math.min(campo, b && b.top > innerHeight * .7 ? b.top : innerHeight); return topo - this.t * .935; }
 private agir(a: Acao) { this.acao = a; this.raiz.dataset.acao = a; }
 private por(x: number, y: number, ms: number, curva = 'linear') {
  if (x !== this.x) this.raiz.dataset.lado = x < this.x ? '-1' : '1';
  this.x = x; this.y = y; this.raiz.style.transition = `transform ${ms}ms linear`; this.raiz.style.transform = `translateX(${x}px)`;
  this.corpo.style.transition = `transform ${ms}ms ${curva}`; this.corpo.style.transform = `translateY(${y}px)`;
  this.raiz.style.setProperty('--desvio', `${Math.max(12, Math.min(innerWidth - 232, x + this.t / 2 - 110)) - x}px`); this.raiz.dataset.alto = String(y < 150);
 }
 /** Congela onde está agora, no meio de um passo ou de um pulo. */
 private parar() { const r = this.corpo.getBoundingClientRect(); clearTimeout(this.relogio); this.passo++; this.por(r.left, r.top, 0); void this.raiz.offsetWidth; return this.passo; }
 private espera(ms: number, p: number) { return new Promise<boolean>(ok => { this.relogio = setTimeout(() => ok(p === this.passo), ms); }); }
 private depois(ms: number) { clearTimeout(this.relogio); this.relogio = setTimeout(() => void this.viver(), ms); }
 private entrar() { this.agir('sentado'); this.ceder(); this.depois(2600); }
 /** Anda até perto e, se o lugar for mais alto ou mais baixo, dá um pulo em arco. */
 private async ir(x: number, y: number, p: number, pressa = false) {
  if (this.calma()) { this.por(x, y, 0); return true; }
  const v = pressa ? .34 : .085, dy = y - this.y, alcance = Math.min(150, Math.abs(x - this.x)), meio = Math.abs(dy) > 10 ? x - Math.sign(x - this.x) * alcance : x;
  if (Math.abs(meio - this.x) > 6) { const ms = Math.abs(meio - this.x) / v; this.agir(pressa ? 'correr' : 'andar'); this.por(meio, this.y, ms); if (!await this.espera(ms, p)) return false; }
  if (Math.abs(dy) > 10) { const ms = Math.min(760, 330 + Math.abs(dy) * .7); this.agir('correr'); this.por(x, y, ms, dy < 0 ? 'cubic-bezier(.2,1.25,.55,1)' : 'cubic-bezier(.45,-.25,.9,.6)'); if (!await this.espera(ms, p)) return false; }
  return true;
 }
 private async descer() { const p = this.parar(); if (await this.ir(this.x, this.chao(), p, true)) { this.agir('sentado'); this.depois(2500); } }
 /** Mora parado no canto. Só sai dali quando a pessoa brinca com ele ou pede uma dica, e depois volta. */
 private async viver() {
  if (document.hidden || !this.solto) return; const p = ++this.passo, y = this.chao();
  if ((Math.abs(this.x - CANTO) > 4 || Math.abs(this.y - y) > 4) && !await this.ir(CANTO, y, p)) return;
  this.raiz.dataset.lado = '1'; this.ceder();
  if (this.calma()) { this.agir('sentado'); return; }
  if (Date.now() - this.quieto > 100_000) { this.agir('dormir'); this.depois(20_000); return; }
  if (Math.random() < .4) { const g = sorte([['lamber', 3000], ['feliz', 1400], ['sacode', 900]] as const); this.agir(g[0]); if (!await this.espera(g[1], p)) return; }
  this.agir('sentado'); this.ceder(); this.depois(6000 + Math.random() * 9000);
 }
 private cedeu = 0;
 /** Passou um botão por baixo dele: fica quase transparente e deixa o toque passar. */
 private ceder() { const agora = Date.now(); if (agora - this.cedeu < 160) return; this.cedeu = agora; setTimeout(() => { this.raiz.dataset.atras = String(this.solto && tapa(this.x, this.y, this.t)); }, 170); }
 private aVista(alvo: string) { return [...document.querySelectorAll<HTMLElement>(alvo)].find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top > 40 && r.bottom < innerHeight + 2 && r.left >= 0 && r.right <= innerWidth + 2 && e.checkVisibility?.({ opacityProperty: true }) !== false; }); }
 /** Corre até o que quer mostrar, aponta e explica em uma linha. */
 private async contar(d: Dica, e: HTMLElement, p: number) {
  this.faladas.add(d.id);
  const r = e.getBoundingClientRect(), t = this.t, embaixo = r.top > this.chao() + this.t * .5, dir = r.left > t + 14, x = Math.max(6, Math.min(innerWidth - t - 6, embaixo ? r.left + r.width / 2 - t / 2 : dir ? r.left - t * .95 : r.right + 4)), y = embaixo ? this.chao() : Math.max(8, Math.min(this.chao(), r.bottom - t * .935));
  if (!await this.ir(x, y, p, true)) return;
  this.raiz.dataset.lado = dir && !embaixo ? '1' : '-1'; this.agir('falar'); this.dizer({ texto: d.texto, menu: false });
  if (!await this.espera(5200, p)) return; this.dizer(null); this.agir('parado'); this.depois(2500);
 }
 /** Movimento por cima do desenho: esticar, girar, dar cambalhota. */
 private mexer(quadros: Keyframe[], ms: number, curva = 'ease-out') { if (!this.calma()) this.corpo.querySelector('.mascote-desenho')?.animate(quadros, { duration: ms, easing: curva }); }
 private amassar(f = 1) { this.mexer([{ scale: '1 1' }, { scale: `${1 + .22 * f} ${1 - .26 * f}`, offset: .28 }, { scale: `${1 - .1 * f} ${1 + .12 * f}`, offset: .62 }, { scale: '1 1' }], 340); }
 private async rodopio(p: number) { this.agir('andar'); for (let i = 0; i < 8; i++) { this.raiz.dataset.lado = i % 2 ? '1' : '-1'; if (!await this.espera(125, p)) return false; } return true; }
 private cambalhota() { const d = this.raiz.dataset.lado === '-1' ? -1 : 1; this.mexer([{ translate: '0 0', rotate: '0deg', scale: '1.12 .84' }, { translate: '0 -20%', rotate: `${-60 * d}deg`, scale: '.95 1.08', offset: .2 }, { translate: '0 -78%', rotate: `${-190 * d}deg`, offset: .52 }, { translate: '0 -12%', rotate: `${-345 * d}deg`, offset: .86 }, { translate: '0 0', rotate: `${-360 * d}deg`, scale: '1.16 .8', offset: .94 }, { translate: '0 0', rotate: `${-360 * d}deg`, scale: '1 1' }], 880, 'linear'); }
 /** Cada toque tem uma graça diferente; dormindo ele se assusta, e cutucado demais pega fogo e foge. */
 async carinho() {
  const agora = Date.now(), dormia = this.acao === 'dormir'; this.quieto = agora; this.toques = [...this.toques.filter(t => agora - t < 2600), agora];
  const p = this.parar(); this.solto = true; this.dizer(null); efeitoSom('toque');
  if (this.toques.length > 4) {
   this.toques = []; this.agir('susto'); this.enfeitar('chama'); this.mexer([{ scale: '1' }, { scale: '1.24', offset: .3 }, { scale: '1.1', offset: .7 }, { scale: '1' }], 620); if (!await this.espera(760, p)) return;
   const t = this.t, longe = this.x > innerWidth / 2 ? 10 : this.direita(); if (!await this.ir(longe, this.chao(), p, true)) return; this.raiz.dataset.lado = longe > innerWidth / 2 ? '-1' : '1'; this.agir('sacode'); if (!await this.espera(1000, p)) return; this.agir('sentado'); this.depois(3500); return;
  }
  this.amassar(dormia ? 1.3 : .8);
  if (dormia) { this.agir('susto'); if (!await this.espera(820, p)) return; this.agir('sacode'); if (!await this.espera(900, p)) return; }
  else {
   const g = sorte(['carinho', 'barriga', 'cambalhota', 'rodopio', 'lamber', 'carinho'].filter(x => x !== this.ultimaGraca)); this.ultimaGraca = g; this.enfeitar('amor');
   if (g === 'cambalhota') { this.agir('feliz'); this.cambalhota(); if (!await this.espera(880, p)) return; this.enfeitar('poeira'); if (!await this.espera(700, p)) return; }
   else if (g === 'rodopio') { if (!await this.rodopio(p)) return; this.agir('feliz'); if (!await this.espera(950, p)) return; }
   else { this.agir(g as Acao); if (!await this.espera(g === 'barriga' ? 2300 : 1700, p)) return; }
  }
  this.agir('sentado'); this.dizer({ texto: Math.random() < .35 ? sorte(FRASES) : '', menu: true }); if (!await this.espera(6000, p)) return; this.dizer(null); this.depois(1500);
 }
 async petisco() {
  const p = this.parar(); this.dizer(null); this.agir('comer'); this.raiz.dataset.item = 'dango'; const ok = await this.espera(2900, p); delete this.raiz.dataset.item; if (!ok) return;
  this.agir('feliz'); efeitoSom('toque'); this.dizer({ texto: 'Que delícia!', menu: false }); if (!await this.espera(2000, p)) return; this.dizer(null); this.agir('sentado'); this.depois(3500);
 }
 async brincar(bola: HTMLElement) {
  const p = this.parar(); this.dizer(null); const y = this.chao(), t = this.t, l = innerWidth - 40;
  if (!await this.ir(this.x, y, p, true)) return;
  bola.hidden = false; let bx = this.x + t * .6;
  for (let i = 0; i < 3; i++) {
   const nx = Math.max(10, Math.min(l, bx < l / 2 ? bx + 130 + Math.random() * l * .35 : bx - 130 - Math.random() * l * .35)), pe = y + t * .935 - 30, ms = 620 + Math.abs(nx - bx) * 1.1, em = (f: number, alto: number) => ({ transform: `translate(${bx + (nx - bx) * f}px,${pe - alto}px) rotate(${(nx - bx) * f * 2.6}deg)` });
   bola.animate([{ ...em(0, 0), easing: 'cubic-bezier(.2,.6,.5,1)' }, { ...em(.32, 96), offset: .28, easing: 'cubic-bezier(.5,0,.8,.4)' }, { ...em(.62, 0), offset: .55, easing: 'cubic-bezier(.2,.6,.5,1)' }, { ...em(.78, 34), offset: .7, easing: 'cubic-bezier(.5,0,.8,.4)' }, { ...em(.92, 0), offset: .86 }, em(1, 0)], { duration: ms, fill: 'forwards' }); efeitoSom('toque');
   if (!await this.espera(160, p) || !await this.ir(Math.max(4, Math.min(innerWidth - t - 4, nx > this.x ? nx - t * .75 : nx - 4)), y, p, true)) { bola.hidden = true; return; }
   bx = nx; this.agir('parado'); if (!await this.espera(Math.max(120, ms - Math.abs(nx - this.x) / .34), p)) { bola.hidden = true; return; }
  }
  this.agir('feliz'); this.dizer({ texto: 'Peguei! De novo?', menu: true }); if (!await this.espera(4200, p)) { bola.hidden = true; return; } bola.hidden = true; this.dizer(null); this.agir('sentado'); this.depois(4000);
 }
 darDica() {
  const p = this.parar(); this.dizer(null); const vivas = DICAS.flatMap(d => { const e = this.aVista(d.alvo); return e ? [[d, e] as const] : []; }), nova = vivas.find(([d]) => !this.faladas.has(d.id)) || (this.faladas.clear(), vivas[0]);
  if (nova) void this.contar(nova[0], nova[1], p); else { this.dizer({ texto: 'Por aqui você já sabe tudo!', menu: false }); void this.espera(2600, p).then(ok => { if (ok) { this.dizer(null); this.depois(1500); } }); }
 }
 pegar() { this.parar(); this.solto = false; this.dizer(null); this.agir('pego'); this.rastro = null; this.vx = this.vy = 0; this.viradas = [];  this.tontura = 0; this.amassar(.6); efeitoSom('toque'); }
 private inclinar(g: number, e = 1) { this.raiz.style.setProperty('--inclina', `${g.toFixed(1)}deg`); this.raiz.style.setProperty('--estica', e.toFixed(3)); }
 /** Pendurado, ele balança para trás do movimento. Vai e volta rápido é chacoalhão: as patas voam e ele fica tonto. */
 levar(x: number, y: number, caminho: { clientX: number; clientY: number }[] = []) {
  const t = this.t, agora = performance.now(), r = this.rastro;
  if (!r) this.pontas = [{ em: x, lado: 0 }, { em: y, lado: 0 }];
  if (r) {
   const dt = Math.max(8, agora - r.em), k = Math.min(1, dt / 60); this.vx += ((x - r.x) / dt - this.vx) * k; this.vy += ((y - r.y) / dt - this.vy) * k;
   // Conta idas e voltas pelo caminho andado, não pela velocidade: funciona igual no dedo e no mouse, em aparelho rápido ou lento.
   for (const c of [...caminho, { clientX: x, clientY: y }]) for (const [eixo, onde] of [[0, c.clientX], [1, c.clientY]] as const) { const e = this.pontas[eixo], d = onde - e.em; if (!e.lado || Math.sign(d) === e.lado) { if (!e.lado && Math.abs(d) < 22) continue; e.lado = Math.sign(d) || e.lado; e.em = onde; } else if (Math.abs(d) > 22) { e.lado = -e.lado; e.em = onde; this.viradas.push(agora); } }
   this.viradas = this.viradas.filter(v => agora - v < 1100);
   if (this.viradas.length >= 4) { if (this.acao !== 'agitado') { this.agir('agitado'); this.enfeitar('chama'); efeitoSom('toque'); } this.tontura = Math.min(100, Math.max(24, this.tontura + 3)); }
  }
  this.rastro = { x, y, em: agora }; const lado = this.raiz.dataset.lado; this.por(Math.max(0, Math.min(innerWidth - t, x - t / 2)), Math.max(0, Math.min(this.chao(), y - t * .3)), 0); if (lado) this.raiz.dataset.lado = lado;
  if (!this.calma()) this.inclinar(Math.max(-46, Math.min(46, this.vx * 26)), 1 + Math.min(.14, Math.abs(this.vy) * .06));
  clearTimeout(this.folga); this.folga = setTimeout(() => { this.vx = this.vy = 0; this.inclinar(0); if (this.acao === 'agitado' && !this.solto) this.agir(this.tontura > 20 ? 'agitado' : 'pego'); }, 130);
 }
 async soltar() {
  clearTimeout(this.folga); this.inclinar(0); this.solto = true; this.quieto = Date.now(); const tonto = this.tontura > 8, vx = this.vx, p = this.parar(), y = this.chao(), queda = Math.max(0, y - this.y), ms = 170 + Math.sqrt(queda) * 18, t = this.t;
  // Solto em movimento, cai para onde ia.
  const x = Math.max(6, Math.min(this.direita(), this.x + Math.max(-260, Math.min(260, vx * 190)))), lado = this.raiz.dataset.lado; this.por(x, y, ms, 'cubic-bezier(.5,0,.9,.6)'); if (lado && Math.abs(x - this.x) < 4) this.raiz.dataset.lado = lado;
  if (queda > 60 && Math.abs(vx) > 1 && !tonto) this.mexer([{ rotate: '0deg' }, { rotate: `${360 * Math.sign(vx)}deg` }], ms, 'linear');
  if (!await this.espera(ms, p)) return; this.amassar(Math.min(1.3, .5 + queda / 320)); if (queda > 60) { this.enfeitar('poeira'); efeitoSom('toque'); }
  if (tonto) {
   this.agir('tonto'); if (!await this.espera(1500, p)) return;
   for (const d of [1, -1, 1]) { const alvo = Math.max(6, Math.min(this.direita(), this.x + d * 34)); this.por(alvo, y, 520, 'ease-in-out'); if (!await this.espera(560, p)) return; }
   if (!await this.espera(500, p)) return; this.agir('sacode'); if (!await this.espera(1100, p)) return; this.enfeitar('chama'); this.agir('susto'); if (!await this.espera(700, p)) return;
  } else { this.agir(queda > 260 ? 'susto' : 'feliz'); if (!await this.espera(queda > 260 ? 760 : 1000, p)) return; if (queda > 260) { this.agir('sacode'); if (!await this.espera(900, p)) return; } }
  this.agir('sentado'); this.depois(3000);
 }
 /** Trocou de página: cala e volta para o canto. */
 pagina() { if (!this.solto) return; this.dizer(null); void this.descer(); this.ceder(); }
}
