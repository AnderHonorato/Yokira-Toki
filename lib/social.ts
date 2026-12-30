import type { ConquistaProgresso } from './conquistas';
import type { Plano } from './planos';
import type { VisualPerfil } from './personalizacao-perfil';

export type RelacaoSocial = 'proprio' | 'nenhuma' | 'amigo' | 'recebida' | 'enviada' | 'bloqueado';
export type PessoaSocial = { id: string; nome: string; handle: string; nivel: number; avatar?: string; online?: boolean; relacao: RelacaoSocial; moldura?: string; progresso?: number; premium?: boolean };
export type PerfilSocial = PessoaSocial & {
 visual?: VisualPerfil; avatar: string; banner: string; compartilharAtividade: boolean; atividade: AtividadePerfil | null; xp: number; criadoEm: number;
 bio: string; publico: boolean; mostrarConquistas: boolean; atualizadoEm: number; frase?: string; plano?: Plano | null;
 conquistas: ConquistaProgresso[];
};
export type AtividadePerfil = { tituloId: string; titulo: string; episodioId: string; episodio: number; atualizadoEm: number };
export type CartaoPerfil = PessoaSocial & { visual?: VisualPerfil; avatar: string; banner: string; acessivel: boolean; frase?: string; plano?: Plano | null; conquistas: ConquistaProgresso[]; atividade: AtividadePerfil | null };
export type PainelAmizades = { mostroOnline?: boolean;
 amigos: PessoaSocial[]; recebidas: PessoaSocial[]; enviadas: PessoaSocial[];
 bloqueados: PessoaSocial[]; resultados: PessoaSocial[];
};
export type OperacaoAmizade = 'solicitar' | 'aceitar' | 'recusar' | 'cancelar' | 'remover' | 'bloquear' | 'desbloquear';
export type EdicaoPerfil = { visual?:VisualPerfil; nome: string; handle: string; bio: string; publico: boolean; mostrarConquistas: boolean; avatar?: string; banner?: string; compartilharAtividade?: boolean };
