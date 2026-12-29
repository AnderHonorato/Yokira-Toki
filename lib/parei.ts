/** Onde quem não tem conta parou, guardado só neste aparelho. */
const CHAVE = 'yokira-parei', MAXIMO = 80;
type Linha = [episodio: string, segundos: number];
const ler = (): Linha[] => { try { const v = JSON.parse(localStorage.getItem(CHAVE) || '[]') as unknown; return Array.isArray(v) ? v.filter((l): l is Linha => Array.isArray(l) && typeof l[0] === 'string' && Number.isFinite(l[1])) : []; } catch { return []; } };
export const lerParei = (episodioId: string) => ler().find(l => l[0] === episodioId)?.[1] || 0;
export function guardarParei(episodioId: string, segundos: number) {
 try { localStorage.setItem(CHAVE, JSON.stringify([[episodioId, Math.floor(segundos)], ...ler().filter(l => l[0] !== episodioId)].slice(0, MAXIMO))); } catch { /* Sem armazenamento, só vale enquanto a página está aberta. */ }
}
/** O último servidor e o áudio que a pessoa escolheu. */
export type EscolhaFonte = { servidor: number; audio: '' | 'dublado' | 'legendado' };
export function lerFonte(): EscolhaFonte {
 try { const v = JSON.parse(localStorage.getItem('yokira-fonte') || '{}') as Partial<EscolhaFonte>; return { servidor: Number.isInteger(v.servidor) ? v.servidor! : -1, audio: v.audio === 'dublado' || v.audio === 'legendado' ? v.audio : '' }; } catch { return { servidor: -1, audio: '' }; }
}
export const guardarFonte = (m: Partial<EscolhaFonte>) => { try { localStorage.setItem('yokira-fonte', JSON.stringify({ ...lerFonte(), ...m })); } catch { /* Vale só agora. */ } };
