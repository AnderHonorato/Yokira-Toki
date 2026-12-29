/** Trilhas do som ambiente. Nada é gravado: cada tema é uma receita que o aparelho toca na hora, sem voz e sem repetir igual. */
export type Textura = 'chuva' | 'vento' | 'mar' | 'noite' | 'vinil' | 'brasa';
export type Timbre = 'koto' | 'piano' | 'caixinha' | 'sino' | 'flauta';
export type TemaSom = {
 id: string; nome: string; cor: string; /** Nota mais grave, em MIDI. */ tom: number; escala: readonly number[]; /** Graus da escala de cada acorde. */ acordes: readonly (readonly number[])[];
 bpm: number; melodia: Timbre; /** De 0 a 1: quantas notas a melodia toca. */ densidade: number; oitava: number; pad: number; brilho: number; ritmo?: 'lofi' | 'taiko' | 'pulso' | 'relogio'; textura?: Textura; genero?: string;
};
const MAIOR = [0, 2, 4, 5, 7, 9, 11], MENOR = [0, 2, 3, 5, 7, 8, 10], DORICO = [0, 2, 3, 5, 7, 9, 10], LIDIO = [0, 2, 4, 6, 7, 9, 11], HARMONICA = [0, 2, 3, 5, 7, 8, 11], FRIGIO = [0, 1, 3, 5, 7, 8, 10];
const REAL = [[3, 5, 7, 9], [4, 6, 8, 10], [2, 4, 6, 8], [5, 7, 9, 11]], CALMO = [[0, 2, 4, 6], [5, 7, 9, 11], [3, 5, 7, 9], [4, 6, 7, 11]], SOMBRA = [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]], PAIRA = [[0, 4, 8], [3, 7, 11], [1, 4, 8], [0, 4, 9]];
export const TEMAS_GERAIS: readonly TemaSom[] = [
 { id: 'sakura', nome: 'Sakura', cor: '#ff9ec4', tom: 50, escala: MAIOR, acordes: REAL, bpm: 72, melodia: 'koto', densidade: .5, oitava: 2, pad: .8, brilho: 1500, textura: 'vento' },
 { id: 'lofi', nome: 'Lo-fi da noite', cor: '#8f7bff', tom: 48, escala: MAIOR, acordes: REAL, bpm: 76, melodia: 'piano', densidade: .45, oitava: 1, pad: .55, brilho: 900, ritmo: 'lofi', textura: 'vinil' },
 { id: 'chuva', nome: 'Chuva em Tóquio', cor: '#5aa9ff', tom: 45, escala: DORICO, acordes: CALMO, bpm: 60, melodia: 'piano', densidade: .32, oitava: 2, pad: .7, brilho: 1000, textura: 'chuva' },
 { id: 'templo', nome: 'Templo', cor: '#e8c37a', tom: 43, escala: DORICO, acordes: PAIRA, bpm: 54, melodia: 'flauta', densidade: .26, oitava: 2, pad: .9, brilho: 1100, ritmo: 'taiko', textura: 'noite' },
 { id: 'festival', nome: 'Festival', cor: '#ff8a4c', tom: 50, escala: MAIOR, acordes: CALMO, bpm: 96, melodia: 'caixinha', densidade: .6, oitava: 2, pad: .5, brilho: 2000, ritmo: 'pulso' },
 { id: 'estrelas', nome: 'Céu estrelado', cor: '#7ee0ff', tom: 48, escala: LIDIO, acordes: PAIRA, bpm: 58, melodia: 'sino', densidade: .34, oitava: 3, pad: 1, brilho: 1700, textura: 'mar' },
];
/** Um tema por categoria, no clima dela. */
export const TEMAS_CATEGORIA: readonly TemaSom[] = [
 { id: 'cat-acao', genero: 'acao', nome: 'Ação', cor: '#ff6a4a', tom: 45, escala: MENOR, acordes: SOMBRA, bpm: 104, melodia: 'koto', densidade: .62, oitava: 2, pad: .6, brilho: 1600, ritmo: 'taiko' },
 { id: 'cat-aventura', genero: 'aventura', nome: 'Aventura', cor: '#38c9a0', tom: 50, escala: MAIOR, acordes: CALMO, bpm: 92, melodia: 'flauta', densidade: .5, oitava: 2, pad: .8, brilho: 1900, ritmo: 'pulso', textura: 'vento' },
 { id: 'cat-sobrenatural', genero: 'sobrenatural', nome: 'Sobrenatural', cor: '#a78bff', tom: 44, escala: HARMONICA, acordes: SOMBRA, bpm: 62, melodia: 'sino', densidade: .34, oitava: 2, pad: 1, brilho: 1100, textura: 'vento' },
 { id: 'cat-comedia', genero: 'comedia', nome: 'Comédia', cor: '#ffc93c', tom: 53, escala: MAIOR, acordes: CALMO, bpm: 112, melodia: 'caixinha', densidade: .66, oitava: 2, pad: .35, brilho: 2200, ritmo: 'pulso' },
 { id: 'cat-drama', genero: 'drama', nome: 'Drama', cor: '#5aa2ff', tom: 45, escala: MENOR, acordes: CALMO, bpm: 58, melodia: 'piano', densidade: .38, oitava: 2, pad: .9, brilho: 1000, textura: 'chuva' },
 { id: 'cat-fantasia', genero: 'fantasia', nome: 'Fantasia', cor: '#8b6dff', tom: 50, escala: LIDIO, acordes: REAL, bpm: 74, melodia: 'caixinha', densidade: .5, oitava: 3, pad: 1, brilho: 1800 },
 { id: 'cat-psicologico', genero: 'psicologico', nome: 'Psicológico', cor: '#ff7ac0', tom: 43, escala: HARMONICA, acordes: PAIRA, bpm: 66, melodia: 'piano', densidade: .28, oitava: 2, pad: .9, brilho: 800, ritmo: 'relogio' },
 { id: 'cat-scifi', genero: 'scifi', nome: 'Sci-Fi', cor: '#38d6ff', tom: 46, escala: DORICO, acordes: PAIRA, bpm: 84, melodia: 'sino', densidade: .55, oitava: 2, pad: 1, brilho: 2100, ritmo: 'pulso' },
 { id: 'cat-suspense', genero: 'suspense', nome: 'Suspense', cor: '#ff9a3d', tom: 41, escala: FRIGIO, acordes: SOMBRA, bpm: 72, melodia: 'koto', densidade: .24, oitava: 2, pad: .9, brilho: 750, ritmo: 'relogio' },
 { id: 'cat-romance', genero: 'romance', nome: 'Romance', cor: '#ff5f8f', tom: 50, escala: MAIOR, acordes: REAL, bpm: 66, melodia: 'piano', densidade: .46, oitava: 2, pad: .8, brilho: 1300 },
 { id: 'cat-cotidiano', genero: 'cotidiano', nome: 'Slice of Life', cor: '#8fd46a', tom: 53, escala: MAIOR, acordes: CALMO, bpm: 80, melodia: 'piano', densidade: .45, oitava: 1, pad: .5, brilho: 1300, ritmo: 'lofi' },
 { id: 'cat-misterio', genero: 'misterio', nome: 'Mistério', cor: '#6f83ff', tom: 44, escala: DORICO, acordes: SOMBRA, bpm: 64, melodia: 'caixinha', densidade: .32, oitava: 2, pad: .8, brilho: 950, textura: 'noite' },
 { id: 'cat-esporte', genero: 'esporte', nome: 'Esporte', cor: '#4fd36b', tom: 48, escala: MAIOR, acordes: REAL, bpm: 108, melodia: 'koto', densidade: .55, oitava: 2, pad: .6, brilho: 1900, ritmo: 'taiko' },
 { id: 'cat-terror', genero: 'terror', nome: 'Terror', cor: '#e2344e', tom: 38, escala: FRIGIO, acordes: PAIRA, bpm: 46, melodia: 'caixinha', densidade: .2, oitava: 3, pad: 1, brilho: 520, textura: 'brasa' },
];
export const TEMAS_SOM = [...TEMAS_GERAIS, ...TEMAS_CATEGORIA];
export const temaSom = (id: string) => TEMAS_SOM.find(t => t.id === id) || TEMAS_GERAIS[0];
export const temaDaCategoria = (genero?: string) => TEMAS_CATEGORIA.find(t => t.genero === genero);
/** Nota MIDI do grau, subindo de oitava quando passa da escala. */
export const nota = (t: Pick<TemaSom, 'tom' | 'escala'>, grau: number) => t.tom + t.escala[((grau % 7) + 7) % 7] + 12 * Math.floor(grau / 7);
/** Frase de 16 tempos: motivo, repetição, variação e descanso. É a repetição que faz soar como música. */
export function compor(t: TemaSom, acorde: readonly number[], sorteio: () => number, anterior?: readonly (number | null)[]): (number | null)[] {
 const forte = (i: number) => i % 8 === 0 ? .4 : i % 4 === 0 ? .25 : i % 2 === 0 ? .05 : -.3;
 const base: (number | null)[] = anterior && sorteio() < .6 ? [...anterior.slice(0, 8)] : [];
 let g = acorde[Math.floor(sorteio() * acorde.length)];
 for (let i = base.length; i < 8; i++) {
  if (sorteio() > t.densidade + forte(i)) { base.push(null); continue; }
  g = i % 4 === 0 ? acorde.reduce((a, b) => Math.abs(b - g) < Math.abs(a - g) ? b : a) : g + [-2, -1, -1, 1, 1, 2][Math.floor(sorteio() * 6)];
  g = Math.max(0, Math.min(13, g)); base.push(g);
 }
 const perto = (n: number | null) => n === null ? null : acorde.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a);
 return [...base.map((n, i) => i % 4 === 0 ? perto(n) : n), ...base.map((n, i) => i > 5 ? null : i % 4 === 0 ? perto(n === null ? null : n + 1) : n)];
}
