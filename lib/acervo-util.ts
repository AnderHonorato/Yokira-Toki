import { PISTAS } from './pistas';
/** Contas do acervo que a tela e o servidor usam: busca, novidades, parecidos e ordem para assistir. */
export type FichaExtra = { nomes?: string; trailer?: string; classificacao?: string; franquia?: string; ordem?: number; estacao?: string; adicionadoEm?: number; /** Nenhum episódio no ar. Quem diz é o site, na hora de mostrar. */ semVideo?: boolean };
type Base = { id: string; nome: string; sinopse: string; ano: number; nota: number; generos: string[]; status: string; tipo: string } & FichaExtra;
export const CLASSIFICACOES = ['L', '10', '12', '14', '16', '18'];
export const ESTACOES_ANO = ['Inverno', 'Primavera', 'Verão', 'Outono'];
const DIA = 86_400_000;
export const semAcento = (t: unknown) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const palavras = (t: string) => semAcento(t).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** Quantas letras separam duas palavras, contando troca de vizinhas como um erro só. Para cedo quando passa do limite. */
export function distancia(a: string, b: string, limite: number): number {
 if (Math.abs(a.length - b.length) > limite) return limite + 1;
 let antes: number[] = [], linha = Array.from({ length: b.length + 1 }, (_, i) => i);
 for (let i = 1; i <= a.length; i++) {
  const nova = [i];
  for (let j = 1; j <= b.length; j++) {
   nova[j] = Math.min(linha[j] + 1, nova[j - 1] + 1, linha[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
   if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) nova[j] = Math.min(nova[j], antes[j - 2] + 1);
  }
  if (Math.min(...nova) > limite) return limite + 1;
  antes = linha; linha = nova;
 }
 return linha[b.length];
}
/** 0 é "não achou"; quanto maior, melhor o encaixe. Nome vale mais que apelido, que vale mais que sinopse. */
export function encaixe(t: Pick<Base, 'nome' | 'sinopse' | 'nomes'>, busca: string): number {
 const q = palavras(busca); if (!q.length) return 1;
 const junto = q.join(' '), nome = palavras(t.nome), outros = palavras(t.nomes || ''), nomeJunto = nome.join(' ');
 if (nomeJunto === junto) return 100; if (nomeJunto.startsWith(junto)) return 90;
 if (nomeJunto.includes(junto) || nome.join('').includes(q.join(''))) return 80;
 if (outros.join(' ').includes(junto) || outros.join('').includes(q.join(''))) return 70;
 const todas = [...nome, ...outros];
 if (q.every(p => todas.some(n => n.startsWith(p)))) return 60;
 // Um erro em palavra de 4 ou 5 letras; dois nas maiores, desde que o começo seja o mesmo nas de 6 e 7.
 const perto = (p: string, n: string) => { const l = p.length < 4 ? 0 : p.length < 6 || (p.length < 8 && p.slice(0, 2) !== n.slice(0, 2)) ? 1 : 2; return n.startsWith(p) || (l > 0 && (distancia(p, n, l) <= l || (n.length > p.length && distancia(p, n.slice(0, p.length), l) <= l))); };
 if (q.every(p => todas.some(n => perto(p, n)))) return 40;
 return junto.length > 2 && semAcento(t.sinopse).includes(junto) ? 10 : 0;
}
type Procurado = Pick<Base, 'nome' | 'sinopse' | 'nomes' | 'nota'> & { slug?: string; generos?: string[] };
/** Pelo nome primeiro. Quando nenhum nome bate, vale a descrição: "anime do menino loiro ninja". */
export function buscar<T extends Procurado>(dados: readonly T[], busca: string): T[] {
 const achados = dados.map(t => ({ t, p: encaixe(t, busca) })).filter(x => x.p).sort((a, b) => b.p - a.p || b.t.nota - a.t.nota);
 if (achados[0]?.p >= 40 || !busca.trim()) return achados.map(x => x.t);
 return [...new Set([...porDescricao(dados, busca).acervo, ...achados.map(x => x.t)])];
}
const VAZIAS = new Set('a o as os um uma uns umas de do da dos das no na nos nas em e ou que com sem por para pra pro ao aos se eu me meu minha seu sua ele ela eles elas dele dela tem tinha ter tenha onde quando como qual quais aquele aquela aquilo esse essa este esta isso isto anime animes desenho serie seriado filme personagem personagens principal protagonista cara tipo sobre mais muito muita bem ser era eh é sao foi esta estao fica usa usava acho lembro nome chama queria quero procuro procurando assistir ver the of and with who has is an anime where character'.split(' '));
/** Jeitos diferentes de dizer a mesma coisa. */
const IGUAIS: Record<string, string> = { amarelo: 'loiro', amarela: 'loiro', loira: 'loiro', dourado: 'loiro', blond: 'loiro', yellow: 'loiro', cabelos: 'cabelo', hair: 'cabelo', peruca: 'cabelo', ruivo: 'ruivo', ruiva: 'ruivo', prateado: 'prata', garoto: 'menino', rapaz: 'menino', jovem: 'menino', boy: 'menino', garota: 'menina', moca: 'menina', girl: 'menina', bruxo: 'mago', feiticeira: 'mago', maga: 'mago', futebol: 'futebol', soccer: 'futebol', volleyball: 'volei', robos: 'robo', mecha: 'robo', titan: 'tita', titans: 'tita', gigante: 'gigante', piratas: 'pirata', ninjas: 'ninja', vampiros: 'vampiro', elfo: 'elfa', triste: 'chorar', tristeza: 'chorar', chora: 'chorar', sad: 'chorar', caderneta: 'caderno', chapéu: 'chapeu', roupas: 'roupa', oculos: 'oculos', videogame: 'jogo', game: 'jogo', tempo: 'tempo', detetives: 'detetive', demonios: 'demonio', oni: 'demonio', trovao: 'trovao', raio: 'trovao', serra: 'motosserra', eletrica: 'motosserra' };
const raiz = (p: string) => { const g = IGUAIS[p] || p, s = g.length > 4 && g.endsWith('s') ? g.slice(0, -1) : g, i = IGUAIS[s] || s; return i.length > 4 && /[ao]$/.test(i) ? i.slice(0, -1) : i; };
const raizes = (t: string) => palavras(t).filter(p => !VAZIAS.has(p)).map(raiz);
let montadas: { nome: string; slug?: string; partes: Set<string>[]; todas: Set<string> }[] | null = null;
const pistas = () => montadas ||= PISTAS.map(p => { const partes = p.pistas.split(',').map(x => new Set(raizes(x))); return { nome: p.nome, slug: p.slug, partes, todas: new Set(partes.flatMap(x => [...x])) }; });
/** Palpites pela descrição, do acervo e de fora dele. Sem pista suficiente, não inventa. */
export function porDescricao<T extends Procurado>(dados: readonly T[], busca: string): { acervo: T[]; fora: string[] } {
 const q = [...new Set(raizes(busca))]; if (!q.length) return { acervo: [], fora: [] };
 const conta = (partes: Set<string>[], todas: Set<string>) => { const n = q.filter(p => todas.has(p)).length, junto = Math.max(0, ...partes.map(x => q.filter(p => x.has(p)).length)); return n / q.length < .5 ? 0 : n + junto * 1.5 + (partes.findIndex(x => q.every(p => x.has(p))) === 0 ? .5 : 0); };
 const palpites: { p: number; t?: T; nome: string; ordem: number }[] = [], vistos = new Set<string>();
 for (const [ordem, x] of pistas().entries()) { const p = conta(x.partes, x.todas), t = x.slug ? dados.find(d => d.slug === x.slug) : dados.find(d => semAcento(d.nome) === semAcento(x.nome)); if (t) vistos.add(t.nome); if (p) palpites.push({ p, t, nome: x.nome, ordem }); }
 // Títulos que a equipe criou: valem a sinopse e os gêneros.
 for (const t of dados) if (!vistos.has(t.nome)) { const r = new Set(raizes(`${t.sinopse} ${(t.generos || []).join(' ')}`)), p = conta([r], r); if (p) palpites.push({ p: p * .8, t, nome: t.nome, ordem: 999 }); }
 palpites.sort((a, b) => b.p - a.p || a.ordem - b.ordem); const piso = (palpites[0]?.p || 0) * .6, bons = palpites.filter(x => x.p >= piso);
 return { acervo: bons.flatMap(x => x.t ? [x.t] : []).slice(0, 6), fora: bons.filter(x => !x.t).map(x => x.nome).slice(0, 4) };
}
/** Selo "Novo" por duas semanas. */
export const ehNovo = (t: FichaExtra, agora: number) => !!t.adicionadoEm && agora - t.adicionadoEm < 14 * DIA;
export const recentes = <T extends FichaExtra>(dados: readonly T[], quantos = 12) => dados.filter(t => t.adicionadoEm).sort((a, b) => b.adicionadoEm! - a.adicionadoEm!).slice(0, quantos);
/** Novos primeiro e depois os demais: nada recém-criado fica escondido no fim da estante. */
export const vitrine = <T extends FichaExtra>(dados: readonly T[], quantos: number) => { const r = recentes(dados, Math.ceil(quantos / 2)); return [...r, ...dados.filter(t => !r.includes(t))].slice(0, quantos); };
/** Parecidos por gêneros em comum, sem repetir a mesma série e com no máximo dois do mesmo gênero principal. */
export function relacionados<T extends Base>(titulo: T, dados: readonly T[], fora: readonly string[], quantos = 6): T[] {
 const lista = dados.filter(t => t.id !== titulo.id && !fora.includes(t.id) && !(t.franquia && semAcento(t.franquia) === semAcento(titulo.franquia)))
  .map(t => { const comuns = t.generos.filter(g => titulo.generos.includes(g)).length; return { t, comuns, p: comuns * 3 - Math.max(0, t.generos.length - comuns) * .5 + t.nota / 5 - Math.min(2, Math.abs(t.ano - titulo.ano) / 10) }; })
  .filter(x => x.comuns).sort((a, b) => b.p - a.p || a.t.id.localeCompare(b.t.id));
 const saida: T[] = [], porGenero = new Map<string, number>();
 for (const { t } of lista) { const g = t.generos[0], n = porGenero.get(g) || 0; if (n < 2) { saida.push(t); porGenero.set(g, n + 1); } if (saida.length === quantos) return saida; }
 for (const { t } of lista) { if (saida.length === quantos) break; if (!saida.includes(t)) saida.push(t); }
 return saida;
}
/** Mesma franquia, na ordem que a equipe marcou; sem número, vale o ano. */
export function ordemParaAssistir<T extends Base>(titulo: T, dados: readonly T[]): T[] {
 const nome = semAcento(titulo.franquia).trim(); if (!nome) return [];
 const lista = dados.filter(t => semAcento(t.franquia).trim() === nome).sort((a, b) => (a.ordem ?? 1e6) - (b.ordem ?? 1e6) || a.ano - b.ano || a.nome.localeCompare(b.nome));
 return lista.length > 1 ? lista : [];
}
/** Estreias agrupadas por estação, da mais nova para a mais antiga. */
export function guiaDeEstacoes<T extends Base>(dados: readonly T[]) {
 const grupos = new Map<string, { chave: string; nome: string; titulos: T[] }>();
 for (const t of dados) {
  const n = ESTACOES_ANO.indexOf(t.estacao || ''), chave = `${t.ano}-${n + 1}`, g = grupos.get(chave) || { chave, nome: n < 0 ? String(t.ano) : `${t.estacao} ${t.ano}`, titulos: [] as T[] };
  g.titulos.push(t); grupos.set(chave, g);
 }
 return [...grupos.values()].sort((a, b) => { const [x, y] = [a, b].map(g => g.chave.split('-').map(Number)); return y[0] - x[0] || y[1] - x[1]; });
}
/** Só YouTube: o trailer oficial fica lá, e o endereço vira o código do vídeo. */
export function idDoTrailer(url: string | undefined): string { return /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})(?![\w-])/.exec(url || '')?.[1] || ''; }
export const minutosDeLeitura = (t: unknown) => Math.max(1, Math.round(String(t || '').trim().split(/\s+/).length / 200));
