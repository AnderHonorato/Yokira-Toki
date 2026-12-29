/** Contas do acervo que a tela e o servidor usam: busca, novidades, parecidos e ordem para assistir. */
export type FichaExtra = { nomes?: string; trailer?: string; classificacao?: string; franquia?: string; ordem?: number; estacao?: string; adicionadoEm?: number };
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
 // Um erro em palavra de 4 a 7 letras, dois nas maiores.
 const perto = (p: string, n: string) => { const l = p.length < 4 ? 0 : p.length < 8 ? 1 : 2; return n.startsWith(p) || (l > 0 && (distancia(p, n, l) <= l || (n.length > p.length && distancia(p, n.slice(0, p.length), l) <= l))); };
 if (q.every(p => todas.some(n => perto(p, n)))) return 40;
 return junto.length > 2 && semAcento(t.sinopse).includes(junto) ? 10 : 0;
}
export const buscar = <T extends Pick<Base, 'nome' | 'sinopse' | 'nomes' | 'nota'>>(dados: readonly T[], busca: string) => dados.map(t => ({ t, p: encaixe(t, busca) })).filter(x => x.p).sort((a, b) => b.p - a.p || b.t.nota - a.t.nota).map(x => x.t);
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
