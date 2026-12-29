import { CATEGORIAS } from './categorias';
/** Textos e datas que acompanham cada emblema na tela de detalhe. */
const FRASES: Record<string, string> = {
 'boas-vindas': 'Toda lenda começa com um primeiro passo', colecao: 'Quem guarda histórias nunca caminha só', finais: 'Todo fim acende um novo começo',
 maratona: 'Só mais um, e a noite vira aventura', critico: 'Olhos que enxergam além da tela', forum: 'Palavras também movem mundos', conversa: 'Uma resposta pode mudar um dia',
 chat: 'Onde há conversa, há luar', votos: 'Sua voz também decide o destino', jogos: 'A arena reconhece quem persiste', vitorias: 'O instinto acerta antes da razão',
 amizade: 'Laços florescem em qualquer estação', anfitriao: 'Sua porta aberta reúne mundos', companhia: 'Histórias brilham mais em boa companhia', presenca: 'Quem volta sempre encontra o caminho',
 nivel: 'Das cinzas nasce quem não desiste', missoes: 'Cada missão forja um guerreiro', semana: 'Sete dias, nenhuma chama apagada', favoritos: 'O coração escolhe antes de nós',
 comentarista: 'Cada cena merece um eco', clubes: 'Uma bandeira, muitas histórias', recados: 'Pequenas palavras, grandes marés', bolao: 'O futuro sussurra a quem escuta', album: 'Cada carta esconde um mundo',
 'explorador-jogos': 'Nenhum caminho ficou por trilhar', 'mestre-modos': 'Todas as arenas se curvam a você', coruja: 'A madrugada guarda os seus segredos',
 'gosto-perfeito': 'A beleza reconhece quem a vê', 'um-ano': 'Um ano inteiro, um lar para sempre',
};
const FRASES_NIVEL = ['A raposa desperta para a jornada', 'Duas caudas, mil caminhos', 'O vento conhece o seu nome', 'Chamas violetas guiam a subida',
 'O ouro só se curva aos soberanos', 'Sua lenda já corre o mundo', 'Entre estrelas, uma nova guardiã', 'O tempo não apaga quem brilha', 'Nove caudas, nenhum limite'];
export const fraseEmblema = (familia: string) => FRASES[familia] || CATEGORIAS.find(c => `cat-${c.id}` === familia)?.frase || 'Uma história que só você viveu';
export const fraseNivel = (tier: number) => FRASES_NIVEL[Math.min(FRASES_NIVEL.length - 1, Math.max(0, tier))];
/** Emblemas da primeira versão do site; os demais entraram com a coleção evolutiva. */
const PRIMEIROS = new Set(['primeira-colecao', 'colecionador', 'biblioteca-viva', 'tres-finais', 'vinte-finais', 'cem-finais', 'critico', 'primeira-publicacao', 'cronista', 'conversador', 'voz-ativa', 'primeiro-jogo', 'dez-desafios', 'cinco-vitorias', 'primeiro-vinculo', 'anfitriao', 'companhia', 'presenca-lendaria', 'boas-vindas', 'explorador-jogos']);
export const lancamentoEmblema = (badgeId: string) => PRIMEIROS.has(badgeId) ? '2026-12-02' : badgeId.startsWith('album-') ? '2026-12-29' : '2026-12-28';
export const LANCAMENTO_NIVEIS = '2026-12-28';
export const dataBonita = (valor: string | number) => new Date(typeof valor === 'string' ? `${valor}T12:00:00` : valor).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });

export type AlvoEmblema = { tipo: 'conquista'; badgeId: string; obtidaEm: number | null; dono?: boolean; previa?: boolean; estagios?: { badgeId: string; obtidaEm: number | null; progresso: number; meta: number }[] }
 | { tipo: 'nivel'; nivel: number; dono?: boolean };
export const EVENTO_EMBLEMA = 'yokira:emblema';
/** Qualquer emblema da página abre a mesma tela de detalhe. */
export function abrirEmblema(alvo: AlvoEmblema) { window.dispatchEvent(new CustomEvent<AlvoEmblema>(EVENTO_EMBLEMA, { detail: alvo })); }
