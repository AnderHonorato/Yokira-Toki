import { MAX_LOJAS, lojaValida, pixValido, type Apoio } from './lojas';
import { ABAS_PADRAO, VERSAO_NOVIDADES, type Novidade } from './novidades';

/** Interruptores do site. Desligado, some para quem não é da equipe e o servidor recusa. */
export const RECURSOS = {
 chat: ['Chat global', 'Conversa aberta e o botão flutuante'], comentarios: ['Comentários', 'Embaixo de cada episódio'], clubes: ['Clubes', 'Grupos e conversas de clube'],
 salas: ['Salas', 'Assistir junto'], mural: ['Mural do perfil', 'Recados e reações'], jogos: ['Jogos', 'Quiz, duelo, sorteio e torneio'],
} as const;
export type Recurso = keyof typeof RECURSOS;
/** Página nova: acrescente aqui e, se for o caso, nos menus de SITE_PADRAO. */
export const PAGINAS: Record<string, { nome: string; recurso?: Recurso }> = {
 inicio: { nome: 'Início' }, catalogo: { nome: 'Acervo' }, descobrir: { nome: 'Para você' }, agenda: { nome: 'Agenda' }, comunidade: { nome: 'Comunidade' }, amizades: { nome: 'Amizades' },
 salas: { nome: 'Salas', recurso: 'salas' }, chat: { nome: 'Chat', recurso: 'chat' }, tier: { nome: 'Tier list' }, colecoes: { nome: 'Coleções' }, clubes: { nome: 'Clubes', recurso: 'clubes' },
 top100: { nome: 'Top 100' }, editorial: { nome: 'Editorial' }, forum: { nome: 'Fórum' }, jogos: { nome: 'Jogos', recurso: 'jogos' }, listas: { nome: 'Minha lista' }, perfil: { nome: 'Meu perfil' }, notas: { nome: 'Notas de atualização' },
};
/** Nunca podem ser escondidas. */
export const FIXAS = ['inicio', 'catalogo', 'perfil'];
/** Lugar onde a página fixa precisa continuar aparecendo. */
const OBRIGATORIAS: Record<Menu, string[]> = { principal: ['inicio', 'catalogo'], mais: ['perfil'], explorar: ['catalogo'], comunidade: [] };
export const obrigatoria = (menu: Menu, pagina: string) => OBRIGATORIAS[menu].includes(pagina);
export const MENUS = { principal: ['Menu principal', 9], mais: ['Mais', 20], explorar: ['Rodapé: Explore', 12], comunidade: ['Rodapé: Comunidade', 12] } as const;
export type Menu = keyof typeof MENUS;
const PAGINA_MAE: Record<string, string> = { sala: 'salas' };

export const BLOCOS = { capa: 'Capa', banner: 'Banner em destaque', semana: 'Anime da semana', jogos: 'Jogos', catalogo: 'Catálogo', colunas: 'Editorial e lateral' } as const;
export type Bloco = keyof typeof BLOCOS;
export const PARTES = { ranking: ['Melhores notas', 'capa'], salas: ['Botão das salas', 'capa'], editorial: ['Editorial', 'colunas'], temporada: ['Temporada', 'colunas'], comunidade: ['Convite da comunidade', 'colunas'], proximos: ['Próximos lançamentos', 'colunas'], minhalista: ['Atalho da minha lista', 'colunas'] } as const;
export type Parte = keyof typeof PARTES;

