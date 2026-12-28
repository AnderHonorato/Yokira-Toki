'use client';
import { useEffect, type RefObject } from 'react';

type Opcoes = { atraso?: number; /** Também espera cookies e o aviso de bloqueador. */ paciente?: boolean };
/**
 * No máximo uma janela por vez. Quem usa este gancho só abre com a tela livre e dá lugar
 * (sem contar como fechada) quando o baú de emblema, a busca ou outra janela aparece.
 */
export function useVezDaJanela(quer: boolean, janela: RefObject<HTMLDialogElement | null>, { atraso = 0, paciente = false }: Opcoes = {}) {
 useEffect(() => {
  const d = janela.current;
  if (!quer || !d) return;
  const conferir = () => {
   const outra = Array.from(document.querySelectorAll('dialog[open]')).some(x => x !== d);
   const ocupado = outra || !!document.fullscreenElement || (paciente && (!!d.closest('[inert]') || !!document.querySelector('.cookies')));
   if (ocupado) { if (d.open) d.close(); } else if (!d.open && document.visibilityState === 'visible') d.showModal();
  };
  let vigia = 0;
  const inicio = window.setTimeout(() => { conferir(); vigia = window.setInterval(conferir, 350); }, atraso);
  return () => { clearTimeout(inicio); clearInterval(vigia); if (d.open) d.close(); };
 }, [quer, janela, atraso, paciente]);
}
