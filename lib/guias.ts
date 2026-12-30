/**
 * Ordem para assistir de cada história, com o que já foi lançado. Conferido em dezembro de 2026.
 * `t` é o número da temporada dentro do próprio título; `esta` é o filme ou série que a página mostra;
 * `antes` precisa ser visto primeiro e fica fora deste título; `extra` dá para pular sem perder a história.
 */
export type Parte = { nome: string; tipo: 'Série' | 'Filme' | 'Especial'; ano: number; eps?: number; t?: number; esta?: boolean; antes?: boolean; extra?: boolean };
const s = (nome: string, ano: number, eps: number, t?: number): Parte => ({ nome, tipo: 'Série', ano, eps, ...(t ? { t } : {}) });
const f = (nome: string, ano: number, mais: Partial<Parte> = {}): Parte => ({ nome, tipo: 'Filme', ano, ...mais });
const e = (nome: string, ano: number): Parte => ({ nome, tipo: 'Especial', ano, extra: true });
export const GUIAS: Record<string, Parte[]> = {
 haikyu: [s('1ª temporada', 2014, 25, 1), s('2ª temporada', 2015, 25, 2), s('3ª temporada', 2016, 10, 3), e('Terra contra Ar', 2020), s('4ª temporada: To the Top', 2020, 25, 4), f('A Batalha do Lixão', 2024)],
 'jujutsu-kaisen': [s('1ª temporada', 2020, 24, 1), f('Jujutsu Kaisen 0', 2021), s('2ª temporada', 2023, 23, 2), s('3ª temporada', 2026, 12, 3)],
 'mob-psycho-100': [s('1ª temporada', 2016, 12, 1), e('Reigen: o médium milagroso', 2018), s('2ª temporada', 2019, 13, 2), e('A primeira viagem da agência', 2019), s('3ª temporada', 2022, 12, 3)],
 bleach: [{ ...s('Bleach', 2004, 366), antes: true }, s('Thousand-Year Blood War, parte 1', 2022, 13, 1), s('Parte 2', 2023, 13, 2), s('Parte 3', 2024, 14, 3), s('Parte 4', 2026, 10, 4)],
 'chainsaw-man-reze': [{ ...s('Chainsaw Man', 2022, 12), antes: true }, f('O Filme: Arco da Reze', 2025, { esta: true })],
 naruto: [{ ...s('Naruto', 2002, 220), esta: true }, s('Naruto Shippuden', 2007, 500), f('The Last: Naruto o Filme', 2014)],
 'vinland-saga': [s('1ª temporada', 2019, 24, 1), s('2ª temporada', 2023, 24, 2)],
 frieren: [s('1ª temporada', 2023, 28, 1), s('2ª temporada', 2026, 10, 2)],
 'diarios-de-uma-apotecaria': [s('1ª temporada', 2023, 24, 1), s('2ª temporada', 2025, 24, 2), s('3ª temporada', 2026, 12, 3)],
 'steins-gate': [{ ...s('Steins;Gate', 2011, 24), esta: true }, f('Fuka Ryouiki no Déjà vu', 2013), s('Steins;Gate 0', 2018, 23)],
 'violet-evergarden': [{ ...s('Violet Evergarden', 2018, 13), esta: true }, e('Especial', 2018), f('Eternidade e a Boneca de Automemória', 2019), f('Violet Evergarden: O Filme', 2020)],
 'cowboy-bebop': [{ ...s('Cowboy Bebop', 1998, 26), esta: true }, f('Cowboy Bebop: O Filme', 2001)],
};
const ordinal = (n: number) => `${n}ª temporada`;
/** O que falta antes da primeira temporada disponível. `disponiveis` são os números das temporadas com vídeo no ar. */
export function faltaAntes(slug: string, disponiveis: readonly number[]): string | null {
 const guia = GUIAS[slug]; if (!guia) return null;
 const fora = guia.find(p => p.antes); if (fora) return `${fora.nome} (${fora.ano})`;
 if (!disponiveis.length) return null;
 const primeira = Math.min(...disponiveis), faltam = guia.filter(p => p.t && p.t < primeira);
 return faltam.length ? faltam.length > 1 ? `da ${faltam[0].t}ª à ${ordinal(faltam.at(-1)!.t!)}` : `a ${ordinal(faltam[0].t!)}` : null;
}
