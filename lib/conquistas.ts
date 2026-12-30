import type { FraseTrancada } from './frases';
import { CATEGORIAS, METAS_CATEGORIA } from './categorias';
export type RaridadeConquista = 'comum' | 'rara' | 'epica' | 'lendaria' | 'mitica';
/** Modelo 3D do emblema; os arquivos ficam em public/emblemas. */
export type FormaConquista = 'lua' | 'dragao' | 'oni' | 'fenix' | 'objeto';
export type ConquistaDefinicao = {
 badgeId: string; titulo: string; descricao: string; raridade: RaridadeConquista;
 forma: FormaConquista; cor: string; meta: number; feito: string;
 /** Emblemas da mesma família evoluem: cada estágio mantém os detalhes do anterior. */
 familia: string; estagio: number; secreta?: boolean;
 /** Categoria de anime (lib/categorias): o próprio objeto 3D é o símbolo. */
 categoria?: string;
};
export const RARIDADES: readonly RaridadeConquista[] = ['comum', 'rara', 'epica', 'lendaria', 'mitica'];
export const VAGAS_DESTAQUE = 5;

const PADRAO_RARIDADES: RaridadeConquista[] = ['comum', 'rara', 'epica', 'lendaria', 'mitica'];
type Degrau = [badgeId: string, meta: number, titulo: string, feito?: string];
function familia(id: string, forma: FormaConquista, cor: string, feito: string, descrever: (meta: number) => string, degraus: Degrau[]): ConquistaDefinicao[] {
 return degraus.map(([badgeId, meta, titulo, proprio], i) => ({ badgeId, meta, titulo, forma, cor, familia: id, estagio: i + 1,
  feito: proprio || feito, raridade: PADRAO_RARIDADES[i], descricao: descrever(meta) }));
}
const unica = (badgeId: string, titulo: string, descricao: string, raridade: RaridadeConquista, forma: FormaConquista,
 cor: string, meta: number, feito: string, secreta = false): ConquistaDefinicao =>
 ({ badgeId, titulo, descricao, raridade, forma, cor, meta, feito, familia: badgeId, estagio: 1, secreta });
const vezes = (um: string, muitos: (n: number) => string) => (n: number) => n === 1 ? um : muitos(n);

