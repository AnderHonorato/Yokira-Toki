import { podeModerar, type Usuario } from './permissoes';
import type { Escrita, Leitura } from './comunidade-base';
import { ErroApi } from './validacao';
import { escritas as escritasMembro } from './comunidade-api';
import * as site from './site';
import * as comunicados from './comunicados';
import * as conversas from './conversas';
import * as pessoas from './pessoas';
import * as eventos from './eventos-comunidade';
import * as limpeza from './acervo-limpeza';
import * as horarios from './horarios';
import * as apoiadores from './apoiadores';
import * as copia from './copia';
import * as problemas from './problemas-video';
import * as senha from './senha';
import * as legendas from './legendas';

const modulos = [site, comunicados, conversas, pessoas, eventos, limpeza, horarios, apoiadores, copia, problemas, senha, legendas];
const juntar = <T>(listas: Record<string, T>[]) => Object.assign(Object.create(null), ...listas) as Record<string, T>;
export const leiturasEquipe = juntar<Leitura>(modulos.map(m => m.leiturasEquipe));
export const escritasEquipe = juntar<Escrita>(modulos.map(m => m.escritasEquipe));
export const leiturasAbertas = juntar<Leitura>(modulos.map(m => m.leituras));
export const escritasAbertas = juntar<Escrita>(modulos.map(m => m.escritas));
const RESERVADAS = new Set(['chat-global-moderacao', 'banners-admin', 'salas-moderacao', 'temporadas-admin', 'acervo-admin', 'resumo-admin', 'moderacao', 'chat-painel',
 'chat-global-moderar', 'chat-comando', 'salvar-banner', 'arquivar-banner', 'configurar-banners', 'moderar-mensagem-sala', 'salvar-aparencia', 'salvar-acervo', 'salvar-temporada', 'salvar-episodio',
 'idade-configurar', 'episodio-marcas', 'simular-evolucao', 'suspender-usuario', 'alterar-papel', 'moderar-conteudo', 'resolver-denuncia', 'moderar-catalogo', 'editar-usuario', 'editar-conteudo']);
export const acaoDaEquipe = (acao: string) => RESERVADAS.has(acao) || acao in leiturasEquipe || acao in escritasEquipe;
/** Para quem não é da equipe, a administração não existe: a resposta é a de uma ação desconhecida. */
export function exigirEquipe(usuario: Usuario | null, acao: string) {
 if (acaoDaEquipe(acao) && !(usuario && podeModerar(usuario))) throw new ErroApi('Ação desconhecida.');
}
/** Escritas de qualquer conta. O que não está aqui nem na equipe recebe sempre a mesma recusa, antes de qualquer outra regra. */
const DE_TODOS = new Set(['excluir-conta', 'chat-digitando', 'chat-global-enviar', 'atividade-video', 'equipar-conquistas', 'salvar-perfil-social', 'amizade', 'notificacoes-ver', 'progresso-episodio',
 'sala-criar', 'sala-entrar', 'sala-entrar-chat', 'sala-mensagem', 'sala-sair', 'sala-encerrar', 'sala-expulsar', 'sala-sincronizar', 'sala-trancar', 'sala-episodio', 'sala-convidar', 'sala-ausente', 'sala-apagar-mensagem', 'acompanhamento', 'denunciar', 'jogo', 'lista', 'perfil', 'progresso', 'publicar', 'responder', 'votar']);
export function exigirEscrita(usuario: Usuario, acao: string) {
 exigirEquipe(usuario, acao);
 if (!acaoDaEquipe(acao) && !DE_TODOS.has(acao) && !(acao in escritasAbertas) && !Object.hasOwn(escritasMembro, acao)) throw new ErroApi('Ação desconhecida.');
}
