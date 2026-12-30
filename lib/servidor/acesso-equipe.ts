import type { Usuario } from './permissoes';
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
import * as equipe from './equipe';
import * as versoes from './versoes';
import * as caixa from './caixa';
import * as painel from './painel-equipe';
import * as saude from './saude';
import * as canais from './canais-oficiais';
import { alcanca, daEquipe, editaVideos, type AreaEquipe } from '../areas-equipe';

const modulos = [site, comunicados, conversas, pessoas, eventos, limpeza, horarios, apoiadores, copia, problemas, senha, legendas, equipe, versoes, caixa, painel, saude, canais];
const juntar = <T>(listas: Record<string, T>[]) => Object.assign(Object.create(null), ...listas) as Record<string, T>;
export const leiturasEquipe = juntar<Leitura>(modulos.map(m => m.leiturasEquipe));
export const escritasEquipe = juntar<Escrita>(modulos.map(m => m.escritasEquipe));
export const leiturasAbertas = juntar<Leitura>(modulos.map(m => m.leituras));
export const escritasAbertas = juntar<Escrita>(modulos.map(m => m.escritas));
const RESERVADAS = new Set(['equipe-acesso', 'equipe-codigo', 'equipe-confirmar', 'equipe-duas-etapas', 'episodio-filler', 'chat-global-moderacao', 'banners-admin', 'salas-moderacao', 'temporadas-admin', 'acervo-admin', 'resumo-admin', 'moderacao', 'chat-painel',
 'chat-global-moderar', 'chat-comando', 'salvar-banner', 'arquivar-banner', 'configurar-banners', 'moderar-mensagem-sala', 'salvar-aparencia', 'salvar-acervo', 'salvar-temporada', 'salvar-episodio',
 'idade-configurar', 'episodio-marcas', 'simular-evolucao', 'suspender-usuario', 'alterar-papel', 'moderar-conteudo', 'resolver-denuncia', 'moderar-catalogo', 'editar-usuario', 'editar-conteudo']);
export const acaoDaEquipe = (acao: string) => RESERVADAS.has(acao) || acao in leiturasEquipe || acao in escritasEquipe;
/** Para quem não é da equipe, a administração não existe: a resposta é a de uma ação desconhecida. */
/** Ações de vídeo: administrador e editor de vídeos. */
export const SO_VIDEOS = new Set(['acervo-admin', 'temporadas-admin', 'salvar-acervo', 'salvar-temporada', 'salvar-episodio', 'episodio-marcas', 'episodio-filler', 'legendas-admin', 'legenda-salvar', 'legenda-excluir', 'versoes', 'versao-restaurar', 'edicao-aqui', 'episodios-agendar', 'canais-oficiais']);
/** Área de cada ação. O que não aparece aqui segue só a regra de papel da própria ação. */
const AREA_DA_ACAO: [RegExp, AreaEquipe[]][] = [
 [/^(pessoas?|pessoa-.+|equipe-pessoa|suspender-usuario|editar-usuario|recado-.*-equipe)$/, ['pessoas']],
 [/^(conversas?|conversas-.+|chat-global-moder.+|chat-comando|chat-painel|salas-moderacao|moderar-mensagem-sala)$/, ['conversas', 'denuncias']],
 [/^(denuncias-equipe|resolver-denuncia|moderar-conteudo|editar-conteudo)$/, ['denuncias']], [/^moderacao$/, ['denuncias', 'videos']],
 [/^comunicado.*$/, ['avisos']], [/^(videos-problemas|video-problema-resolver|publicar-hoje|moderar-catalogo)$/, ['videos']],
 [/^(pedidos?-.+|semana-.+|mata-.+|horario-.+)$/, ['eventos']], [/^historico$/, ['historico']],
];
export function exigirEquipe(usuario: Usuario | null, acao: string, areas: AreaEquipe[] | null = null) {
 if (!acaoDaEquipe(acao)) return;
 const quem = usuario && { ...usuario, areas }, negar = () => { throw new ErroApi('Ação desconhecida.'); };
 if (!usuario || !daEquipe(quem)) return negar();
 if (usuario.papel === 'administrador') return;
 if (usuario.papel === 'editor') { if (!editaVideos(quem) || !(SO_VIDEOS.has(acao) || ['videos-problemas', 'publicar-hoje', 'equipe-acesso', 'equipe-codigo', 'equipe-confirmar'].includes(acao))) negar(); return; }
 const pedidas = AREA_DA_ACAO.find(([r]) => r.test(acao))?.[1];
 if (SO_VIDEOS.has(acao) || (pedidas && !pedidas.some(a => alcanca(quem, a)))) negar();
}
/** Escritas de qualquer conta. O que não está aqui nem na equipe recebe sempre a mesma recusa, antes de qualquer outra regra. */
const DE_TODOS = new Set(['excluir-conta', 'chat-digitando', 'chat-global-enviar', 'atividade-video', 'equipar-conquistas', 'salvar-perfil-social', 'amizade', 'notificacoes-ver', 'progresso-episodio',
 'sala-criar', 'sala-entrar', 'sala-entrar-chat', 'sala-mensagem', 'sala-sair', 'sala-encerrar', 'sala-expulsar', 'sala-sincronizar', 'sala-trancar', 'sala-episodio', 'sala-convidar', 'sala-ausente', 'sala-apagar-mensagem', 'acompanhamento', 'denunciar', 'jogo', 'lista', 'perfil', 'progresso', 'publicar', 'responder', 'votar']);
export function exigirEscrita(usuario: Usuario, acao: string, areas: AreaEquipe[] | null = null) {
 exigirEquipe(usuario, acao, areas);
 if (!acaoDaEquipe(acao) && !DE_TODOS.has(acao) && !(acao in escritasAbertas) && !Object.hasOwn(escritasMembro, acao)) throw new ErroApi('Ação desconhecida.');
}
