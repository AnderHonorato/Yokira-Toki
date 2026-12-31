import { CLASSIFICACOES, buscar, ordemParaAssistir, recentes, relacionados, vitrine, type FichaExtra } from './acervo-util';
/** O catálogo pode crescer à vontade: cada página leva só os títulos que mostra de cara, e a tela busca a lista inteira em seguida. */
type Titulo = FichaExtra & { id: string; slug: string; nome: string; sinopse: string; ano: number; nota: number; generos: string[]; tipo: string; status: string };
export const POR_VEZ = 36;
/** A mesma conta para a tela e para o servidor, para a primeira página do acervo não mudar quando a lista completa chega. */
export function filtrarAcervo<T extends Titulo>(dados: readonly T[], f: Record<string, string | undefined>): T[] {
 const { q = '', genero = '', ano, tipo, status, classificacao, ordem = 'popular' } = f, termo = q.trim(), generos = genero.split(',').filter(Boolean);
 const passam = (termo ? buscar(dados, termo) : dados).filter(t => generos.every(g => t.generos.includes(g)) && (!classificacao || (t.classificacao && CLASSIFICACOES.indexOf(t.classificacao) <= CLASSIFICACOES.indexOf(classificacao))) && (!ano || String(t.ano) === ano) && (!tipo || t.tipo === tipo) && (!status || t.status === status));
 return termo && ordem === 'popular' ? [...passam] : [...passam].sort((a, b) => ordem === 'nome' ? a.nome.localeCompare(b.nome) : ordem === 'ano' ? b.ano - a.ano : b.nota - a.nota);
}
const porNota = <T extends Titulo>(dados: readonly T[], n: number) => [...dados].sort((a, b) => b.nota - a.nota).slice(0, n);
export function recorteDoAcervo<T extends Titulo, R extends { catalogo: T[] }>(acervo: R, params: URLSearchParams): R & { total?: number } {
 const dados = acervo.catalogo, p = params.get('p') || 'inicio', vao = new Set<T>(); let total = dados.length;
 const levar = (l: readonly (T | undefined)[]) => l.forEach(t => t && vao.add(t));
 const id = params.get('id'), t = id ? dados.find(x => x.id === id || x.slug === id) : undefined; levar([t]);
 if (p === 'catalogo') { const l = filtrarAcervo(dados, Object.fromEntries(params)); total = l.length; levar(l.slice(0, POR_VEZ)); }
 else if (p === 'titulo' && t) levar([...ordemParaAssistir(t, dados), ...relacionados(t, dados, [])]);
 else if (p === 'top100') levar(porNota(dados, 100));
 else {
  const novos = recentes(dados);
  levar([...dados.slice(0, 5), ...porNota(dados, 10), ...novos, ...dados.filter(x => !novos.includes(x)).slice(0, 12), ...vitrine(dados, 12), ...dados.filter(x => x.status === 'Em exibição').slice(0, 6), ...dados.filter(x => x.status === 'Em breve').slice(0, 3)]);
 }
 // A ordem original fica: as contas da tela dão o mesmo resultado com a parte e com o todo.
 return vao.size === dados.length ? acervo : { ...acervo, catalogo: dados.filter(x => vao.has(x)), total };
}
