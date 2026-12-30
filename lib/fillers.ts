/** Episódios que não vêm do mangá, pela numeração corrida da série. A equipe pode corrigir cada um pelo player. */
export const FILLERS: Record<string, string> = {
 naruto: '26,97,101-106,136-140,143-219',
 'one-piece': '54-60,98-99,102,131-143,196-206,220-225,279-283,291-292,303,317-319,326-336,382-384,406-407,426-429,457-458,492,542,575-578,590,626-627,747-750,780-782,895-896,907,1029-1030',
};
export const ehFiller = (slug: string, numero: number) => !!FILLERS[slug]?.split(',').some(x => { const [a, b = a] = x.split('-').map(Number); return numero >= a && numero <= b; });
type Ep = { id: string; numero: number; temporadaId: string | null };
/** Só confia no número quando ele é corrido: uma temporada que recomeça do 1 não bate com a lista. */
export function marcarFillers<T extends Ep>(slug: string, episodios: readonly T[], temporadas: readonly { id: string; numero: number }[], manuais: ReadonlyMap<string, boolean>): (T & { filler?: true })[] {
 const numeros = new Set(episodios.map(e => e.numero)), corrida = numeros.size === episodios.length && temporadas.every(t => t.numero === 1 || Math.min(Infinity, ...episodios.filter(e => e.temporadaId === t.id).map(e => e.numero)) > 1);
 return episodios.map(e => (manuais.get(e.id) ?? (corrida && ehFiller(slug, e.numero))) ? { ...e, filler: true } : e);
}
const CHAVE = 'yokira-pular-filler', EVENTO = 'yokira:filler';
export const pulaFiller = () => { try { return localStorage.getItem(CHAVE) === '1'; } catch { return false; } };
export function mudarPulaFiller(sim: boolean) { try { localStorage.setItem(CHAVE, sim ? '1' : '0'); } catch { /* Sem armazenamento, não há o que lembrar. */ } dispatchEvent(new Event(EVENTO)); }
export const ouvirFiller = (f: () => void) => { addEventListener(EVENTO, f); return () => removeEventListener(EVENTO, f); };
/** O próximo da fila, passando por cima dos fillers quando a pessoa pediu. */
export const proximoEpisodio = <T extends { filler?: boolean }>(lista: readonly T[], indice: number, pular: boolean) => indice < 0 ? undefined : lista.slice(indice + 1).find(x => !pular || !x.filler);
