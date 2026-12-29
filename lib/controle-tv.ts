const TV = /smart-?tv|tizen|web0?s|hbbtv|googletv|android ?tv|bravia|aft[a-z]{1,4}\b|netcast|viera|roku|crkey/i;
export const ehTv = () => typeof document !== 'undefined' && document.documentElement.dataset.tv === '1';
const ALVOS = 'a[href],button:not(:disabled),input:not(:disabled):not([type=hidden]),select,textarea,[tabindex="0"]';
const LADOS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
/** Vai para o item mais próximo na direção da seta; o desvio para o lado pesa mais que a distância. */
export function vizinho(de: DOMRect, opcoes: { r: DOMRect; e: HTMLElement }[], [x, y]: [number, number]) {
 const cx = de.left + de.width / 2, cy = de.top + de.height / 2; let melhor: HTMLElement | null = null, nota = Infinity;
 for (const { r, e } of opcoes) {
  const frente = x ? (x > 0 ? r.left - de.right : de.left - r.right) : (y > 0 ? r.top - de.bottom : de.top - r.bottom);
  if (frente < -4) continue;
  const desvio = x ? Math.max(0, Math.abs(r.top + r.height / 2 - cy) - (r.height + de.height) / 2) : Math.max(0, Math.abs(r.left + r.width / 2 - cx) - (r.width + de.width) / 2);
  const n = Math.max(0, frente) + desvio * 3; if (n < nota) { nota = n; melhor = e; }
 }
 return melhor;
}
/** Só age em navegador de TV: setas andam pela tela e o botão Voltar do controle volta a página. */
export function ligarControleTv() {
 if (!TV.test(navigator.userAgent)) return () => {};
 document.documentElement.dataset.tv = '1';
 const tecla = (e: KeyboardEvent) => {
  if (e.defaultPrevented) return;
  if (['GoBack', 'BrowserBack', 'XF86Back'].includes(e.key) || e.keyCode === 461 || e.keyCode === 10009) { e.preventDefault(); if (document.fullscreenElement) void document.exitFullscreen(); else history.back(); return; }
  const lado = LADOS[e.key]; if (!lado) return;
  const foco = document.activeElement as HTMLElement | null, dentro = foco && foco !== document.body ? foco : null;
  if ((dentro?.matches('textarea') && (dentro as HTMLTextAreaElement).value) || (dentro?.matches('input') && lado[0])) return;
  const janelas = document.querySelectorAll<HTMLElement>('[aria-modal="true"],dialog[open]'), raiz: Document | HTMLElement = janelas[janelas.length - 1] || document;
  const opcoes = [...raiz.querySelectorAll<HTMLElement>(ALVOS)].filter(a => a !== dentro && !a.contains(dentro) && a.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) !== false).map(a => ({ e: a, r: a.getBoundingClientRect() })).filter(o => o.r.width && o.r.height);
  const alvo = dentro ? vizinho(dentro.getBoundingClientRect(), opcoes, lado) : opcoes.find(o => o.r.top >= 0)?.e;
  if (alvo) { e.preventDefault(); alvo.focus(); alvo.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }
 };
 window.addEventListener('keydown', tecla);
 return () => window.removeEventListener('keydown', tecla);
}
/** No vídeo, a seta para baixo entra nos botões; nos botões, para cima volta ao vídeo. As demais seguem a tela. */
export function setaNoPlayer(e: { key: string; target: EventTarget; preventDefault: () => void }, caixa: HTMLElement | null, botoes: string) {
 if (!ehTv() || !caixa || !e.key.startsWith('Arrow')) return false;
 if (e.target === caixa) { if (e.key !== 'ArrowDown') return e.key === 'ArrowUp'; const b = caixa.querySelector<HTMLElement>(botoes); if (b) { e.preventDefault(); b.focus(); } return true; }
 if (e.key === 'ArrowUp' && (e.target as HTMLElement).closest(botoes.split(' ')[0])) { e.preventDefault(); caixa.focus(); }
 return true;
}
