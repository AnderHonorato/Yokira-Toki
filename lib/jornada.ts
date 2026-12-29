/** XP de cada dia da sequência; depois do sétimo, o ciclo recomeça e a contagem de dias continua. */
export const XP_SEQUENCIA = [5, 5, 10, 10, 15, 15, 30] as const;
/** XP por episódio visto até o fim, na primeira vez, e quantos rendem por dia. */
export const XP_EPISODIO = 5, EPISODIOS_POR_DIA = 10;
export type Jornada = { dias: number; hoje: boolean; missoes: number };
/** Raridade da carta pela nota do anime no acervo. */
export const RARIDADE_CARTA = (nota: number) => nota >= 9 ? 'mitica' : nota >= 8.6 ? 'lendaria' : nota >= 8.2 ? 'epica' : nota >= 7.6 ? 'rara' : 'comum';
export type Carta = { tituloId: string; total: number; desde: number };
