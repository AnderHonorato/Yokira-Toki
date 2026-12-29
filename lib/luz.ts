/**
 * Luz de LED escondida: corre pela borda do que dá para clicar enquanto o mouse está em cima.
 * É uma peça só para o site inteiro, que não ocupa espaço nem recebe clique.
 */
const FORA = '.topbar,.mobile-bottom-nav,.footer,footer,[class*=player],.seletor-painel,.celebracao,video';
export function ligarLuz() {
 if (!matchMedia('(hover:hover) and (pointer:fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
 const luz = document.createElement('div'); luz.className = 'luz-led'; luz.setAttribute('aria-hidden', 'true'); if ('popover' in luz) luz.popover = 'manual'; document.body.appendChild(luz);
 let alvo: HTMLElement | null = null, dono: HTMLElement | null = null, quadro = 0, antes = '';
 const seguir = () => {
  if (!alvo?.isConnected) return apagar();
  // O cartão pode estar inclinando ou subindo: a luz acompanha.
  const r = alvo.getBoundingClientRect(), agora = [r.x, r.y, r.width, r.height].map(n => n.toFixed(1)).join();
  if (agora !== antes) { antes = agora; Object.assign(luz.style, { left: r.x + 'px', top: r.y + 'px', width: r.width + 'px', height: r.height + 'px' }); }
  quadro = requestAnimationFrame(seguir);
 };
 function apagar() { cancelAnimationFrame(quadro); alvo = dono = null; antes = ''; delete luz.dataset.acesa; }
 const entrou = (e: PointerEvent) => {
  const origem = e.target instanceof Element ? e.target : null, achado = origem?.closest<HTMLElement>('a[href],button,[role=button],summary') || null;
  if (achado === dono) return;
  if (alvo) apagar();
  if (!achado || document.documentElement.dataset.efeitos === 'suave' || document.documentElement.dataset.luz === 'nao' || achado.matches(':disabled') || achado.closest(FORA)) return;
  // Nos cartões de anime a luz abraça a capa, e não o texto.
  const peca = achado.querySelector<HTMLElement>('.poster-wrap') || achado, estilo = getComputedStyle(peca), r = peca.getBoundingClientRect(), raio = parseFloat(estilo.borderTopLeftRadius) || 0;
  if (r.width < 40 || r.height < 28 || r.width > 760 || r.height > 560 || (!raio && peca === achado) || estilo.display === 'inline') return;
  dono = achado; alvo = peca; luz.style.borderRadius = estilo.borderRadius; /* Reabrir põe a luz por cima da janela que estiver aberta. */ if (luz.showPopover) { if (luz.matches(':popover-open')) luz.hidePopover(); luz.showPopover(); } luz.dataset.acesa = ''; seguir();
 };
 const saiu = () => { if (alvo) apagar(); };
 document.addEventListener('pointerover', entrou); document.documentElement.addEventListener('pointerleave', saiu); addEventListener('blur', saiu);
 return () => { apagar(); document.removeEventListener('pointerover', entrou); document.documentElement.removeEventListener('pointerleave', saiu); removeEventListener('blur', saiu); luz.remove(); };
}
