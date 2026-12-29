'use client';
const ALVOS = '.button-primary,.botao-favorito,.chat-global-enviar,.tier-escolha button,.reacoes button,.chat-abrir';
/** Faíscas no ponto do toque dos botões principais. Uma camada só, que se desfaz sozinha. */
export function ligarFaiscas() {
 const soltar = (e: PointerEvent) => {
  const alvo = (e.target as Element | null)?.closest?.<HTMLButtonElement>(ALVOS);
  if (!alvo || alvo.disabled || document.documentElement.dataset.efeitos === 'suave' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const camada = document.createElement('span'), cor = getComputedStyle(alvo).backgroundColor; camada.className = 'faiscas'; camada.setAttribute('aria-hidden', 'true');
  camada.style.cssText = `left:${e.clientX}px;top:${e.clientY}px`;
  for (let i = 0; i < 11; i++) {
   const g = document.createElement('i'), a = Math.PI * 2 * i / 11 + Math.random() * .5, d = 34 + Math.random() * 44, t = 7 + Math.random() * 9;
   g.style.cssText = `width:${t}px;height:${t}px;background:${i % 3 ? `color-mix(in srgb,${cor} 45%,#fff)` : '#fff'}`; camada.appendChild(g);
   g.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(1) rotate(120deg)`, opacity: 1, offset: .55 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.2}px),calc(-50% + ${Math.sin(a) * d * 1.2 + 26}px)) scale(0) rotate(240deg)`, opacity: 0 }], { duration: 620 + Math.random() * 240, easing: 'cubic-bezier(.12,.8,.3,1)', fill: 'forwards' });
  }
  (alvo.closest('dialog[open]') || document.body).appendChild(camada); setTimeout(() => camada.remove(), 900);
 };
 document.addEventListener('pointerdown', soltar); return () => document.removeEventListener('pointerdown', soltar);
}