/** Cada cor tem um tom para o tema escuro e outro para o claro, com leitura conferida no teste. */
export const CORES: Record<string, { nome: string; escuro: string; claro: string }> = {
 azul: { nome: 'Azul', escuro: '#4f8bff', claro: '#2e69d9' }, violeta: { nome: 'Violeta', escuro: '#9277ff', claro: '#6b4bd8' }, rosa: { nome: 'Rosa', escuro: '#ec5f9a', claro: '#c22f6e' },
 vermelho: { nome: 'Vermelho', escuro: '#f2606a', claro: '#c5303c' }, laranja: { nome: 'Laranja', escuro: '#dc742a', claro: '#ad5310' }, dourado: { nome: 'Dourado', escuro: '#c08a1e', claro: '#8a5f0a' },
 verde: { nome: 'Verde', escuro: '#2fa46c', claro: '#1a7547' }, turquesa: { nome: 'Turquesa', escuro: '#1d9fb3', claro: '#0f6f7e' },
};
/** Onde a equipe pode pôr propaganda. Player, chat, salas e perfil ficam sempre de fora. */
export const LUGARES_ANUNCIO: Record<string, string> = { inicio: 'Início', catalogo: 'Acervo', titulo: 'Página do anime', agenda: 'Agenda', top100: 'Top 100', editorial: 'Editorial', forum: 'Fórum', comunidade: 'Comunidade', clubes: 'Clubes' };
export const PAGINAS_COM_ANUNCIO = Object.keys(LUGARES_ANUNCIO);
export const IDIOMAS = { pt: 'Português', en: 'English', es: 'Español' } as const;
export type Idioma = keyof typeof IDIOMAS;

export type LinkRodape = { rotulo: string; url: string };
/** Texto vazio na capa vale o original, que muda com o idioma da pessoa. */
export type SiteConfig = {
 nome: string; descricao: string; cor: string; tema: 'escuro' | 'claro'; idioma: Idioma;
 capa: { titulo: string; texto: string; botao: string; destino: string };
 menus: Record<Menu, string[]>; ocultas: string[];
 inicio: { ordem: Bloco[]; ocultos: (Bloco | Parte)[] };
 novidades: { ligada: boolean; versao: string; abas: Novidade[] };
 rodape: { texto: string; links: LinkRodape[] };
 anuncios: { paginas: string[]; pedirAdblock: boolean; /** ca-pub-… do AdSense e os números dos blocos do fim e do meio da página. */ cliente: string; bloco: string; meio: string };
 cadastro: { aberto: boolean }; manutencao: { ligada: boolean; mensagem: string };
 recursos: Record<Recurso, boolean>;
 /** Códigos de confirmação do Google e do Bing e o e-mail da página de contato. */
 buscadores: { google: string; bing: string; contato: string };
 /** Pix, apoio mensal e lojas com link de afiliado. */
 apoio: Apoio;
 atualizadoEm: number;
};
export const MANUTENCAO_PADRAO = 'Estamos arrumando a casa. Voltamos já, já!';
export const SITE_PADRAO: SiteConfig = {
 nome: 'Yokira', descricao: 'Catálogo de animes, filmes e séries. Lista pessoal, comunidade e salas de exibição.', cor: 'azul', tema: 'escuro', idioma: 'pt',
 capa: { titulo: '', texto: '', botao: '', destino: 'catalogo' },
 menus: {
  principal: ['inicio', 'catalogo', 'descobrir', 'agenda', 'comunidade', 'amizades', 'salas'],
  mais: ['chat', 'descobrir', 'tier', 'colecoes', 'agenda', 'comunidade', 'top100', 'editorial', 'jogos', 'listas', 'amizades', 'salas', 'notas', 'perfil'],
  explorar: ['catalogo', 'descobrir', 'colecoes', 'tier', 'agenda', 'top100', 'editorial'], comunidade: ['comunidade', 'amizades', 'salas', 'jogos', 'notas'],
 },
 ocultas: [], inicio: { ordem: ['capa', 'banner', 'catalogo', 'semana', 'jogos', 'colunas'], ocultos: [] },
 novidades: { ligada: true, versao: VERSAO_NOVIDADES, abas: ABAS_PADRAO },
 rodape: { texto: '', links: [] }, anuncios: { paginas: PAGINAS_COM_ANUNCIO, pedirAdblock: true, cliente: '', bloco: '', meio: '' },
 buscadores: { google: '', bing: '', contato: '' }, cadastro: { aberto: true }, manutencao: { ligada: false, mensagem: MANUTENCAO_PADRAO }, apoio: { pix: '', pixNome: '', pixCidade: '', link: '', preco: '', yokiraPreco: '', yokiraLink: '', lojas: [] },
 recursos: { chat: true, comentarios: true, clubes: true, salas: true, mural: true, jogos: true }, atualizadoEm: 0,
};
/** Arrumação de fábrica anterior. Quem nunca mexeu nela recebe a nova; o que a equipe mudou à mão fica como está. */
const FABRICA_ANTIGA: Record<string, string> = {
 mais: 'chat,descobrir,tier,colecoes,clubes,agenda,comunidade,top100,editorial,forum,jogos,listas,amizades,salas,perfil', comunidade: 'comunidade,clubes,forum,amizades,salas,jogos',
 ordem: 'capa,banner,semana,jogos,catalogo,colunas',
};
const deFabrica = (nome: string, lista: unknown) => Array.isArray(lista) && lista.join() === FABRICA_ANTIGA[nome] ? undefined : lista;
export const LIMITES = { nome: 24, descricao: 200, capaTitulo: 60, capaTexto: 140, capaBotao: 28, abas: 5, aba: 24, abaTitulo: 60, abaTexto: 320, rodape: 240, links: 6, rotulo: 30, url: 300, mensagem: 240 };

