export const SEMANA = 7 * 86_400_000;
/** `quando` é a exibição do episódio `episodio`; se é semanal, as seguintes saem da conta. */
export type Horario = { tituloId: string; quando: number; episodio: number; semanal: boolean; ultimo: number | null };
export type Exibicao = { tituloId: string; quando: number; episodio: number };

/** Exibições entre `de` (inclusive) e `ate`, em ordem. O mesmo episódio nunca aparece duas vezes. */
export function exibicoes(horarios: readonly Horario[], de: number, ate: number): Exibicao[] {
 const saida = new Map<string, Exibicao>();
 // Data marcada no próprio episódio vale mais que a conta semanal.
 for (const h of [...horarios].sort((a, b) => Number(b.semanal) - Number(a.semanal))) {
  let n = h.semanal ? Math.max(0, Math.ceil((de - h.quando) / SEMANA)) : 0;
  for (; ; n++) {
   const quando = h.quando + n * SEMANA, episodio = h.episodio + n;
   if (quando >= ate || (h.ultimo !== null && episodio > h.ultimo)) break;
   if (quando >= de) saida.set(`${h.tituloId}:${episodio}`, { tituloId: h.tituloId, quando, episodio });
   if (!h.semanal) break;
  }
 }
 return [...saida.values()].sort((a, b) => a.quando - b.quando || a.tituloId.localeCompare(b.tituloId));
}
export const proximaExibicao = (horarios: readonly Horario[], tituloId: string, agora: number) => exibicoes(horarios.filter(h => h.tituloId === tituloId), agora, agora + 60 * SEMANA)[0] || null;
/** Partes da contagem: dias, horas, minutos e segundos. */
export function partesDaContagem(ms: number) {
 const s = Math.max(0, Math.floor(ms / 1000));
 return { dias: Math.floor(s / 86400), horas: Math.floor(s / 3600) % 24, minutos: Math.floor(s / 60) % 60, segundos: s % 60 };
}
