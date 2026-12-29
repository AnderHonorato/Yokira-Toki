export const QUALIDADES = ['Automática', '2160p', '1440p', '1080p', '720p', '480p', '360p'];
export type OpcaoQualidade = { id: string; nome: string };
export type EscolhaQualidade = { opcoes: OpcaoQualidade[]; atual: string; escolher: (id: string) => void };
/** Quem assiste vê só a qualidade: nomes internos de servidor ou provedor nunca chegam à tela. */
export function rotularQualidades(fontes: readonly { id: string; nome: string }[]): OpcaoQualidade[] {
 const vezes = new Map<string, number>();
 return fontes.map(f => { const base = QUALIDADES.includes(f.nome) ? f.nome : 'Opção', n = (vezes.get(base) || 0) + 1; vezes.set(base, n); return { id: f.id, nome: base === 'Opção' || n > 1 ? `${base} ${n}` : base }; });
}
