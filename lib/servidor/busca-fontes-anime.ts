type Provedor = {
    id: string; nome: string; hosts: string[]; caminhoBusca: (termo: string) => string;
    caminhoPublico: string; tipo: 'busca' | 'lista-episodios' | 'anime-episodios';
};
export type ResultadoFonteAnime = {
    provedor: string; titulo: string; url: string; embedUrl: string | null;
    resumo: string; estado: 'incorporavel' | 'somente-origem';
};
const PROVEDORES: Provedor[] = [
    { id: 'superanimes', nome: 'SuperAnimes', hosts: ['superanimes.cyou'], caminhoBusca: () => '/lista-de-episodios/', caminhoPublico: 'https://superanimes.cyou/lista-de-episodios/', tipo: 'lista-episodios' },
    { id: 'animesbrasil', nome: 'Animes Brasil', hosts: ['animesbrasil.app', 'www.animesbrasil.app'], caminhoBusca: () => '/episodios', caminhoPublico: 'https://animesbrasil.app/episodios', tipo: 'lista-episodios' },
    { id: 'animesonlinecc', nome: 'AnimesOnlineCC', hosts: ['animesonlinecc.to', 'www.animesonlinecc.to'], caminhoBusca: termo => '/?s=' + encodeURIComponent(termo), caminhoPublico: 'https://animesonlinecc.to/', tipo: 'anime-episodios' },
    { id: 'animesdigital', nome: 'AnimesDigital', hosts: ['animesdigital.org', 'www.animesdigital.org'], caminhoBusca: termo => '/?s=' + encodeURIComponent(termo), caminhoPublico: 'https://animesdigital.org/', tipo: 'anime-episodios' },
];
const UA = 'YokiraToki/2.0 (+public anime source discovery)';
const MAX_HTML = 900_000;
function decodeHtml(v: string): string {
    return v.replace(/&amp;/g, '&').replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(Math.min(0x10ffff, parseInt(n, 16))))
        .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Math.min(0x10ffff, Number(n))))
        .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&nbsp;/g, ' ');
}
function plain(v: string): string { return decodeHtml(v.replace(/<script\b[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')).trim(); }
function normalize(v: string): string {
    return plain(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
function safePageUrl(raw: string, base: string, hosts: string[]): string | null {
    try {
        const u = new URL(decodeHtml(raw), base);
        const host = u.hostname.toLowerCase().replace(/^www\./, '');
        if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443') ||
            !hosts.some(h => host === h.replace(/^www\./, '') || host.endsWith('.' + h.replace(/^www\./, '')))) return null;
        u.hash = '';
        return u.href;
    } catch { return null; }
}
function safeEmbedUrl(raw: string, base: string): string | null {
    try {
        const u = new URL(decodeHtml(raw), base);
        const host = u.hostname.toLowerCase().replace(/\.$/, '');
        const parts = host.split('.').map(Number);
        const ipv4 = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
        const privateIp = ipv4 && (parts[0] === 0 || parts[0] === 10 || parts[0] === 127 || parts[0] >= 224 ||
            (parts[0] === 169 && parts[1] === 254) || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
            (parts[0] === 192 && parts[1] === 168));
        if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443') ||
            !host.includes('.') || host === 'localhost' || host.endsWith('.local') || privateIp) return null;
        u.hash = '';
        return u.href;
    } catch { return null; }
}
async function baixar(url: string, hosts: string[], buscar: typeof fetch): Promise<string> {
    let atual = safePageUrl(url, url, hosts);
    if (!atual) throw new Error('Endereço inicial do provedor não permitido.');
    for (let tentativa = 0; tentativa < 4; tentativa++) {
        const resposta = await buscar(atual, { headers: { Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'pt-BR,pt;q=0.9', 'User-Agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(9000) });
        if (resposta.status >= 300 && resposta.status < 400) {
            const destino = resposta.headers.get('location');
            const proximo = destino ? safePageUrl(destino, atual, hosts) : null;
            if (!proximo) throw new Error('Redirecionamento para domínio não autorizado.');
            atual = proximo;
            continue;
        }
        const host = new URL(atual).hostname.toLowerCase().replace(/^www\\./, '');
        if (!hosts.some(h => host === h.replace(/^www\\./, '') || host.endsWith('.' + h.replace(/^www\\./, ''))))
            throw new Error('O provedor redirecionou para um domínio não reconhecido.');
        if (!resposta.ok) throw new Error('O provedor respondeu HTTP ' + resposta.status + '.');
        return (await resposta.text()).slice(0, MAX_HTML);
    }
    throw new Error('O provedor excedeu o limite de redirecionamentos.');
}
function extrairLinks(html: string, base: string, hosts: string[], termo: string): { titulo: string; url: string }[] {
    const encontrados: { titulo: string; url: string }[] = [];
    const tokens = normalize(termo).split(' ').filter(x => x.length > 1);
    const anchors = [...html.matchAll(/<a\b([^>]*?)>([\s\S]*?)<\/a>/gi)];
    for (const m of anchors) {
        const attrs = m[1];
        const href = /\b(?:href|data-href)=["']([^"']+)["']/i.exec(attrs)?.[1];
        if (!href) continue;
        const url = safePageUrl(href, base, hosts);
        if (!url || url === base || new URL(url).pathname === '/') continue;
        const titulo = plain(m[2]) || plain(/\btitle=["']([^"']+)["']/i.exec(attrs)?.[1] || '');
        if (titulo.length < 3 || titulo.length > 260) continue;
        const path = new URL(url).pathname.toLowerCase();
        if (!/(episod|episode|video|watch|assistir)/i.test(path + ' ' + titulo)) continue;
        const haystack = normalize(titulo + ' ' + path);
        if (tokens.length && !tokens.every(t => haystack.includes(t))) continue;
        if (!encontrados.some(x => x.url === url)) encontrados.push({ titulo, url });
        if (encontrados.length >= 10) break;
    }
    return encontrados;
}
function extrairLinksAnimes(html: string, base: string, hosts: string[], consulta: string): { titulo: string; url: string }[] {
    const nome = normalize(consulta.replace(/\b(?:epis[oó]dio|ep)\.?\s*\d+\b/gi, ' ').replace(/\b(?:dublado|legendado|dual[ -]?audio)\b/gi, ' '));
    const tokens = nome.split(' ').filter(x => x.length > 1);
    const encontrados: { titulo: string; url: string }[] = [];
    for (const m of html.matchAll(/<a\b([^>]*?)>([\s\S]*?)<\/a>/gi)) {
        const href = /\b(?:href|data-href)=["']([^"']+)["']/i.exec(m[1])?.[1];
        if (!href) continue;
        const url = safePageUrl(href, base, hosts);
        if (!url || !/(?:^|\/)(?:anime|animes|serie|series)\//i.test(new URL(url).pathname)) continue;
        const titulo = plain(m[2]) || plain(/\btitle=["']([^"']+)["']/i.exec(m[1])?.[1] || '');
        const alvo = normalize(titulo + ' ' + new URL(url).pathname);
        if (!titulo || (tokens.length && !tokens.every(t => alvo.includes(t)))) continue;
        if (!encontrados.some(x => x.url === url)) encontrados.push({ titulo, url });
        if (encontrados.length >= 4) break;
    }
    return encontrados;
}
function extrairEpisodios(html: string, base: string, hosts: string[], consulta: string): { titulo: string; url: string }[] {
    const numero = /\b(?:epis[oó]dio|ep)\.?\s*(\d+)\b/i.exec(consulta)?.[1];
    const encontrados: { titulo: string; url: string }[] = [];
    for (const m of html.matchAll(/<a\b([^>]*?)>([\s\S]*?)<\/a>/gi)) {
        const href = /\b(?:href|data-href)=["']([^"']+)["']/i.exec(m[1])?.[1];
        if (!href) continue;
        const url = safePageUrl(href, base, hosts);
        if (!url || !/(?:^|\/)(?:episodio|episode|video)\//i.test(new URL(url).pathname)) continue;
        const titulo = plain(m[2]) || plain(/\btitle=["']([^"']+)["']/i.exec(m[1])?.[1] || '');
        if (!titulo) continue;
        if (numero) {
            const texto = normalize(titulo + ' ' + new URL(url).pathname);
            const padrao = new RegExp('(?:episodio|ep)[ -]?' + numero + '(?:\\D|$)|(?:^|\\D)' + numero + '(?:\\D|$)');
            if (!padrao.test(texto)) continue;
        }
        if (!encontrados.some(x => x.url === url)) encontrados.push({ titulo, url });
        if (encontrados.length >= 12) break;
    }
    return encontrados;
}

/** Retorna somente o iframe publicado na própria página do episódio; nunca abre o iframe nem extrai streams. */
export function extrairPlayerPublicado(html: string, paginaUrl: string): string | null {
    const candidatos: string[] = [];
    const blocos = [...html.matchAll(/<(?:div|li|section)\b([^>]*(?:id|class)=["'][^"']*(?:option-|player|server|tab)[^"']*["'][^>]*)>([\s\S]*?)(?=<(?:div|li|section)\b[^>]*(?:id|class)=["'][^"']*(?:option-|player|server|tab)[^"']*["']|$)/gi)];
    for (const bloco of blocos) {
        const attrs = bloco[1];
        const direto = /\b(?:src|data-src|data-litespeed-src)=["']([^"']+)["']/i.exec(attrs)?.[1];
        if (direto) candidatos.push(direto);
        const frames = [...bloco[2].matchAll(/<iframe\b([^>]*)>/gi)];
        for (const frame of frames) {
            const src = /\b(?:src|data-src|data-litespeed-src)=["']([^"']+)["']/i.exec(frame[1])?.[1];
            if (src) candidatos.push(src);
        }
    }
    for (const frame of html.matchAll(/<iframe\b([^>]*)>/gi)) {
        const src = /\b(?:src|data-src|data-litespeed-src)=["']([^"']+)["']/i.exec(frame[1])?.[1];
        if (src) candidatos.push(src);
    }
    for (const candidate of candidatos) {
        const embed = safeEmbedUrl(candidate, paginaUrl);
        if (embed && embed !== paginaUrl) return embed;
    }
    return null;
}

async function buscarNaWeb(provedor: Provedor, consulta: string, buscar: typeof fetch): Promise<{ titulo: string; url: string }[]> {
    const dominio = provedor.hosts[0].replace(/^www\./, '');
    const q = 'site:' + dominio + ' "' + consulta.slice(0, 100) + '"';
    const motores = [
        'https://html.duckduckgo.com/html/?' + new URLSearchParams({ q, kl: 'br-pt' }),
        'https://www.bing.com/search?' + new URLSearchParams({ q, adlt: 'off' }),
    ];
    for (const motor of motores) {
        try {
            const resposta = await buscar(motor, { headers: { Accept: 'text/html', 'Accept-Language': 'pt-BR,pt;q=0.9', 'User-Agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(7000) });
            if (!resposta.ok || resposta.status >= 300) continue;
            const html = (await resposta.text()).slice(0, MAX_HTML);
            const encontrados: { titulo: string; url: string }[] = [];
            for (const m of html.matchAll(/<a\b([^>]*?)>([\s\S]*?)<\/a>/gi)) {
                let href = /\bhref=["']([^"']+)["']/i.exec(m[1])?.[1];
                if (!href) continue;
                try {
                    const origem = new URL(decodeHtml(href), motor);
                    if (origem.hostname.endsWith('duckduckgo.com')) href = origem.searchParams.get('uddg') || '';
                    else if (origem.hostname.endsWith('bing.com')) continue;
                } catch { continue; }
                const url = safePageUrl(href, provedor.caminhoPublico, provedor.hosts);
                if (!url || !/(?:^|\/)(?:episodio|episode|video|watch)\//i.test(new URL(url).pathname)) continue;
                const titulo = plain(m[2]) || plain(/\btitle=["']([^"']+)["']/i.exec(m[1])?.[1] || '');
                if (!titulo) continue;
                if (!encontrados.some(x => x.url === url)) encontrados.push({ titulo, url });
                if (encontrados.length >= 6) break;
            }
            if (encontrados.length) return encontrados;
        } catch { /* motor indisponível: tenta o próximo */ }
    }
    return [];
}

async function consultar(provedor: Provedor, consulta: string, buscar: typeof fetch): Promise<ResultadoFonteAnime[]> {
    const base = provedor.caminhoPublico;
    const urlBusca = new URL(provedor.caminhoBusca(consulta), base).href;
    const html = await baixar(urlBusca, provedor.hosts, buscar);
    let links = extrairLinks(html, urlBusca, provedor.hosts, consulta);
    if (provedor.tipo === 'anime-episodios') {
        const animes = extrairLinksAnimes(html, urlBusca, provedor.hosts, consulta);
        const listas = await Promise.allSettled(animes.map(async anime => {
            const paginaAnime = await baixar(anime.url, provedor.hosts, buscar);
            return extrairEpisodios(paginaAnime, anime.url, provedor.hosts, consulta);
        }));
        links = [...links, ...listas.flatMap(r => r.status === 'fulfilled' ? r.value : [])]
            .filter((item, i, all) => all.findIndex(x => x.url === item.url) === i);
    }
    if (!links.length) links = await buscarNaWeb(provedor, consulta, buscar);
    const resultados = await Promise.allSettled(links.slice(0, 8).map(async item => {
        const pagina = await baixar(item.url, provedor.hosts, buscar);
        const embedUrl = extrairPlayerPublicado(pagina, item.url);
        return { provedor: provedor.nome, titulo: item.titulo, url: item.url, embedUrl, resumo: embedUrl ? 'Player oficial publicado na página do episódio.' : 'A página não publicou um iframe identificável.', estado: embedUrl ? 'incorporavel' as const : 'somente-origem' as const };
    }));
    return resultados.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
}
export async function buscarFontesAnime(consulta: string, buscar: typeof fetch = fetch): Promise<ResultadoFonteAnime[]> {
    const termo = consulta.trim().replace(/\s+/g, ' ').slice(0, 120);
    if (termo.length < 2) throw new Error('Digite o nome do anime ou episódio para pesquisar.');
    const respostas = await Promise.allSettled(PROVEDORES.map(p => consultar(p, termo, buscar)));
    return respostas.flatMap(r => r.status === 'fulfilled' ? r.value : [])
        .filter((item, i, all) => all.findIndex(x => x.url === item.url) === i).slice(0, 24);
}
