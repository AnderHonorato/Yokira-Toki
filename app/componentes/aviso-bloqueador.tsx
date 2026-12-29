'use client';
import { useEffect } from 'react';
import { ehRobo } from '@/lib/enderecos';
import { temBloqueador } from '@/lib/detector-bloqueador';
import { salvarSimulacao } from '@/lib/simulacao-anuncios';

const sorteio = () => 'x' + Math.random().toString(36).slice(2, 9);

/** Cria a tela com marcação nova a cada vez, sem classe ou id fixo para um filtro mirar. */
function montarAviso(aoConferir: () => void, aoSair?: () => void): HTMLElement {
  const casca = document.createElement(sorteio() + '-' + sorteio());
  const raiz = casca.attachShadow({ mode: 'closed' });
  const caixa = sorteio();
  casca.style.cssText = 'all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;display:block!important;visibility:visible!important;opacity:1!important';
  raiz.innerHTML = `<style>
    div{position:fixed;inset:0;display:grid;place-items:center;padding:20px;background:#05060acc;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);font:16px/1.55 system-ui,sans-serif}
    section{max-width:440px;background:#0f1118;color:#eef0f6;border:1px solid #ffffff22;border-radius:16px;padding:28px;text-align:center}
    h2{margin:0 0 10px;font-size:21px}p{margin:0 0 18px;color:#c3c8d6}
    button{font:inherit;font-weight:600;border:0;border-radius:8px;padding:12px 20px;background:#4b86f7;color:#fff;cursor:pointer}
    button+button{display:block;margin:14px auto 0;padding:8px 14px;background:none;border:1px solid #ffffff33;font-size:13px}
    section{animation:e .5s cubic-bezier(.2,.8,.2,1)}@keyframes e{from{opacity:0;transform:translateY(24px) scale(.94)}}@media(prefers-reduced-motion:reduce){section{animation:none}}
  </style><div class="${caixa}"><section role="alertdialog" aria-modal="true" aria-label="Bloqueador de anúncios detectado">
    <h2>Pode dar uma forcinha? 💜</h2>
    <p>Percebemos um bloqueador de anúncios. Aqui não há propaganda invasiva, nem nada no player, e é ela que mantém o Yokira no ar. Desative o bloqueador só para este site e recarregue.</p>
    <button type="button">Já desativei, recarregar</button>${aoSair ? '<button type="button">Encerrar simulação</button>' : ''}
  </section></div>`;
  const [conferir, sair] = raiz.querySelectorAll('button');
  conferir.addEventListener('click', aoConferir);
  if (aoSair) sair?.addEventListener('click', aoSair);
  return casca;
}

/** `simulacao`: teste do administrador, com saída; `forcado` mostra mesmo sem bloqueador. */
export function AvisoBloqueador({ simulacao = false, forcado = false }: { simulacao?: boolean; forcado?: boolean }) {
  useEffect(() => {
    if (ehRobo()) return;
    let aviso: HTMLElement | null = null;
    let ativo = false;
    let encerrado = false;
    const travados = new Set<HTMLElement>();

    const travar = () => {
      for (const filho of Array.from(document.body.children) as HTMLElement[]) {
        // As novidades ficam por cima e precisam continuar clicáveis.
        if (filho !== aviso && !filho.matches('dialog.novidades') && !filho.inert) { filho.inert = true; travados.add(filho); }
      }
    };
    const visivel = () => {
      if (!aviso?.isConnected) return false;
      const e = getComputedStyle(aviso);
      return e.display !== 'none' && e.visibility !== 'hidden' && Number(e.opacity) > 0.9 && aviso.offsetHeight > 0;
    };
    const garantir = () => {
      if (!ativo || encerrado) return;
      if (!visivel()) {
        aviso?.remove();
        aviso = montarAviso(() => window.location.reload(), simulacao ? () => salvarSimulacao({ anuncios: true, bloqueador: 'desligado' }) : undefined);
        // Alterna o ponto de inserção para escapar de regras por posição.
        (Math.random() < 0.5 ? document.body : document.documentElement).appendChild(aviso);
      }
      travar();
    };
    const liberar = () => {
      ativo = false;
      aviso?.remove();
      aviso = null;
      travados.forEach(e => { e.inert = false; });
      travados.clear();
    };
    const conferir = async () => {
      const bloqueado = forcado || await temBloqueador();
      if (encerrado) return;
      if (bloqueado) { ativo = true; garantir(); } else liberar();
    };

    const observador = new MutationObserver(garantir);
    observador.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'inert'] });
    const vigia = window.setInterval(garantir, 700);
    const rechecagem = window.setInterval(conferir, 20000);
    const inicio = window.setTimeout(conferir, 600);
    return () => {
      encerrado = true;
      observador.disconnect();
      clearInterval(vigia);
      clearInterval(rechecagem);
      clearTimeout(inicio);
      liberar();
    };
  }, [simulacao, forcado]);
  return null;
}
