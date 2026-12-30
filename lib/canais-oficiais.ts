/** Canais de quem tem os direitos dos animes. Só eles aparecem na busca de vídeos do painel. */
export const CANAIS = [
 { id: 'UCVc-JLY3Db6-O48y7TS4N7Q', nome: 'Crunchyroll Brasil', idioma: 'português' },
 { id: 'UCwAgZeWnXCG4IuGAfnCDFCg', nome: 'Anime Onegai', idioma: 'português e espanhol' },
 { id: 'UCTOaq4HfNMstuJfZxHszxgw', nome: 'Sato Company', idioma: 'português' },
 { id: 'UCGbshtvS9t-8CW11W7TooQg', nome: 'Muse Asia', idioma: 'inglês' },
 { id: 'UC0wNSTMWIL3qaorLx0jie6A', nome: 'Ani-One Asia', idioma: 'inglês' },
 { id: 'UCPZkYpT5XIUou8sV8zk-3jQ', nome: 'RetroCrush', idioma: 'inglês' },
 { id: 'UCejtUitnpnf8Be-v5NuDSLw', nome: 'GundamInfo', idioma: 'inglês' },
 { id: 'UCdAHaWcKdpbT5XkN2Er6BUQ', nome: 'One Piece oficial', idioma: 'japonês e inglês' },
 { id: 'UCTTv0NxWnJsNzAY3Ivj61zg', nome: 'Toei Animation', idioma: 'inglês' },
] as const;
/** `brasil` é nulo quando não dá para saber sem abrir o vídeo. */
export type VideoOficial = { id: string; canal: string; titulo: string; em: number; segundos: number; brasil: boolean | null };
const limpar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Todas as palavras de peso do pedido precisam estar no título. */
export function combina(titulo: string, busca: string) { const t = ` ${limpar(titulo)} `, p = limpar(busca).split(' ').filter(x => x.length > 2 || /^\d+$/.test(x)); return !!p.length && p.every(x => t.includes(x.length > 3 ? x : ` ${x} `)); }
export const buscaNoCanal = (canal: string, busca: string) => `https://www.youtube.com/channel/${canal}/search?query=${encodeURIComponent(busca)}`;
