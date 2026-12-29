export type ItemGosto = { id: string; nota: number | null; situacao: string };
export type Compatibilidade = { porcento: number; comuns: string[]; generos: string[] };
type Titulo = { id: string; generos: string[] };
/** Metade gêneros, 30% títulos em comum e 20% notas parecidas. Sem três títulos de cada lado, não há base. */
export function compararGostos(a: ItemGosto[], b: ItemGosto[], catalogo: Titulo[]): Compatibilidade | null {
 if (a.length < 3 || b.length < 3) return null;
 const titulos = new Map(catalogo.map(t => [t.id, t])), daB = new Map(b.map(i => [i.id, i]));
 const perfil = (l: ItemGosto[]) => { const m = new Map<string, number>(); for (const i of l) for (const g of titulos.get(i.id)?.generos || []) m.set(g, (m.get(g) || 0) + (i.nota ?? 6) / 10); return m; };
 const pa = perfil(a), pb = perfil(b), norma = (m: Map<string, number>) => Math.sqrt([...m.values()].reduce((s, v) => s + v * v, 0)) || 1;
 const cosseno = [...pa].reduce((s, [g, v]) => s + v * (pb.get(g) || 0), 0) / (norma(pa) * norma(pb));
 const comuns = a.filter(i => daB.has(i.id)), jaccard = comuns.length / Math.min(a.length, b.length);
 const notas = comuns.flatMap(i => { const outra = daB.get(i.id)!.nota; return i.nota !== null && outra !== null ? [1 - Math.abs(i.nota - outra) / 9] : []; });
 const acordo = notas.length ? notas.reduce((s, n) => s + n, 0) / notas.length : jaccard;
 return { porcento: Math.round(100 * Math.min(1, cosseno * .5 + jaccard * .3 + acordo * .2)), comuns: comuns.slice(0, 6).map(i => i.id),
  generos: [...pa].filter(([g]) => pb.has(g)).sort((x, y) => (y[1] * pb.get(y[0])!) - (x[1] * pb.get(x[0])!)).slice(0, 3).map(([g]) => g) };
}
