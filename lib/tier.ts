export type FaixaTier = { nome: string; cor: string; itens: string[] };
export type TierList = { id: string; nome: string; faixas: FaixaTier[]; publica: boolean; destaque: boolean; atualizadoEm: number };
export const CORES_TIER = ['#ff7d8d', '#ffb066', '#ffd966', '#8fe08b', '#7fb8ff', '#b79bff', '#ff9ad5', '#9fb0c8'] as const;
export const FAIXAS_PADRAO: FaixaTier[] = ['S', 'A', 'B', 'C', 'D'].map((nome, i) => ({ nome, cor: CORES_TIER[i], itens: [] }));
export const LIMITES_TIER = { faixas: 8, itens: 60, listas: 10 } as const;
