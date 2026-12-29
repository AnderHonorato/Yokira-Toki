export type Plano = 'apoio' | 'yokira';
export const NOMES_PLANO: Record<Plano, string> = { apoio: 'Apoiador', yokira: 'Yokira' };
export type MeuPlano = { codigos: Record<Plano, string>; ativo: boolean; plano: Plano | null; desde: number; ate: number; avisou: boolean; servidorEm: number;
 /** Dias de Apoiador guardados para depois do Yokira, em ms; -1 é sem prazo. */
 depois: number; acabouEm: number; pagamento: Pagamento | null };
export type EstadoPagamento = 'enviado' | 'conferindo' | 'ativado' | 'recusado';
export type Pagamento = { plano: Plano; estado: EstadoPagamento; criadoEm: number; conferindoEm: number | null; resolvidoEm: number | null };
/** O que veste o perfil na hora em que o plano Yokira é ativado. */
export const VISUAL_YOKIRA = { moldura: 'yokira', borda: 'yokira', tema: 'yokira', nome: 'veneno', chat: 'nome' };
/** Abre a janela dos planos de qualquer lugar do site. */
export const EVENTO_PLANOS = 'yokira:planos';
export const abrirPlanos = () => window.dispatchEvent(new Event(EVENTO_PLANOS));
/** Tempo que falta, em partes. Sempre arredonda para baixo: nunca promete mais do que existe. */
export function tempoRestante(ate: number, agora: number) {
 const s = Math.max(0, Math.floor((ate - agora) / 1000));
 return { dias: Math.floor(s / 86400), horas: Math.floor(s / 3600) % 24, minutos: Math.floor(s / 60) % 60, segundos: s % 60, acabou: s === 0 };
}
