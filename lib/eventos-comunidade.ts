import type { FaixaTier } from './tier';
import { CORES_TIER } from './tier';

/** Regras dos eventos da comunidade, iguais no servidor e na tela. Datas sempre no horário de Brasília. */
const DIA = 86_400_000, FUSO = 3 * 3_600_000;

/* ---------- Pedidos ---------- */
export const LIMITES_PEDIDO = { porSemana: 3, votos: 30, nome: 80 } as const;
/** "Dr. Stone!", "dr stone" e "DR STÓNE" são o mesmo pedido. */
export const chavePedido = (nome: string) => nome.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
export type EstadoPedido = 'aberto' | 'atendido' | 'recusado' | 'junto';

/* ---------- Mês ---------- */
export type Mes = { chave: string; nome: string; inicio: number; fim: number };
const NOMES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const MES_VALIDO = /^20\d\d-(0[1-9]|1[0-2])$/;
export function mesPor(chave: string): Mes {
 const ano = Number(chave.slice(0, 4)), m = Number(chave.slice(5)) - 1;
 return { chave, nome: `${NOMES[m]} de ${ano}`, inicio: Date.UTC(ano, m, 1) + FUSO, fim: Date.UTC(ano, m + 1, 1) + FUSO };
}
export const mesDe = (agora: number) => mesPor(new Date(agora - FUSO).toISOString().slice(0, 7));
export const mesSeguinte = (mes: Mes) => mesDe(mes.fim);

/* ---------- Mata-mata ---------- */
export const TAMANHOS_CHAVE = [8, 16] as const;
export const REGRA_EMPATE = 'Empatou? Passa quem tem o menor número na chave.';
/** Os confrontos vão até o dia 24 e o campeão fica no alto até o mês virar. */
const DIAS_DE_CHAVE = 24;
export type Janela = { inicio: number; fim: number };
/** Prazos em dias inteiros. Uma chave criada no meio do mês divide só os dias que restam; sem dia para cada rodada, não há chave. */
export function janelasDaChave(mes: Mes, criadoEm: number, rodadas: number): Janela[] | null {
 const diaCriado = Math.floor((criadoEm - FUSO) / DIA) * DIA + FUSO, inicio = Math.max(mes.inicio, diaCriado), normal = mes.inicio + DIAS_DE_CHAVE * DIA;
 const fim = normal - inicio >= rodadas * 2 * DIA ? normal : mes.fim, dias = Math.floor((fim - inicio) / DIA);
 if (dias < rodadas) return null;
 const corte = (k: number) => inicio + Math.floor(dias * k / rodadas) * DIA;
 return Array.from({ length: rodadas }, (_, i) => ({ inicio: corte(i), fim: corte(i + 1) }));
}
export const nomeRodada = (rodada: number, total: number) => ['Final', 'Semifinal', 'Quartas', 'Oitavas'][total - rodada] || `Rodada ${rodada}`;
/** Ordem clássica: os números 1 e 2 só se encontram na final. Devolve posições a partir de zero. */
export function ordemDaChave(tamanho: number): number[] {
 let ordem = [0];
 while (ordem.length < tamanho) { const n = ordem.length * 2; ordem = ordem.flatMap(p => [p, n - 1 - p]); }
 return ordem;
}
export type VotoSomado = { rodada: number; confronto: number; tituloId: string; total: number };
export type Confronto = { a: string | null; b: string | null; numeroA: number; numeroB: number; votosA: number | null; votosB: number | null; vencedor: string | null };
export type Rodada = Janela & { rodada: number; nome: string; estado: 'futura' | 'aberta' | 'encerrada'; confrontos: Confronto[] };
export type Chave = { rodadas: Rodada[]; aberta: number | null; campeao: string | null };
/** A chave inteira sai dos participantes, dos votos e do relógio: nada precisa rodar na virada da rodada. */
export function montarChave(participantes: string[], votos: VotoSomado[], janelas: Janela[], agora: number): Chave {
 const numero = new Map(participantes.map((id, i) => [id, i + 1])), soma = new Map(votos.map(v => [`${v.rodada}-${v.confronto}-${v.tituloId}`, v.total]));
 let vivos: (string | null)[] = ordemDaChave(participantes.length).map(i => participantes[i]), campeao: string | null = null;
 const rodadas = janelas.map((j, i): Rodada => {
  const rodada = i + 1, estado = agora >= j.fim ? 'encerrada' : agora >= j.inicio ? 'aberta' : 'futura', confrontos: Confronto[] = [];
  for (let c = 0; c < vivos.length; c += 2) {
   const a = vivos[c], b = vivos[c + 1], total = (id: string | null) => id ? soma.get(`${rodada}-${c / 2}-${id}`) || 0 : 0, numeroA = numero.get(a || '') || 0, numeroB = numero.get(b || '') || 0;
   const votosA = total(a), votosB = total(b);
   confrontos.push({ a, b, numeroA, numeroB, votosA, votosB, vencedor: estado === 'encerrada' ? votosA > votosB || (votosA === votosB && numeroA < numeroB) ? a : b : null });
  }
  vivos = confrontos.map(c => c.vencedor);
  if (rodada === janelas.length) campeao = vivos[0];
  return { ...j, rodada, nome: nomeRodada(rodada, janelas.length), estado, confrontos };
 });
 return { rodadas, aberta: rodadas.find(r => r.estado === 'aberta')?.rodada ?? null, campeao };
}