export const conquistas: readonly ConquistaDefinicao[] = [
 unica('boas-vindas', 'Sua jornada começa', 'Entre para o Yokira.', 'comum', 'lua', '#70e0ad', 1, 'conta'),
 ...familia('colecao', 'fenix', '#a6e680', 'colecao', vezes('Salve 1 título.', n => `Salve ${n} títulos.`), [
  ['primeira-colecao', 1, 'Primeira página'], ['colecionador', 10, 'Olhar curioso'], ['acervo-25', 25, 'Arquivista'], ['biblioteca-viva', 50, 'Biblioteca viva'], ['acervo-150', 150, 'Relicário']]),
 ...familia('finais', 'dragao', '#68c7ff', 'concluidos', vezes('Conclua 1 título.', n => `Conclua ${n} títulos.`), [
  ['primeiro-final', 1, 'Primeiro final'], ['tres-finais', 3, 'Além do fim'], ['dez-finais', 10, 'Contador de sagas'], ['vinte-finais', 20, 'Crônicas completas'], ['cem-finais', 100, 'Guardião de histórias']]),
 ...familia('maratona', 'dragao', '#ff849c', 'episodios', n => `Assista ${n} episódios.`, [
  ['maratona-25', 25, 'Aquecimento'], ['maratona-100', 100, 'Maratonista'], ['maratona-500', 500, 'Sem pausa'], ['maratona-1000', 1000, 'Além do sono']]),
 ...familia('critico', 'fenix', '#ffb18b', 'avaliados', vezes('Dê 1 nota.', n => `Dê ${n} notas.`), [
  ['primeira-nota', 1, 'Primeira nota'], ['critico', 10, 'Olhar crítico'], ['juri', 25, 'Júri'], ['oraculo', 75, 'Oráculo']]),
 ...familia('forum', 'fenix', '#91b7ff', 'forum', vezes('Publique 1 vez.', n => `Publique ${n} tópicos.`), [
  ['primeira-publicacao', 1, 'Sua voz', 'publicacoes'], ['cronista', 5, 'Cronista'], ['forum-20', 20, 'Narrador'], ['forum-50', 50, 'Lenda do fórum']]),
 ...familia('conversa', 'lua', '#8ce8c3', 'respostas', vezes('Responda 1 vez.', n => `Escreva ${n} respostas.`), [
  ['primeira-resposta', 1, 'Olá, mundo'], ['conversador', 10, 'Boa conversa'], ['resposta-50', 50, 'Conselheiro'], ['resposta-200', 200, 'Alma da roda']]),
 ...familia('chat', 'lua', '#7fe3ff', 'chat', n => `Envie ${n} mensagens no chat.`, [
  ['chat-10', 10, 'Puxando papo'], ['chat-100', 100, 'Sempre online'], ['chat-500', 500, 'Voz do Yokira']]),
 ...familia('votos', 'dragao', '#e7a7ce', 'votos', vezes('Vote 1 vez.', n => `Participe de ${n} votações.`), [
  ['primeiro-voto', 1, 'Primeiro voto'], ['voz-ativa', 10, 'Voz ativa'], ['voto-50', 50, 'Decisivo']]),
 ...familia('jogos', 'oni', '#ff9c74', 'jogosConcluidos', vezes('Conclua 1 partida.', n => `Conclua ${n} partidas.`), [
  ['primeiro-jogo', 1, 'Primeiro desafio', 'jogos'], ['dez-desafios', 10, 'Espírito de desafio'], ['jogos-50', 50, 'Veterano de arena'], ['jogos-200', 200, 'Invencível']]),
 ...familia('vitorias', 'oni', '#ffd479', 'vitorias', vezes('Vença 1 adivinhação.', n => `Vença ${n} adivinhações.`), [
  ['primeira-vitoria', 1, 'Primeira vitória'], ['cinco-vitorias', 5, 'Chama'], ['vitoria-25', 25, 'Mestre do palpite'], ['vitoria-100', 100, 'Vidente']]),
 ...familia('amizade', 'lua', '#f5a4df', 'amizades', vezes('Faça 1 amizade.', n => `Tenha ${n} amizades.`), [
  ['primeiro-vinculo', 1, 'Primeiro vínculo'], ['amizade-5', 5, 'Grupo'], ['amizade-15', 15, 'Guilda'], ['amizade-40', 40, 'Ídolo']]),
 ...familia('anfitriao', 'dragao', '#8ed3ed', 'salasCriadas', vezes('Crie 1 sala.', n => `Crie ${n} salas.`), [
  ['anfitriao', 1, 'A casa é sua'], ['anfitriao-5', 5, 'Cineclube'], ['anfitriao-20', 20, 'Grande anfitrião']]),
 ...familia('companhia', 'fenix', '#b9dfa0', 'salasParticipadas', n => `Entre em ${n} salas.`, [
  ['companhia', 3, 'Boa companhia'], ['companhia-10', 10, 'Figura presente'], ['companhia-30', 30, 'Alma da sessão']]),
 ...familia('presenca', 'dragao', '#b89aff', 'dias', n => `Volte em ${n} dias diferentes.`, [
  ['dias-3', 3, 'Voltou'], ['dias-7', 7, 'Frequente'], ['dias-30', 30, 'Fiel'], ['dias-100', 100, 'Morador'], ['dias-365', 365, 'Eterno']]),
 ...familia('nivel', 'fenix', '#ffe59b', 'xp', n => `Alcance ${n.toLocaleString('pt-BR')} XP.`, [
  ['xp-500', 500, 'Faísca'], ['xp-2000', 2000, 'Ascensão'], ['presenca-lendaria', 5000, 'Presença lendária'], ['xp-10000', 10000, 'Mito']]),
 ...familia('missoes', 'oni', '#7ef0c9', 'missoes', vezes('Resgate 1 missão.', n => `Resgate ${n} missões.`), [
  ['missoes-4', 4, 'Em missão'], ['missoes-25', 25, 'Aventureiro'], ['missoes-75', 75, 'Caçador'], ['missoes-200', 200, 'Rank S'], ['missoes-400', 400, 'Além do rank']]),
 ...familia('semana', 'fenix', '#ffcf6b', 'semanasPerfeitas', vezes('Complete 1 semana de missões.', n => `Complete ${n} semanas de missões.`), [
  ['semana-1', 1, 'Semana perfeita'], ['semana-4', 4, 'Mês impecável'], ['semana-12', 12, 'Temporada de ouro'], ['semana-30', 30, 'Imparável'], ['semana-52', 52, 'Um ano perfeito']]),
 ...familia('favoritos', 'lua', '#ff8fa8', 'favoritos', n => `Favorite ${n} animes.`, [
  ['favoritos-5', 5, 'Coração mole'], ['favoritos-20', 20, 'Colecionador de amores'], ['favoritos-60', 60, 'Coração gigante']]),
 ...familia('comentarista', 'fenix', '#8fd4ff', 'comentariosEpisodio', vezes('Comente 1 episódio.', n => `Comente ${n} vezes em episódios.`), [
  ['comenta-1', 1, 'Primeira reação'], ['comenta-25', 25, 'Comentarista'], ['comenta-100', 100, 'Voz da plateia']]),
 ...familia('clubes', 'dragao', '#b6a0ff', 'clubes', vezes('Entre em 1 clube.', n => `Entre em ${n} clubes.`), [
  ['clube-1', 1, 'Sócio'], ['clube-5', 5, 'De todas as tribos']]),
 ...familia('recados', 'lua', '#ffb0d8', 'recados', vezes('Deixe recado para 1 pessoa.', n => `Deixe recados para ${n} pessoas.`), [
  ['recado-1', 1, 'Passei aqui'], ['recado-10', 10, 'Boa vizinhança'], ['recado-40', 40, 'Querido por todos']]),
 ...familia('bolao', 'oni', '#9fe870', 'bolao', vezes('Acerte 1 bolão.', n => `Acerte ${n} bolões.`), [
  ['bolao-1', 1, 'Bom palpite'], ['bolao-3', 3, 'Faro apurado'], ['bolao-8', 8, 'Profeta']]),
 ...familia('album', 'dragao', '#ffd98a', 'cartas', n => `Junte ${n} cartas diferentes.`, [
  ['album-10', 10, 'Primeiro baralho'], ['album-30', 30, 'Mão cheia'], ['album-75', 75, 'Colecionador de cartas'], ['album-150', 150, 'Dono do baralho']]),
 unica('explorador-jogos', 'Todos os caminhos', 'Experimente 4 modos de jogo.', 'epica', 'oni', '#a9a0ff', 4, 'modos'),
 unica('mestre-modos', 'Senhor das arenas', 'Jogue os 12 modos.', 'mitica', 'oni', '#c9a6ff', 12, 'modos', true),
 unica('coruja', 'Coruja', 'Participe de madrugada.', 'lendaria', 'lua', '#8f9bff', 1, 'madrugada', true),
 unica('gosto-perfeito', 'Gosto impecável', 'Dê 10 notas máximas.', 'lendaria', 'fenix', '#fff0a6', 10, 'notasMaximas', true),
 ...CATEGORIAS.flatMap(c => c.titulos.map((titulo, i): ConquistaDefinicao => ({ badgeId: `cat-${c.id}-${i + 1}`, titulo, descricao: `Some ${METAS_CATEGORIA[i].toLocaleString('pt-BR')} pontos em ${c.genero}.`,
  raridade: PADRAO_RARIDADES[i], forma: 'objeto', cor: c.cor, meta: METAS_CATEGORIA[i], feito: `cat:${c.id}`, familia: `cat-${c.id}`, estagio: i + 1, categoria: c.id }))),
 unica('um-ano', 'Um ano de Yokira', 'Complete um ano de conta.', 'mitica', 'dragao', '#ff9ccb', 365, 'idade', true),
];
export type ConquistaProgresso = Omit<ConquistaDefinicao, 'feito'> & { progresso: number; obtidaEm: number | null };
export type ModoVitrine = 'manual' | 'raridade' | 'estagio';
export type HallConquistas = { conquistas: ConquistaProgresso[]; destaques: string[]; modo: ModoVitrine; frase: string; frases: string[]; trancadas: FraseTrancada[] };
export const nomesRaridades: Record<RaridadeConquista, string> = { comum: 'Comum', rara: 'Rara', epica: 'Épica', lendaria: 'Lendária', mitica: 'Mítica' };
export function obterConquista(badgeId: string) { return conquistas.find(item => item.badgeId === badgeId); }

/** Melhores emblemas obtidos, um por família. */
export function melhoresEmblemas(obtidas: { badgeId: string; obtidaEm: number }[], modo: 'raridade' | 'estagio'): string[] {
 const lista = obtidas.flatMap(o => { const c = obterConquista(o.badgeId); return c ? [{ ...c, obtidaEm: o.obtidaEm }] : []; });
 const peso = (c: ConquistaDefinicao) => modo === 'raridade'
  ? RARIDADES.indexOf(c.raridade) * 10 + c.estagio : c.estagio * 10 + RARIDADES.indexOf(c.raridade);
 lista.sort((a, b) => peso(b) - peso(a) || b.obtidaEm - a.obtidaEm || a.badgeId.localeCompare(b.badgeId));
 const familias = new Set<string>();
 return lista.filter(c => !familias.has(c.familia) && familias.add(c.familia)).slice(0, VAGAS_DESTAQUE).map(c => c.badgeId);
}