type Solto = Record<string, unknown>;
const objeto = (v: unknown): Solto => v && typeof v === 'object' && !Array.isArray(v) ? v as Solto : {};
const frase = (v: unknown, max: number, padrao = '') => typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim().slice(0, max) : padrao;
const ligado = (v: unknown, padrao: boolean) => typeof v === 'boolean' ? v : padrao;
const deLista = <T extends string>(v: unknown, permitidos: readonly string[], padrao: T[]): T[] => Array.isArray(v) ? [...new Set(v)].filter((x): x is T => typeof x === 'string' && permitidos.includes(x)) : [...padrao];
export function linkSeguro(v: unknown) {
 if (typeof v !== 'string' || v.length > LIMITES.url || /[\s\\\u0000-\u001f\u007f]/.test(v)) return false;
 try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.'); } catch { return false; }
}
/** Arte do próprio site ou endereço https; o servidor ainda confere se faz parte do acervo. */
export const imagemPossivel = (v: unknown): v is string => typeof v === 'string' && v.length <= 1500 && (/^\/(?!\/)[\w./-]+$/.test(v) && !v.includes('..') || linkSeguro(v));

/** Aceita a tag inteira ou só o código, e guarda só o código. */
export const codigoDaTag = (v: unknown) => { const t = typeof v === 'string' ? v.trim() : '', c = /content\s*=\s*["']([^"']+)/i.exec(t)?.[1] ?? t; return c.replace(/[^\w=-]/g, '').slice(0, 100); };
/** Aceitam o código inteiro que o AdSense mostra e guardam só o número. */
export const editorAdsense = (v: unknown) => { const n = /(?:ca-)?pub-(\d{10,20})/.exec(String(v ?? ''))?.[1]; return n ? 'ca-pub-' + n : ''; };
export const numeroDoBloco = (v: unknown) => { const t = String(v ?? '').trim(); return /data-ad-slot\s*=\s*["'](\d{6,20})/.exec(t)?.[1] ?? /^\d{6,20}$/.exec(t)?.[0] ?? ''; };
export const emailValido = (v: unknown) => typeof v === 'string' && v.length <= 120 && /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(v.trim());

/** Aceita qualquer coisa e devolve sempre uma configuração que o site consegue abrir. */
export function normalizarSite(valor: unknown): SiteConfig {
 const v = objeto(valor), p = SITE_PADRAO, capa = objeto(v.capa), menus = objeto(v.menus), inicio = objeto(v.inicio), nov = objeto(v.novidades), rodape = objeto(v.rodape), an = objeto(v.anuncios), man = objeto(v.manutencao), rec = objeto(v.recursos), ap = objeto(v.apoio), busc = objeto(v.buscadores);
 const paginas = Object.keys(PAGINAS), blocos = Object.keys(BLOCOS), conhecidas = Array.isArray(v.conhecidas) ? v.conhecidas : null;
 const menu = (m: Menu) => {
  const lista = deLista<string>(deFabrica(m, menus[m]), paginas, p.menus[m]);
  // Página que nasceu depois do último salvamento entra no lugar de fábrica.
  if (conhecidas) for (const x of p.menus[m]) if (!conhecidas.includes(x) && !lista.includes(x)) lista.push(x);
  const faltam = OBRIGATORIAS[m].filter(x => !lista.includes(x));
  return [...(m === 'mais' ? [] : faltam), ...lista, ...(m === 'mais' ? faltam : [])].slice(0, Math.max(MENUS[m][1], OBRIGATORIAS[m].length));
 };
 const ordem = deLista<Bloco>(deFabrica('ordem', inicio.ordem), blocos, p.inicio.ordem);
 const abas = (Array.isArray(nov.abas) ? nov.abas : p.novidades.abas).map(objeto).slice(0, LIMITES.abas).map((a, i): Novidade => ({
  id: /^[a-z0-9-]{1,40}$/.test(String(a.id)) ? String(a.id) : `aba-${i + 1}`, aba: frase(a.aba, LIMITES.aba), titulo: frase(a.titulo, LIMITES.abaTitulo), texto: frase(a.texto, LIMITES.abaTexto),
  extra: frase(a.extra, LIMITES.abaTexto), imagem: imagemPossivel(a.imagem) ? a.imagem : '/arte/frieren.webp', alt: frase(a.alt, 120),
 })).filter(a => a.aba && a.titulo && a.texto);
 const destino = String(capa.destino || p.capa.destino);
 return {
  nome: frase(v.nome, LIMITES.nome) || p.nome, descricao: frase(v.descricao, LIMITES.descricao) || p.descricao, cor: Object.hasOwn(CORES, String(v.cor)) ? String(v.cor) : p.cor,
  tema: v.tema === 'claro' ? 'claro' : 'escuro', idioma: Object.hasOwn(IDIOMAS, String(v.idioma)) ? v.idioma as Idioma : 'pt',
  capa: { titulo: frase(capa.titulo, LIMITES.capaTitulo), texto: frase(capa.texto, LIMITES.capaTexto), botao: frase(capa.botao, LIMITES.capaBotao), destino: Object.hasOwn(PAGINAS, destino) && destino !== 'inicio' ? destino : p.capa.destino },
  menus: { principal: menu('principal'), mais: menu('mais'), explorar: menu('explorar'), comunidade: menu('comunidade') },
  ocultas: deLista<string>(v.ocultas, paginas.filter(x => !FIXAS.includes(x)), []),
  inicio: { ordem: [...ordem, ...p.inicio.ordem.filter(b => !ordem.includes(b))], ocultos: deLista(inicio.ocultos, [...blocos, ...Object.keys(PARTES)], []) },
  novidades: { ligada: ligado(nov.ligada, true) && abas.length > 0, versao: /^[\w-]{1,60}$/.test(String(nov.versao || '')) ? String(nov.versao) : p.novidades.versao, abas: abas.length ? abas : p.novidades.abas },
  rodape: { texto: frase(rodape.texto, LIMITES.rodape), links: (Array.isArray(rodape.links) ? rodape.links : []).map(objeto).map(l => ({ rotulo: frase(l.rotulo, LIMITES.rotulo), url: frase(l.url, LIMITES.url) })).filter(l => l.rotulo && linkSeguro(l.url)).slice(0, LIMITES.links) },
  anuncios: { paginas: deLista(an.paginas, PAGINAS_COM_ANUNCIO, p.anuncios.paginas), pedirAdblock: ligado(an.pedirAdblock, true), cliente: editorAdsense(an.cliente), bloco: numeroDoBloco(an.bloco), meio: numeroDoBloco(an.meio) },
  buscadores: { google: codigoDaTag(busc.google), bing: codigoDaTag(busc.bing), contato: emailValido(busc.contato) ? String(busc.contato).trim() : '' },
  apoio: { pix: pixValido(ap.pix) ? String(ap.pix).trim() : '', pixNome: frase(ap.pixNome, 25), pixCidade: frase(ap.pixCidade, 15), link: linkSeguro(ap.link) ? String(ap.link) : '', preco: frase(ap.preco, 24), yokiraPreco: frase(ap.yokiraPreco, 24), yokiraLink: linkSeguro(ap.yokiraLink) ? String(ap.yokiraLink) : '', lojas: (Array.isArray(ap.lojas) ? ap.lojas : []).map(objeto).map(l => ({ nome: frase(l.nome, LIMITES.rotulo), url: frase(l.url, LIMITES.url) })).filter(lojaValida).slice(0, MAX_LOJAS) },
  cadastro: { aberto: ligado(objeto(v.cadastro).aberto, true) }, manutencao: { ligada: ligado(man.ligada, false), mensagem: frase(man.mensagem, LIMITES.mensagem) || p.manutencao.mensagem },
  recursos: Object.fromEntries((Object.keys(RECURSOS) as Recurso[]).map(r => [r, ligado(rec[r], true)])) as Record<Recurso, boolean>,
  atualizadoEm: Number.isSafeInteger(v.atualizadoEm) ? v.atualizadoEm as number : 0,
 };
}
export const SECOES = { geral: 'Geral', inicio: 'Início', paginas: 'Páginas', novidades: 'Novidades', rodape: 'Rodapé', acesso: 'Acesso' } as const;
export type Secao = keyof typeof SECOES;
/** Mesma conferência no formulário e no servidor. */
export function problemasDoSite(s: SiteConfig): { secao: Secao; texto: string }[] {
 const erros: { secao: Secao; texto: string }[] = [], ver = (secao: Secao, nome: string, v: unknown, min: number, max: number) => {
  const n = typeof v === 'string' ? v.trim().length : -1;
  if (n < min) erros.push({ secao, texto: `Preencha: ${nome}.` }); else if (n > max) erros.push({ secao, texto: `${nome}: use até ${max} caracteres.` });
 };
 ver('geral', 'nome do site', s.nome, 2, LIMITES.nome); ver('geral', 'descrição', s.descricao, 10, LIMITES.descricao);
 if (s.anuncios?.cliente && !editorAdsense(s.anuncios.cliente)) erros.push({ secao: 'geral', texto: 'O código do AdSense começa com ca-pub-.' });
 for (const b of [s.anuncios?.bloco, s.anuncios?.meio]) if (b && !numeroDoBloco(b)) erros.push({ secao: 'geral', texto: 'O bloco do AdSense é só o número, com 6 dígitos ou mais.' });
 if (s.buscadores?.contato && !emailValido(s.buscadores.contato)) erros.push({ secao: 'geral', texto: 'Confira o e-mail de contato.' });
 if (s.apoio?.pix && !pixValido(s.apoio.pix)) erros.push({ secao: 'geral', texto: 'Use uma chave Pix aleatória ou de e-mail. CPF e telefone ficariam públicos.' });
 if (s.apoio?.yokiraLink && !linkSeguro(s.apoio.yokiraLink)) erros.push({ secao: 'geral', texto: 'O link do plano Yokira precisa começar com https://.' });
 if (s.apoio?.link && !linkSeguro(s.apoio.link)) erros.push({ secao: 'geral', texto: 'O link de apoio precisa começar com https://.' });
 (Array.isArray(s.apoio?.lojas) ? s.apoio.lojas : []).forEach((l, i) => { if (!lojaValida({ nome: String(l?.nome ?? ''), url: String(l?.url ?? '') })) erros.push({ secao: 'geral', texto: `Confira a loja ${i + 1}: nome, endereço https:// e seu código no lugar de SEU-CODIGO.` }); });
 ver('inicio', 'título da capa', s.capa?.titulo, 0, LIMITES.capaTitulo); ver('inicio', 'texto da capa', s.capa?.texto, 0, LIMITES.capaTexto); ver('inicio', 'botão da capa', s.capa?.botao, 0, LIMITES.capaBotao);
 for (const m of Object.keys(MENUS) as Menu[]) if ((s.menus?.[m]?.length || 0) > MENUS[m][1]) erros.push({ secao: 'paginas', texto: `${MENUS[m][0]}: até ${MENUS[m][1]} páginas.` });
 const abas = Array.isArray(s.novidades?.abas) ? s.novidades.abas : [];
 if (abas.length < 1 || abas.length > LIMITES.abas) erros.push({ secao: 'novidades', texto: `Use de 1 a ${LIMITES.abas} abas.` });
 abas.forEach((a, i) => { ver('novidades', `nome da aba ${i + 1}`, a?.aba, 1, LIMITES.aba); ver('novidades', `título da aba ${i + 1}`, a?.titulo, 1, LIMITES.abaTitulo); ver('novidades', `texto da aba ${i + 1}`, a?.texto, 1, LIMITES.abaTexto); ver('novidades', `texto extra da aba ${i + 1}`, a?.extra ?? '', 0, LIMITES.abaTexto); if (!imagemPossivel(a?.imagem)) erros.push({ secao: 'novidades', texto: `Escolha a imagem da aba ${i + 1}.` }); });
 ver('rodape', 'texto do rodapé', s.rodape?.texto, 0, LIMITES.rodape);
 const links = Array.isArray(s.rodape?.links) ? s.rodape.links : [];
 if (links.length > LIMITES.links) erros.push({ secao: 'rodape', texto: `Use até ${LIMITES.links} links.` });
 links.forEach((l, i) => { ver('rodape', `nome do link ${i + 1}`, l?.rotulo, 1, LIMITES.rotulo); if (!linkSeguro(typeof l?.url === 'string' ? l.url.trim() : '')) erros.push({ secao: 'rodape', texto: `O link ${i + 1} precisa começar com https://.` }); });
 ver('acesso', 'mensagem da manutenção', s.manutencao?.mensagem, 1, LIMITES.mensagem);
 return erros;
}
/** Desligada pelo recurso, escondida pela equipe ou aberta. */
export function situacaoDaPagina(s: Pick<SiteConfig, 'ocultas' | 'recursos'>, pagina: string): 'aberta' | 'oculta' | 'desligada' {
 const id = PAGINA_MAE[pagina] || pagina, recurso = PAGINAS[id]?.recurso;
 if (FIXAS.includes(id)) return 'aberta';
 return s.ocultas.includes(id) ? 'oculta' : recurso && !s.recursos[recurso] ? 'desligada' : 'aberta';
}
export const doMenu = (s: SiteConfig, menu: Menu) => s.menus[menu].filter(p => situacaoDaPagina(s, p) === 'aberta');
/** O que vai para qualquer visitante: nada de rascunho, mensagem guardada ou aba desligada. */
export function sitePublico(s: SiteConfig): SiteConfig {
 return { ...s, novidades: s.novidades.ligada ? s.novidades : { ...s.novidades, abas: [] }, manutencao: s.manutencao.ligada ? s.manutencao : { ligada: false, mensagem: '' } };
}
/** Só escreve estilo quando algo saiu do padrão, para o site original ficar intocado. */
export function estiloDoSite(s: SiteConfig, equipe = false) {
 const cor = CORES[s.cor] || CORES.azul, partes: string[] = [];
 if (s.cor !== SITE_PADRAO.cor) partes.push(`html:root{--accent:${cor.escuro}}html:root[data-theme=light]{--accent:${cor.claro}}body .button-primary:hover{background:color-mix(in srgb,var(--accent),#fff 14%);border-color:color-mix(in srgb,var(--accent),#fff 14%)}body .novidades [role=tab][aria-selected=true]{background:${cor.claro};border-color:${cor.escuro}}::selection{background:color-mix(in srgb,var(--accent) 34%,transparent)}`);
 if (!equipe && !s.recursos.comentarios) partes.push('.comentarios-ep{display:none!important}');
 if (!equipe && !s.recursos.mural) partes.push('.mural,.reacoes{display:none!important}');
 return partes.join('');
}
/** Lê um destino interno (/?p=...). Endereço de fora, da administração ou desconhecido vira nulo. */
export function lerDestino(valor: unknown): { pagina: string; params: Record<string, string> } | null {
 if (typeof valor !== 'string' || !valor.startsWith('/?p=') || valor.length > 200) return null;
 const q = new URLSearchParams(valor.slice(2)), pagina = q.get('p') || '', params: Record<string, string> = {};
 if (!Object.hasOwn(PAGINAS, pagina) && !['titulo', 'player', 'perfil-publico'].includes(pagina)) return null;
 for (const [nome, v] of q) { if (nome === 'p') continue; if (!/^[a-z]{1,20}$/i.test(nome) || !/^[\w-]{1,120}$/.test(v)) return null; params[nome] = v; }
 return { pagina, params };
}
export const montarDestino = (pagina: string, params: Record<string, string> = {}) => '/?' + new URLSearchParams({ p: pagina, ...params });
