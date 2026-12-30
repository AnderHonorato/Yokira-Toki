import { ErroApi } from './validacao';
import type { Escrita, Leitura } from './comunidade-base';
import { apagarComentario, comentar, lerComentarios, lerExtras, marcarVisto, salvarFiller, salvarMarcas, somarCalor } from './episodio-social';
import { favoritar, lerColecoes, lerPlaylist, mudarPlaylist } from './playlists';
import { apagarRecado, deixarRecado, lerFeed, lerMural, reagir } from './mural';
import { lerBolao, lerClube, lerClubes, lerMissoes, lerRetrospectiva, mudarClube, palpitar, resgatarMissao, trocarMissao } from './eventos';

import { lerDesafio, resgatarEtapa } from './desafio-temporada';
import { importarLista } from './importar-lista';
import { lerContinuar, tirarContinuar } from './continuar';
import * as atividade from './atividade-publica';
import * as sugeridas from './pessoas-sugeridas';
import * as minhaConta from './minha-conta';
import * as jornada from './jornada';
import * as reacoes from './reacoes';
import * as privadas from './privadas';
import * as textos from './textos';
import * as aparelho from './aparelho';
import * as pulso from './pulso';
import { apagarNotificacoes } from './notificacoes';
import { lerNotas } from './notas-comunidade';
import { compartilharAnime, verMarcos } from './categorias';
import { lerTierList, lerTierLists, mudarTierList } from './tier-lists';
import { configurarIdade, guardarIdade, lerIdade } from './idade';
import { apagarMinha, comandarChat, lerPainelChat } from './chat-regras';

export const leituras: Record<string, Leitura> = { ...atividade.leituras, ...sugeridas.leituras, ...minhaConta.leituras, ...jornada.leituras, ...privadas.leituras, ...textos.leituras, ...aparelho.leituras, ...pulso.leituras, continuar: lerContinuar, notas: lerNotas, 'episodio-extras': lerExtras, 'comentarios-episodio': lerComentarios, colecoes: lerColecoes, playlist: lerPlaylist,
 mural: lerMural, feed: lerFeed, missoes: lerMissoes, desafio: lerDesafio, clubes: lerClubes, clube: lerClube, bolao: lerBolao, retrospectiva: lerRetrospectiva, tierlists: lerTierLists, tierlist: lerTierList, idade: lerIdade,
 'chat-painel': async (db, usuario) => { if (!usuario) throw new ErroApi('Entre com sua conta para continuar.', 401); return lerPainelChat(db, usuario); } };
export const escritas: Record<string, Escrita> = { ...atividade.escritas, ...minhaConta.escritas, ...jornada.escritas, ...reacoes.escritas, ...privadas.escritas, ...textos.escritas, ...aparelho.escritas, 'notificacoes-apagar': apagarNotificacoes, 'missao-trocar': trocarMissao, 'continuar-tirar': tirarContinuar, calor: somarCalor, tierlist: mudarTierList, 'idade-guardar': guardarIdade, 'idade-configurar': configurarIdade, 'chat-comando': comandarChat, 'chat-apagar-minha': apagarMinha, 'compartilhar-anime': compartilharAnime, 'marcos-ver': verMarcos, 'episodio-visto': marcarVisto, 'episodio-marcas': salvarMarcas, 'episodio-filler': salvarFiller, 'comentar-episodio': comentar, 'apagar-comentario': apagarComentario,
 favoritar, playlist: mudarPlaylist, reagir, recado: deixarRecado, 'apagar-recado': apagarRecado, 'missao-resgatar': resgatarMissao, 'desafio-resgatar': resgatarEtapa, 'lista-importar': importarLista, clube: mudarClube, 'bolao-palpite': palpitar };
