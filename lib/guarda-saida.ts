'use client';
import { useEffect, useId } from 'react';
import { confirmar } from './confirmar';

/** O que se perderia se a pessoa saísse agora. */
const pendencias = new Map<string, string>();
export const haPendencia = () => pendencias.size > 0;
export async function confirmarSaida() {
 if (!pendencias.size) return true;
 const ok = await confirmar({ titulo: 'Sair desta página?', texto: [...new Set(pendencias.values())].join(' '), acao: 'Sair', perigo: true });
 if (ok) pendencias.clear();
 return ok;
}
/** Enquanto `texto` existir, o site pergunta antes de trocar de tela e o navegador, antes de fechar a página. */
export function usePendencia(texto: string | false) {
 const id = useId();
 useEffect(() => {
  if (!texto) return;
  pendencias.set(id, texto);
  const antes = (e: BeforeUnloadEvent) => { if (pendencias.has(id)) e.preventDefault(); };
  addEventListener('beforeunload', antes);
  return () => { pendencias.delete(id); removeEventListener('beforeunload', antes); };
 }, [id, texto]);
}
