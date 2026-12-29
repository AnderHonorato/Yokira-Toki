import { origem } from '../pagina';
export const dynamic = 'force-dynamic';
export const GET = () => new Response(`User-agent: *\nAllow: /\nDisallow: /api/\nAllow: /api/midia\n\nSitemap: ${origem()}/sitemap.xml\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
