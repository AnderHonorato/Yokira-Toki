const PROVEDORES = [
    { id: 'superanimes', nome: 'SuperAnimes', dominios: ['superanimes.org', 'superanimes.com.br'] },
    { id: 'redecanais', nome: 'RedeCanais', dominios: ['redecanais.now'] },
] as const;

export type ResultadoFonteAnime = { provedor: string; titulo: string; url: string; resumo: string };

function decodificarHtml(valor: string): string {
    return valor.replace(/&amp;/g, '&').replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
        .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
        .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}
function textoHtml(valor: string): string {
    return decodificarHtml(valor.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')).trim();
}
function urlResultado(href: string, dominios: readonly string[]): string | null {
    try {
        let url = new URL(decodificarHtml(href), 'https://html.duckduckgo.com');
        if (url.hostname.endsWith('duckduckgo.com')) {
            const destino = url.searchParams.get('uddg');
            if (!destino) return null;
            url = new URL(destino);
        }
        const host = url.hostname.toLowerCase().replace(/^www\./, '');
        if (url.protocol !== 'https:' || url.username || url.password || !dominios.some(d => host === d || host.endsWith('.' + d))) return null;
        url.hash = '';
        return url.href;
    } catch { return null; }
}

/** Lê somente resultados públicos do índice de busca. Não visita páginas de episódios nem extrai mídia. */
export function analisarResultadosBusca(html: string, dominios: readonly string[], provedor: string): ResultadoFonteAnime[] {
    const resultados: ResultadoFonteAnime[] = [];
    const blocos = html.match(/<div[^>]+class=["'][^"']*result[^"']*["'][^>]*>[\s\S]*?(?=<div[^>]+class=["'][^"']*result[^"']*["']|$)/gi) || [];
    for (const bloco of blocos) {
        const ancora = bloco.match(/<a\b([^>]*class=["'][^"']*result__a[^"']*["'][^>]*)>([\s\S]*?)<\/a>/i);
        if (!ancora) continue;
        const href = /\bhref=["']([^"']+)["']/i.exec(ancora[1])?.[1];
        const url = href ? urlResultado(href, dominios) : null;
        if (!url) continue;
        const resumo = bloco.match(/<(?:a|div)[^>]*class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/(?:a|div)>/i)?.[1] || '';
        const titulo = textoHtml(ancora[2]);
        if (!titulo) continue;
        resultados.push({ provedor, titulo: titulo.slice(0, 240), url, resumo: textoHtml(resumo).slice(0, 500) });
    }
    return resultados.filter((item, i, lista) => lista.findIndex(x => x.url === item.url) === i).slice(0, 8);
}

export async function buscarFontesAnime(consulta: string, buscar: typeof fetch = fetch): Promise<ResultadoFonteAnime[]> {
    const termo = consulta.trim().replace(/\s+/g, ' ').slice(0, 120);
    if (termo.length < 2) throw new Error('Digite o nome do anime ou episódio para pesquisar.');
    const tarefas = PROVEDORES.map(async provedor => {
        const dominio = provedor.dominios.map(d => 'site:' + d).join(' OR ');
        const url = 'https://html.duckduckgo.com/html/?' + new URLSearchParams({ q: termo + ' ' + dominio, kl: 'br-pt' });
        const resposta = await buscar(url, { headers: { 'Accept': 'text/html', 'Accept-Language': 'pt-BR,pt;q=0.9', 'User-Agent': 'YokiraToki/1.0 (+public source discovery)' }, signal: AbortSignal.timeout(7000) });
        if (!resposta.ok) throw new Error('Busca temporariamente indisponível.');
        const html = (await resposta.text()).slice(0, 600_000);
        return analisarResultadosBusca(html, provedor.dominios, provedor.nome);
    });
    const resultados = await Promise.allSettled(tarefas);
    return resultados.flatMap(item => item.status === 'fulfilled' ? item.value : []);
}
