import { cache } from 'react';
import type { Metadata } from 'next';
import { env } from 'cloudflare:workers';
import Portal from './portal';
import { getDb } from '../db';
import { comReserva } from '../lib/servidor/guardado';
import { obterAcervo } from '../lib/servidor/catalogo-administrativo';
import { obterAparencia } from '../lib/servidor/aparencia';
import { catalogo, editoriais } from '../lib/catalogo';
import { listarVigentes } from '../lib/servidor/comunicados';
import { lerSite } from '../lib/servidor/site';
import { SITE_PADRAO, situacaoDaPagina, sitePublico } from '../lib/site-config';
import { clienteAdsense, obterPublicidade } from '../lib/servidor/publicidade';
import { recorteDoAcervo } from '../lib/acervo-partes';
import { PAGINAS_PUBLICAS, TEXTOS, montarEndereco, tituloDaPagina } from '../lib/enderecos';

/** Uma leitura por visita; sem banco, vale o que vem no próprio código. */
export const obterSite = cache(async () => { try { return await lerSite(getDb()); } catch { return SITE_PADRAO; } });
export const acervo = cache(async () => { try { return await comReserva('acervo', () => obterAcervo(getDb())); } catch { console.error('ACERVO-03'); return { catalogo, editoriais }; } });
/** Endereço oficial do site, usado em links para buscadores. */
export function origem() { const v = env as unknown as Record<string, string | undefined>; try { return new URL(v.SITE_URL || v.BETTER_AUTH_URL || '').origin; } catch { return 'https://yokira.yokira.workers.dev'; } }

