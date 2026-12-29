import { obterConquista } from './conquistas';

/** Cada efeito tem um visual próprio em frase-perfil.css. */
export type EfeitoFrase = 'luz' | 'sakura' | 'gelo' | 'chama' | 'cosmos' | 'veneno';
export type FraseEfeito = { texto: string; efeito: EfeitoFrase; nivel?: number; conquista?: string; yokira?: boolean };
export type FraseTrancada = { texto: string; efeito: EfeitoFrase; como: string };
/** O texto identifica a frase: é ele que fica salvo no perfil. */
export const FRASES: readonly FraseEfeito[] = [
 { texto: 'Só mais um episódio…', efeito: 'luz', nivel: 3 },
 { texto: 'Toda lenda tem um primeiro episódio.', efeito: 'sakura', nivel: 8 },
 { texto: 'Silêncio. A abertura começou.', efeito: 'gelo', nivel: 15 },
 { texto: 'Meu poder está despertando!', efeito: 'chama', nivel: 25 },
 { texto: 'Eu não durmo, eu maratono.', efeito: 'luz', nivel: 40 },
 { texto: 'O destino que me alcance.', efeito: 'chama', nivel: 60 },
 { texto: 'Além de qualquer limite.', efeito: 'cosmos', nivel: 80 },
 { texto: 'Eu sou o infinito.', efeito: 'cosmos', nivel: 100 },
 { texto: 'Ninguém assiste sem companhia.', efeito: 'sakura', conquista: 'primeiro-vinculo' },
 { texto: 'Minha presença já é um aviso.', efeito: 'chama', conquista: 'presenca-lendaria' },
 { texto: 'O veneno corre em mim.', efeito: 'veneno', yokira: true },
 { texto: 'A noite obedece ao meu nome.', efeito: 'veneno', yokira: true },
 { texto: 'Das sombras, eu reino.', efeito: 'veneno', yokira: true },
 { texto: 'Sangue roxo, alma de anime.', efeito: 'veneno', yokira: true },
 { texto: 'A serpente nunca dorme.', efeito: 'veneno', yokira: true },
];
export const obterFrase = (texto?: string) => FRASES.find(f => f.texto === texto);
type Fatos = { nivel: number; obtidas: Set<string>; yokira: boolean };
export const fraseLiberada = (f: FraseEfeito, fatos: Fatos) => f.yokira ? fatos.yokira : f.conquista ? fatos.obtidas.has(f.conquista) : fatos.nivel >= (f.nivel || 1);
export const comoGanhar = (f: FraseEfeito) => f.yokira ? 'Plano Yokira' : f.conquista ? obterConquista(f.conquista)?.titulo || 'Conquista' : `Nível ${f.nivel}`;
/** Depois que o plano acaba, a frase dele some do perfil e volta sozinha se a pessoa renovar. */
export const fraseVisivel = (texto: string, yokira: boolean) => obterFrase(texto)?.yokira && !yokira ? '' : texto;
