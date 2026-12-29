'use client';
const CHAVE = 'yokira-recarregou', LIMITE = 5, JANELA = 120000;
/** Durante uma publicação, a página antiga pode pedir um arquivo que já mudou de nome. */
export const ehTrocaDeVersao = (e: unknown) => /dynamically imported module|importing a module script|error loading dynamically|unable to preload/i.test(e instanceof Error ? e.message : String(e));
/** Recarrega poucas vezes, com espera crescente. Devolve falso quando já tentou o bastante. */
export function recarregarNaVersaoNova() {
 try {
  const [vezes, desde] = (sessionStorage.getItem(CHAVE) || '0:0').split(':').map(Number), recente = Date.now() - desde < JANELA, n = recente ? vezes : 0;
  if (n >= LIMITE) return false;
  sessionStorage.setItem(CHAVE, `${n + 1}:${recente ? desde : Date.now()}`); setTimeout(() => location.reload(), 500 + n * 2500); return true;
 } catch { return false; }
}
