import { flushSync } from 'react-dom';

/** Troca de tela animada; sem suporte ou com movimento reduzido, troca na hora. */
export function trocarTela(atualizar: () => void, volta = false) {
 document.documentElement.dataset.rumo = volta ? 'volta' : 'ida';
 const suave = document.documentElement.dataset.efeitos === 'suave' || matchMedia('(prefers-reduced-motion: reduce)').matches;
 if (!document.startViewTransition || suave || document.visibilityState === 'hidden') { atualizar(); return; }
 const transicao = document.startViewTransition(() => flushSync(atualizar));
 // Uma navegação rápida interrompe a anterior; isso não é erro.
 transicao.ready.catch(() => {});
 transicao.finished.catch(() => {});
}
/** Só uma capa por vez pode voar até a página do título. */
export function marcarCapa(imagem: HTMLElement | null) {
 document.querySelectorAll<HTMLElement>('[data-capa-voando]').forEach(el => { el.style.viewTransitionName = ''; delete el.dataset.capaVoando; });
 if (imagem) { imagem.style.viewTransitionName = 'capa'; imagem.dataset.capaVoando = ''; }
}
/** Inclina a capa na direção do ponteiro. */
export function inclinar(evento: { currentTarget: HTMLElement; clientX: number; clientY: number; pointerType: string }) {
 if (evento.pointerType !== 'mouse') return;
 const caixa = evento.currentTarget.getBoundingClientRect();
 const x = (evento.clientX - caixa.left) / caixa.width, y = (evento.clientY - caixa.top) / caixa.height;
 evento.currentTarget.style.setProperty('--rx', `${((.5 - y) * 14).toFixed(1)}deg`);
 evento.currentTarget.style.setProperty('--ry', `${((x - .5) * 16).toFixed(1)}deg`);
 evento.currentTarget.style.setProperty('--lx', `${(x * 100).toFixed(0)}%`);
 evento.currentTarget.style.setProperty('--ly', `${(y * 100).toFixed(0)}%`);
}
