import type { Autor } from './servidor/comunidade-base';
export type { Autor };
export const REACOES = [
 { id: 'estilo', nome: 'Que estilo!', corte: 'princesa', cor: '#b99bff' }, { id: 'fera', nome: 'Fera!', corte: 'trilhante', cor: '#ff8a72' },
 { id: 'gosto', nome: 'Bom gosto', corte: 'coracao', cor: '#ff7fb2' }, { id: 'lenda', nome: 'Lenda', corte: 'estrela', cor: '#ffd479' },
] as const;
/** Reações rápidas nas mensagens. */
export const REACOES_MENSAGEM = [{ id: 'amei', nome: 'Amei', sinal: '❤️' }, { id: 'riso', nome: 'Ri demais', sinal: '😂' }, { id: 'fogo', nome: 'Fogo', sinal: '🔥' }, { id: 'uau', nome: 'Uau', sinal: '😮' }, { id: 'triste', nome: 'Triste', sinal: '😢' }, { id: 'palmas', nome: 'Palmas', sinal: '👏' }] as const;
export type ReacaoMensagem = { tipo: string; total: number; minha: number };
export type FeedItem = { tipo: 'emblema' | 'favorito' | 'topico' | 'assistindo'; alvo: string; extra: string; em: number; autor: Autor };
const relativo = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
export function haQuanto(em: number) {
 const s = (em - Date.now()) / 1000;
 for (const [unidade, tamanho] of [['day', 86400], ['hour', 3600], ['minute', 60]] as const) if (Math.abs(s) >= tamanho) return relativo.format(Math.round(s / tamanho), unidade);
 return 'agora';
}