export async function metadados(params: URLSearchParams): Promise<Metadata> {
 const [site, { catalogo: lista, editoriais: textos }] = await Promise.all([obterSite(), acervo()]), { nome } = site, p = params.get('p') || 'inicio', base = origem();
 const t = p === 'titulo' ? lista.find(x => x.id === params.get('id') || x.slug === params.get('id')) : undefined, genero = p === 'catalogo' ? params.get('genero') || '' : '', existe = !genero || lista.some(x => x.generos.includes(genero));
 const artigo = p === 'editorial' ? textos.find(e => e.id === params.get('artigo')) : undefined;
 const publica = p === 'inicio' || !!t || (Object.values(PAGINAS_PUBLICAS).includes(p) && existe && situacaoDaPagina(site, p) === 'aberta');
 const titulo = artigo?.titulo || tituloDaPagina(p, t, genero), descricao = artigo ? artigo.resumo : t ? `${t.sinopse} ${t.generos.join(', ')}${t.episodios ? `, ${t.episodios} episódios` : ''}.` : genero ? `Os melhores animes de ${genero} para assistir, com sinopse, nota e episódios.` : TEXTOS[p]?.[1] || site.descricao;
 // Filtros e buscas apontam para a página principal, para não virarem páginas repetidas.
 const limpo = new URLSearchParams({ p, ...(t ? { id: t.id } : {}), ...(genero ? { genero } : {}), ...(artigo ? { artigo: artigo.id } : {}) }), canonico = base + montarEndereco(limpo, lista), larga = !artigo && (!t || (catalogo.some(c => c.slug === t.slug && c.poster === t.poster))), arte = larga ? `/arte/partilha/${t?.slug || 'yokira'}.jpg` : t?.poster || artigo?.imagem || '/arte/partilha/yokira.jpg', imagem = new URL(arte, base).href, completo = titulo ? `${titulo} | ${nome}` : `${nome}: animes, filmes e séries`;
 return {
  metadataBase: new URL(base), title: completo, description: descricao.slice(0, 200), robots: publica && !site.manutencao.ligada ? { index: true, follow: true, 'max-image-preview': 'large' } : { index: false, follow: true },
  ...(publica ? { alternates: { canonical: canonico } } : {}), openGraph: { type: t ? 'video.other' : artigo ? 'article' : 'website', siteName: nome, title: titulo || nome, description: descricao.slice(0, 200), locale: 'pt_BR', images: [{ url: imagem, alt: t?.nome || nome, ...(larga ? { width: 1200, height: 630 } : {}) }], ...(publica ? { url: canonico } : {}) }, twitter: { card: larga ? 'summary_large_image' : 'summary', title: titulo || nome, description: descricao.slice(0, 200), images: [imagem] },
  ...(site.buscadores.google || site.buscadores.bing ? { verification: { ...(site.buscadores.google ? { google: site.buscadores.google } : {}), ...(site.buscadores.bing ? { other: { 'msvalidate.01': site.buscadores.bing } } : {}) } } : {}),
  // O AdSense confere esta marca para liberar o site, antes mesmo de existir um bloco.
  ...(clienteAdsense(site) ? { other: { 'google-adsense-account': clienteAdsense(site)! } } : {}),
  ...(nome === SITE_PADRAO.nome ? {} : { appleWebApp: { capable: true, title: nome, statusBarStyle: 'black-translucent' as const } }),
 };
}
/** O mesmo conteúdo da tela, no formato que os buscadores leem. */
function dadosEstruturados(params: URLSearchParams, nome: string, lista: typeof catalogo, textos: typeof editoriais) {
 const base = origem(), p = params.get('p') || 'inicio', t = p === 'titulo' ? lista.find(x => x.id === params.get('id') || x.slug === params.get('id')) : undefined, link = (q: Record<string, string>) => base + montarEndereco(new URLSearchParams(q), lista);
 const trilha = (itens: [string, string][]) => ({ '@type': 'BreadcrumbList', itemListElement: itens.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
 if (t) return [{ '@type': t.tipo === 'Filme' ? 'Movie' : 'TVSeries', name: t.nome, description: t.sinopse, image: new URL(t.poster, base).href, genre: t.generos, datePublished: String(t.ano), url: link({ p: 'titulo', id: t.id }), ...(t.tipo !== 'Filme' && t.episodios ? { numberOfEpisodes: t.episodios } : {}) }, trilha([[nome, base + '/'], ['Acervo', link({ p: 'catalogo' })], [t.nome, link({ p: 'titulo', id: t.id })]])];
 const a = p === 'editorial' ? textos.find(e => e.id === params.get('artigo')) : undefined;
 if (a) return [{ '@type': 'Article', headline: a.titulo, description: a.resumo, image: new URL(a.imagem, base).href, datePublished: a.data, inLanguage: 'pt-BR', author: { '@type': 'Organization', name: nome }, publisher: { '@type': 'Organization', name: nome }, url: link({ p: 'editorial', artigo: a.id }) }, trilha([[nome, base + '/'], ['Editorial', link({ p: 'editorial' })], [a.titulo, link({ p: 'editorial', artigo: a.id })]])];
 if (p === 'catalogo') { const g = params.get('genero'), itens = lista.filter(x => !g || x.generos.includes(g)).slice(0, 50); return [{ '@type': 'ItemList', name: g ? `Animes de ${g}` : 'Acervo', itemListElement: itens.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.nome, url: link({ p: 'titulo', id: x.id }) })) }]; }
 if (p === 'inicio') return [{ '@type': 'WebSite', name: nome, url: base + '/', inLanguage: 'pt-BR' }, { '@type': 'Organization', name: nome, url: base + '/', logo: base + '/marca/app-512.png' }];
 return null;
}
export async function Pagina({ params }: { params: URLSearchParams }) {
 const [acervoInicial, aparenciaInicial, site, avisos] = await Promise.all([acervo(), (async () => obterAparencia(getDb()))().catch(() => undefined), obterSite(), (async () => (await listarVigentes(getDb(), null)).filter(c => c.formato === 'faixa'))().catch(() => [])]), dados = dadosEstruturados(params, site.nome, acervoInicial.catalogo as typeof catalogo, acervoInicial.editoriais);
 return <>{dados && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@graph': dados }).replace(/</g, '\\u003c') }}/>}<Portal siteInicial={sitePublico(site)} parametrosIniciais={params.toString()} acervoInicial={recorteDoAcervo(acervoInicial, params)} aparenciaInicial={aparenciaInicial} avisosIniciais={avisos} publicidade={obterPublicidade(site)}/></>;
}
export type Busca = Promise<Record<string, string | string[] | undefined>>;
export async function lerBusca(busca: Busca) {
 const p = new URLSearchParams();
 for (const [chave, valor] of Object.entries(await busca || {})) { const v = Array.isArray(valor) ? valor[0] : valor; if (v !== undefined) p.set(chave, v); }
 return p;
}
