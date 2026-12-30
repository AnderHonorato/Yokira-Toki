import { semAcento } from './acervo-util';
import { abrirDica, compararPalpite, type Pista } from './jogos-regras';
/** Jogos sem conta: rodam no aparelho, com as mesmas respostas que o servidor daria, e não valem XP. */
type T = { id: string; nome: string; sinopse: string; ano: number; tipo: string; generos: string[] };
type Dados = Record<string, unknown>;
type Partida = { modo: string; alvo?: T; tentativas: { tituloId: string; acertou: boolean; pista?: Pista }[]; perguntas: { alvo: T; opcoes: string[] }[]; indice: number; pontos: number; fila: string[]; proxima: string[]; rodada: number; duelos: number };
const misturar = <X>(l: readonly X[], sorte: () => number) => { const c = [...l]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(sorte() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; };
export function novaPartida(modo: string, catalogo: readonly T[], sorte: () => number = Math.random): Partida {
 const c = misturar(catalogo, sorte), p: Partida = { modo, tentativas: [], perguntas: [], indice: 0, pontos: 0, fila: [], proxima: [], rodada: 1, duelos: 20 };
 if (modo === 'adivinhe') p.alvo = c[0];
 if (modo === 'quiz') p.perguntas = c.slice(0, 5).map(alvo => ({ alvo, opcoes: misturar([alvo.id, ...misturar(catalogo.filter(t => t.id !== alvo.id), sorte).slice(0, 3).map(t => t.id)], sorte) }));
 if (modo === 'torneio') p.fila = c.slice(0, 8).map(t => t.id);
 return p;
}
/** A sinopse não entrega o nome do anime na pergunta. */
export const semNome = (t: { nome: string; sinopse: string }) => { const partes = semAcento(t.nome).split(/[^a-z0-9]+/).filter(x => x.length > 3); return t.sinopse.split(/(\s+)/).map(x => partes.some(n => semAcento(x).includes(n)) ? '…' : x).join(''); };
export function verPartida(p: Partida): Dados {
 if (p.modo === 'adivinhe') { const ganhou = p.tentativas.some(t => t.acertou), concluido = ganhou || p.tentativas.length >= 6; return { dica: p.alvo && abrirDica(p.alvo, p.tentativas.length, concluido), tentativas: p.tentativas, limite: 6, ganhou, concluido, ...(concluido ? { respostaId: p.alvo?.id } : {}) }; }
 if (p.modo === 'quiz') { const q = p.perguntas[p.indice]; return { indice: p.indice, pontos: p.pontos, concluido: !q, ...(q ? { pergunta: { sinopse: semNome(q.alvo), opcoes: q.opcoes } } : {}) }; }
 if (p.modo === 'torneio') return p.fila.length + p.proxima.length === 1 ? { campeaoId: [...p.fila, ...p.proxima][0], concluido: true } : { par: p.fila.slice(0, 2), rodada: p.rodada };
 return { restantes: p.duelos };
}
export function jogar(p: Partida, tituloId: string, catalogo: readonly T[] = []): { partida: Partida; jogo: Dados } {
 const n: Partida = { ...p }, palpite = catalogo.find(t => t.id === tituloId); let extra: Dados = {};
 if (p.modo === 'adivinhe') { if (!verPartida(p).concluido) n.tentativas = [...p.tentativas, { tituloId, acertou: tituloId === p.alvo?.id, ...(p.alvo && palpite ? { pista: compararPalpite(p.alvo, palpite) } : {}) }]; }
 else if (p.modo === 'quiz') { const q = p.perguntas[p.indice]; if (q) { const acertou = q.alvo.id === tituloId; n.pontos = p.pontos + Number(acertou); n.indice = p.indice + 1; extra = { ultima: { acertou, respostaId: q.alvo.id } }; } }
 else if (p.modo === 'torneio') { if (p.fila.slice(0, 2).includes(tituloId) && p.fila.length > 1) { n.fila = p.fila.slice(2); n.proxima = [...p.proxima, tituloId]; if (!n.fila.length && n.proxima.length > 1) { n.fila = n.proxima; n.proxima = []; n.rodada = p.rodada + 1; } } }
 else if (p.modo === 'duelo') n.duelos = Math.max(0, p.duelos - 1);
 return { partida: n, jogo: { ...verPartida(n), ...extra } };
}
