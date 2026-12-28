/** Geometria das gemas: cada corte vira facetas com luz própria, nunca uma forma chapada. */
export type Ponto = [number, number];
export type Faceta = { d: string; luz: number; anel: number };
const LUZ: Ponto = [-.55, -.83];
const f = (n: number) => Math.round(n * 100) / 100;
export const caminho = (p: Ponto[]) => 'M' + p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'Z';
const escalar = (p: Ponto[], c: Ponto, s: number): Ponto[] => p.map(([x, y]) => [c[0] + (x - c[0]) * s, c[1] + (y - c[1]) * s]);
const meios = (p: Ponto[]): Ponto[] => p.map((a, i) => { const b = p[(i + 1) % p.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; });
export function poligono(lados: number, r: number, giro = 0, c: Ponto = [0, 0], achatar = 1): Ponto[] {
 return Array.from({ length: lados }, (_, i) => { const a = (i / lados) * Math.PI * 2 + giro - Math.PI / 2; return [c[0] + Math.cos(a) * r * achatar, c[1] + Math.sin(a) * r]; });
}
/** Quanto a faceta olha para a luz (-1 a 1), com variação para o brilho não ficar uniforme. */
function luz(p: Ponto[], c: Ponto, i: number) {
 const x = p.reduce((s, q) => s + q[0], 0) / p.length - c[0], y = p.reduce((s, q) => s + q[1], 0) / p.length - c[1], m = Math.hypot(x, y) || 1;
 return f(Math.max(-1, Math.min(1, (x / m) * LUZ[0] + (y / m) * LUZ[1] + ((i * 37) % 10 - 4.5) * .055)));
}
/** Coroa lapidada: cinta, estrelas e mesa, alternando vértices e meios como num brilhante. */
export function facetar(contorno: Ponto[], c: Ponto, aneis: number[] = [1, .74, .46]): Faceta[] {
 const facetas: Faceta[] = []; let n = 0;
 const por = (p: Ponto[], anel: number) => facetas.push({ d: caminho(p), luz: luz(p, c, n++), anel });
 let fora = escalar(contorno, c, aneis[0]);
 for (let k = 1; k < aneis.length; k++) {
  const dentro = escalar(meios(fora), c, aneis[k] / aneis[k - 1]);
  fora.forEach((a, i) => { const b = fora[(i + 1) % fora.length]; por([a, b, dentro[i]], k - 1); por([dentro[i], b, dentro[(i + 1) % dentro.length]], k - 1); });
  fora = dentro;
 }
 const mesa = fora; facetas.push({ d: caminho(mesa), luz: .32, anel: aneis.length });
 return facetas;
}
/** Bisel de metal: cada lado da moldura pega a luz conforme a direção em que olha. */
export function bisel(contorno: Ponto[], c: Ponto, de: number, ate: number): Faceta[] {
 const a = escalar(contorno, c, de), b = escalar(contorno, c, ate);
 return a.map((p, i) => { const j = (i + 1) % a.length, q: Ponto[] = [p, a[j], b[j], b[i]]; return { d: caminho(q), luz: luz(q, c, i), anel: 0 }; });
}
export const contornoEm = (contorno: Ponto[], c: Ponto, s: number) => caminho(escalar(contorno, c, s));

export const CORTES = ['brilhante', 'gota', 'marquise', 'esmeralda', 'trilhante', 'princesa', 'coracao', 'estrela'] as const;
export type Corte = typeof CORTES[number];
/** Contornos em raio 10, centrados na origem. */
export const contornos: Record<Corte, Ponto[]> = {
 brilhante: poligono(8, 10, Math.PI / 8),
 gota: [[0, -13], [4.5, -6], [7.5, 1], [6.5, 6.5], [0, 10], [-6.5, 6.5], [-7.5, 1], [-4.5, -6]],
 marquise: [[0, -13.5], [4.3, -7], [6, 0], [4.3, 7], [0, 13.5], [-4.3, 7], [-6, 0], [-4.3, -7]],
 esmeralda: [[-4.5, -11.5], [4.5, -11.5], [7.8, -8], [7.8, 8], [4.5, 11.5], [-4.5, 11.5], [-7.8, 8], [-7.8, -8]],
 trilhante: [[0, -11.5], [3.6, -8.5], [10.5, 4], [9, 8], [-9, 8], [-10.5, 4], [-3.6, -8.5]],
 princesa: [[0, -12], [6, -6], [12, 0], [6, 6], [0, 12], [-6, 6], [-12, 0], [-6, -6]],
 coracao: [[0, -5.5], [3.5, -9.5], [8.5, -8.5], [10.5, -3.5], [8, 3], [0, 11.5], [-8, 3], [-10.5, -3.5], [-8.5, -8.5], [-3.5, -9.5]],
 estrela: Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6 - Math.PI / 2, r = i % 2 ? 6.8 : 12.5; return [Math.cos(a) * r, Math.sin(a) * r] as Ponto; }),
};
export const gemas = Object.fromEntries(CORTES.map(c => [c, facetar(contornos[c], [0, c === 'coracao' ? -.5 : 0], [1, .5])])) as Record<Corte, Faceta[]>;
