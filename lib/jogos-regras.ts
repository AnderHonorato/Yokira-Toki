/** Regras que o servidor e o aparelho compartilham, para quem tem e quem não tem conta jogar igual. */
export const ARCADE = ['memoria', 'capa', 'puzzle', 'maiormenor', 'ninja', 'corrida'] as const;
export type ModoArcade = typeof ARCADE[number];
export const MODOS = ['corrida', 'ninja', 'memoria', 'capa', 'puzzle', 'maiormenor', 'adivinhe', 'quiz', 'duelo', 'torneio', 'gacha', 'tier'] as const;
export type Modo = typeof MODOS[number];
export const ehArcade = (m: unknown): m is ModoArcade => ARCADE.includes(m as ModoArcade);
export const PONTOS_MAXIMOS = 99_999;
type Ficha = { ano: number; tipo: string; generos: readonly string[] };
/** O palpite comparado com a resposta: 1 quer dizer que a resposta é mais nova; -1, mais antiga. */
export type Pista = { ano: -1 | 0 | 1; tipo: boolean; generos: string[] };
export function compararPalpite(resposta: Ficha, palpite: Ficha): Pista { return { ano: Math.sign(resposta.ano - palpite.ano) as Pista['ano'], tipo: resposta.tipo === palpite.tipo, generos: palpite.generos.filter(g => resposta.generos.includes(g)) }; }
export type Dica = { tipo: string; generos: string[]; totalGeneros: number; ano?: number };
/** Cada erro abre mais uma pista: primeiro os gêneros, o ano só no fim. */
export function abrirDica(d: Ficha, erros: number, fim: boolean): Dica { return { tipo: d.tipo, generos: d.generos.slice(0, fim ? undefined : 1 + erros), totalGeneros: d.generos.length, ...(fim || erros >= 4 ? { ano: d.ano } : {}) }; }
