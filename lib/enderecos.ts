/** Endereços limpos para as páginas que os buscadores visitam. As demais seguem em /?p=. */
export const PAGINAS_PUBLICAS: Record<string, string> = { acervo: 'catalogo', agenda: 'agenda', 'top-100': 'top100', editorial: 'editorial', forum: 'forum', comunidade: 'comunidade', jogos: 'jogos', clubes: 'clubes', novidades: 'notas' };
export const paraSlug = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
type Titulo = { id: string; slug: string; generos: string[] };
export function lerEndereco(caminho: string, busca: string, catalogo: readonly Titulo[]): URLSearchParams {
 const p = new URLSearchParams(busca), [a = '', b = ''] = caminho.split('/').filter(Boolean).map(x => { try { return decodeURIComponent(x); } catch { return x; } });
 if (!a) return p;
 if (a === 'anime' && b) { p.set('p', 'titulo'); p.set('id', b); }
 else if (a === 'editorial' && b) { p.set('p', 'editorial'); p.set('artigo', b); }
 else if (a === 'genero' && b) { p.set('p', 'catalogo'); p.set('genero', catalogo.flatMap(t => t.generos).find(g => paraSlug(g) === b) || b); }
 else p.set('p', PAGINAS_PUBLICAS[a] || a);
 return p;
}
export function montarEndereco(params: URLSearchParams, catalogo: readonly Titulo[]): string {
 const r = new URLSearchParams(params), p = r.get('p') || 'inicio', fim = (c: string) => c + (r.size ? '?' + r : '');
 if (p === 'inicio') { r.delete('p'); return fim('/'); }
 if (p === 'titulo') { const t = catalogo.find(x => x.id === r.get('id') || x.slug === r.get('id')); if (t) { r.delete('p'); r.delete('id'); return fim('/anime/' + encodeURIComponent(t.slug)); } }
 const nome = Object.keys(PAGINAS_PUBLICAS).find(k => PAGINAS_PUBLICAS[k] === p);
 if (!nome) return fim('/');
 r.delete('p'); const g = r.get('genero'), s = g && paraSlug(g);
 if (p === 'editorial' && /^[a-z0-9-]+$/.test(r.get('artigo') || '')) { const artigo = r.get('artigo'); r.delete('artigo'); return fim('/editorial/' + artigo); }
 if (p === 'catalogo' && s && !g.includes(',') && r.size === 1) { r.delete('genero'); return '/genero/' + s; }
 return fim('/' + nome);
}
/** Título e descrição que aparecem na aba do navegador e nos buscadores. */
export const TEXTOS: Record<string, [string, string]> = {
 catalogo: ['Acervo de animes, séries e filmes', 'Encontre seu próximo anime por gênero, ano, formato e nota.'],
 agenda: ['Agenda de animes: o que está no ar', 'Acompanhe os animes em exibição e os próximos lançamentos.'],
 top100: ['Top 100: os animes mais bem avaliados', 'O ranking dos animes com as melhores notas.'],
 editorial: ['Editorial: guias e matérias de anime', 'Guias para começar, curadorias e reflexões sobre animes.'],
 forum: ['Fórum de animes', 'Converse sobre animes, teorias e indicações com outros fãs.'],
 comunidade: ['Comunidade de fãs de anime', 'Veja quem está por aqui e o que a comunidade anda assistindo.'],
 jogos: ['Jogos de anime: corrida, memória, quiz e duelo', 'Doze jogos rápidos de anime: corrida do gato, corte ninja, memória, quebra-cabeça, quiz, duelo e mais.'],
 clubes: ['Clubes de anime', 'Grupos para conversar sobre cada anime.'],
 notas: ['Notas de atualização', 'O que mudou no site, da mais nova para a mais antiga.'],
};
export const tituloDaPagina = (p: string, t?: { nome: string; ano: number }, genero = '') => t ? `${t.nome} (${t.ano}): sinopse, episódios e nota` : genero ? `Animes de ${genero}` : TEXTOS[p]?.[0] || '';
/** Buscadores não clicam em janelas: para eles, o conteúdo aparece direto. */
export const ehRobo = () => typeof navigator !== 'undefined' && /bot\b|crawl|spider|slurp|mediapartners|inspectiontool|lighthouse/i.test(navigator.userAgent);
