import { PAGINAS_PUBLICAS, paraSlug } from '../../lib/enderecos';
import { situacaoDaPagina } from '../../lib/site-config';
import { acervo, obterSite, origem } from '../pagina';

export const dynamic = 'force-dynamic';
export async function GET() {
 const [{ catalogo, editoriais }, site] = await Promise.all([acervo(), obterSite()]), base = origem(), abertas = Object.keys(PAGINAS_PUBLICAS).filter(k => situacaoDaPagina(site, PAGINAS_PUBLICAS[k]) === 'aberta');
 const caminhos = ['/', ...abertas.map(k => '/' + k), ...new Set(catalogo.flatMap(t => t.generos).map(g => '/genero/' + paraSlug(g))), ...catalogo.map(t => '/anime/' + encodeURIComponent(t.slug)), ...(abertas.includes('editorial') ? editoriais.map(e => '/editorial/' + e.id) : []), '/sobre', '/contato', '/privacidade', '/termos'];
 return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${caminhos.map(c => ` <url><loc>${(base + c).replace(/&/g, '&amp;')}</loc></url>`).join('\n')}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
