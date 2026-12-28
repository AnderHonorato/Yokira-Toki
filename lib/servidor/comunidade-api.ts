import type { Escrita, Leitura } from './comunidade-base';
import { apagarComentario, comentar, lerComentarios, lerExtras, marcarVisto, salvarMarcas, somarCalor } from './episodio-social';
import { favoritar, lerColecoes, lerPlaylist, mudarPlaylist } from './playlists';
import { apagarRecado, deixarRecado, lerFeed, lerMural, reagir } from './mural';
import { lerBolao, lerClube, lerClubes, lerMissoes, lerRetrospectiva, mudarClube, palpitar, resgatarMissao } from './eventos';

import { compartilharAnime, verMarcos } from './categorias';

export const leituras: Record<string, Leitura> = { 'episodio-extras': lerExtras, 'comentarios-episodio': lerComentarios, colecoes: lerColecoes, playlist: lerPlaylist,
 mural: lerMural, feed: lerFeed, missoes: lerMissoes, clubes: lerClubes, clube: lerClube, bolao: lerBolao, retrospectiva: lerRetrospectiva };
export const escritas: Record<string, Escrita> = { calor: somarCalor, 'compartilhar-anime': compartilharAnime, 'marcos-ver': verMarcos, 'episodio-visto': marcarVisto, 'episodio-marcas': salvarMarcas, 'comentar-episodio': comentar, 'apagar-comentario': apagarComentario,
 favoritar, playlist: mudarPlaylist, reagir, recado: deixarRecado, 'apagar-recado': apagarRecado, 'missao-resgatar': resgatarMissao, clube: mudarClube, 'bolao-palpite': palpitar };