/* ---------- Média das tier lists ---------- */
export const MINIMO_TIER = 3;
/** Posição de 0 (topo) a 1 (fundo): o topo de 4 faixas vale o mesmo que o topo de 8. */
export const posicaoTier = (faixa: number, quantas: number) => quantas > 1 ? faixa / (quantas - 1) : 0;
export type MediaTier = { id: string; media: number; pessoas: number };
export function faixasDaMedia(medias: MediaTier[]): FaixaTier[] {
 const nomes = ['S', 'A', 'B', 'C', 'D'];
 const ordem = [...medias].sort((a, b) => a.media - b.media || b.pessoas - a.pessoas || a.id.localeCompare(b.id));
 return nomes.map((nome, i) => ({ nome, cor: CORES_TIER[i], itens: ordem.filter(m => Math.min(4, Math.floor(m.media * 5)) === i).map(m => m.id) }));
}
/** Só diferenças que se notam: pelo menos um quarto da lista de distância. */
export function diferencaTier(faixa: number, quantas: number, media: number | undefined): 'acima' | 'abaixo' | null {
 if (media === undefined) return null;
 const d = media - posicaoTier(faixa, quantas);
 return d >= .25 ? 'acima' : d <= -.25 ? 'abaixo' : null;
}

/* ---------- Parecidos ---------- */
/** Menos gente que isso em comum poderia apontar para alguém; então nem conta. */
export const MINIMO_PESSOAS = 3;
export type Parecido = { id: string; motivo: string };
type Base = { id: string; nome: string; generos: string[]; nota: number };
const juntar = (l: string[]) => l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : l[0];
export function escolherParecidos(titulo: Base, catalogo: Base[], emComum: { tituloId: string; pessoas: number }[], limite = 6): Parecido[] {
 const pessoas = new Map(emComum.filter(e => e.pessoas >= MINIMO_PESSOAS).map(e => [e.tituloId, e.pessoas])), maior = Math.max(1, ...pessoas.values());
 return catalogo.filter(t => t.id !== titulo.id).map(t => {
  const comuns = titulo.generos.filter(g => t.generos.includes(g)), uniao = new Set([...titulo.generos, ...t.generos]).size || 1, gente = pessoas.get(t.id) || 0;
  return { t, comuns, gente, pontos: 3 * comuns.length / uniao + 3 * gente / maior };
 }).filter(x => x.pontos > 0).sort((a, b) => b.pontos - a.pontos || b.t.nota - a.t.nota || a.t.id.localeCompare(b.t.id)).slice(0, limite)
  .map(({ t, comuns, gente }) => ({ id: t.id, motivo: gente ? comuns.length ? `Mesmo público e ${comuns[0]}` : 'Quem curte um curte o outro' : `Também tem ${juntar(comuns.slice(0, 2))}` }));
}

/** "3 dias", "5 h" ou "menos de 1 h". */
export function faltam(ate: number, agora = Date.now()) {
 const h = Math.floor(Math.max(0, ate - agora) / 3_600_000);
 return h >= 48 ? `${Math.floor(h / 24)} dias` : h ? `${h} h` : 'menos de 1 h';
}
