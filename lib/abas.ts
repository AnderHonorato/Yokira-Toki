'use client';
/** Trocas de aba fluidas em todo o site: o destaque desliza até o novo botão e o conteúdo chega do mesmo lado. */
const BARRAS = '.segmentos,.abas-gema,.perfil-barra,.admin-abas,.hall-segmentos,.personalizacao-abas,.social-abas,.colecao-filtros,.ps-abas,.ps-filtros,.se-secoes,.cv-lugares,[role=tablist],.perfil-publico-abas';
const ATIVO = '[aria-pressed=true],[aria-selected=true],[aria-current]:not([aria-current=false]),.selecionado,.active';
const parado = () => document.documentElement.dataset.efeitos === 'suave' || matchMedia('(prefers-reduced-motion: reduce)').matches;
export function ligarAbas() {
 const clicar = (e: MouseEvent) => {
  const botao = (e.target as Element | null)?.closest?.('button,a'), barra = botao?.closest<HTMLElement>(BARRAS); if (!botao || !barra || parado()) return;
  const antes = barra.querySelector<HTMLElement>(ATIVO); if (!antes || antes === botao) return;
  const origem = antes.getBoundingClientRect(); let voltas = 0;
  // O React troca a tela logo depois do clique; espera até o botão novo ficar ativo.
  const conferir = () => {
   if (!barra.isConnected) return; const depois = barra.querySelector<HTMLElement>(ATIVO);
   if (!depois || depois === antes) { if (voltas++ < 8) requestAnimationFrame(conferir); return; }
   const destino = depois.getBoundingClientRect(), dx = origem.left - destino.left, dy = origem.top - destino.top, vertical = Math.abs(dy) > Math.abs(dx), lado = (vertical ? dy : dx) < 0 ? 1 : -1;
   const curva = 'cubic-bezier(.22,1,.3,1)', cor = getComputedStyle(depois);
   if (cor.position === 'static') depois.style.position = 'relative';
   // A mancha de luz sai do botão antigo e se acomoda no novo.
   const luz = document.createElement('i'); luz.className = 'aba-luz'; luz.setAttribute('aria-hidden', 'true'); luz.style.borderRadius = cor.borderRadius; depois.appendChild(luz);
   luz.animate([{ transform: `translate(${dx}px,${dy}px) scale(${origem.width / destino.width},${origem.height / destino.height})`, opacity: .9 }, { transform: 'none', opacity: .55, offset: .7 }, { transform: 'none', opacity: 0 }], { duration: 520, easing: curva }).finished.catch(() => {}).finally(() => luz.remove());
   depois.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
   let base: Element = barra; for (let i = 0; i < 3 && !base.nextElementSibling && base.parentElement && !base.parentElement.matches('main,dialog'); i++) base = base.parentElement;
   let n = base.nextElementSibling, k = 0; while (n && k < 6) { if (n instanceof HTMLElement && n.offsetParent && !n.matches('.toast,dialog')) { n.animate([{ opacity: 0, transform: vertical ? `translateY(${lado * 26}px)` : `translateX(${lado * 34}px)` }, { opacity: 1, transform: 'none' }], { duration: 440, delay: k * 35, easing: curva, fill: 'backwards' }); k++; } n = n.nextElementSibling; }
  };
  requestAnimationFrame(conferir);
 };
 document.addEventListener('click', clicar, true); return () => document.removeEventListener('click', clicar, true);
}
