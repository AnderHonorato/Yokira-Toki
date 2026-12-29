import type { AtividadePerfil } from './social';

/** Tudo que a janela "Atividade pública" mostra. O dono pode tirar qualquer um da vista. */
export const DADOS_ATIVIDADE = ['assistindo', 'visto', 'desde', 'dias', 'episodios', 'emblemas'] as const;
export type DadoAtividade = typeof DADOS_ATIVIDADE[number];
export type AtividadePublica = { proprio: boolean; ocultos: DadoAtividade[]; assistindo: AtividadePerfil | null; visto: number | null; desde: number | null; dias: number | null; episodios: number | null; emblemas: number | null };
/** O que a pessoa tirou da vista, guardado como lista. Texto estranho no banco conta como nada escondido. */
export function escondidos(texto: string): DadoAtividade[] {
 try { const v: unknown = JSON.parse(texto); return Array.isArray(v) ? DADOS_ATIVIDADE.filter(d => v.includes(d)) : []; } catch { return []; }
}
