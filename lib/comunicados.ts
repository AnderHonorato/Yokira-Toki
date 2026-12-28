/** Avisos da equipe, do jeito que o site e a administração recebem. */
export const FORMATOS = { faixa: 'Faixa no topo', janela: 'Janela', sino: 'Sino' } as const;
export type Formato = keyof typeof FORMATOS;
export const TONS = { info: 'Informação', festa: 'Festa', atencao: 'Atenção', sakura: 'Sakura', ouro: 'Ouro', jade: 'Jade' } as const;
export type Tom = keyof typeof TONS;
export type Comunicado = { id: string; titulo: string; corpo: string; formato: Formato; tom: Tom; destino: string; rotulo: string; imagem: string };
/** `visto`: esta conta já foi contada. */
export type ComunicadoVigente = Comunicado & { visto: boolean };
export type SituacaoComunicado = 'ativo' | 'agendado' | 'encerrado';
export type ComunicadoAdmin = Comunicado & { publico: 'todos' | 'logados' | 'pessoa'; handle: string; inicioEm: number; fimEm: number | null; situacao: SituacaoComunicado; vistos: number; fechados: number; autor: string; meu: boolean; podeMexer: boolean; criadoEm: number };
export const LIMITES_AVISO = { titulo: 80, corpo: 400, rotulo: 30 };
/** Só administradores: interromper todo mundo com janela ou encher o sino de todas as contas. */
export const soAdministrador = (formato: string, publico: string) => formato === 'janela' || (formato === 'sino' && publico !== 'pessoa');
