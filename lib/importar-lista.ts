import type { SituacaoColecao } from './colecao';

/** Uma linha do arquivo. `numero` é o código do anime no arquivo, quando existe. */
export type ItemArquivo = { nome: string; numero: number; situacao: SituacaoColecao; episodiosVistos: number; nota: number | null };
export type ItemImportado = { tituloId: string; situacao: SituacaoColecao; episodiosVistos: number; nota: number | null };
export const LIMITE_ARQUIVO = 12 * 1024 * 1024, LIMITE_ITENS = 500;
const SITUACOES: Record<string, SituacaoColecao> = { watching: 'assistindo', completed: 'concluido', 'on-hold': 'pausado', onhold: 'pausado', dropped: 'abandonado', 'plan to watch': 'planejado', plantowatch: 'planejado', '1': 'assistindo', '2': 'concluido', '3': 'pausado', '4': 'abandonado', '6': 'planejado' };
/** Códigos dos títulos que já vêm no site: o arquivo costuma trazer o nome em japonês. */
const NUMEROS: Record<number, string> = { 41467: '1', 21: '2', 52991: '3', 20: '4', 5114: '5', 9253: '6', 11061: '7', 37521: '8', 1: '9', 32281: '10', 199: '11', 33352: '12', 42310: '13', 54492: '14', 28851: '15', 37510: '16', 51009: '17', 28891: '18', 57555: '19', 19: '20' };
export const chaveNome = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const inteiro = (v: string, max: number) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0; };
export function lerRegistro(campo: (nome: string) => string): ItemArquivo | null {
 const nome = campo('series_title').trim().slice(0, 200), situacao = SITUACOES[campo('my_status').trim().toLowerCase()];
 if (!nome || !situacao) return null;
 return { nome, numero: inteiro(campo('series_animedb_id'), 1e9), situacao, episodiosVistos: inteiro(campo('my_watched_episodes'), 100000), nota: inteiro(campo('my_score'), 10) || null };
}
/** Separa o que existe no acervo do que falta. Sem nome igual ou código conhecido, não chuta. */
export function casarLista(itens: readonly ItemArquivo[], catalogo: readonly { id: string; nome: string; slug: string }[]) {
 const porNome = new Map(catalogo.flatMap(t => [[chaveNome(t.slug), t.id], [chaveNome(t.nome), t.id]] as [string, string][])), ids = new Set(catalogo.map(t => t.id));
 const achados = new Map<string, ItemImportado>(), faltam: string[] = [];
 for (const i of itens) {
  const fixo = NUMEROS[i.numero], id = fixo && ids.has(fixo) ? fixo : porNome.get(chaveNome(i.nome));
  if (!id) faltam.push(i.nome);
  else if (!achados.has(id)) achados.set(id, { tituloId: id, situacao: i.situacao, episodiosVistos: i.episodiosVistos, nota: i.nota });
 }
 return { achados: [...achados.values()], faltam };
}
