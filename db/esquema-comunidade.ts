import { sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { episodios, usuarios } from './esquema-base';
const pessoa = (nome: string) => text(nome).notNull().references(() => usuarios.id, { onDelete: 'cascade' });
const episodio = () => text('episodio_id').notNull().references(() => episodios.id, { onDelete: 'cascade' });
/** Segundos assistidos em cada centésimo do episódio, somando todas as pessoas. */
export const calorEpisodio = sqliteTable('calor_episodio', {
 episodioId: episodio(), faixa: integer('faixa').notNull(), segundos: integer('segundos').notNull().default(0),
}, t => [primaryKey({ columns: [t.episodioId, t.faixa] }), check('calor_faixa', sql`${t.faixa} BETWEEN 0 AND 99`)]);
export const marcasEpisodio = sqliteTable('marcas_episodio', {
 episodioId: text('episodio_id').primaryKey().notNull().references(() => episodios.id, { onDelete: 'cascade' }),
 aberturaInicio: integer('abertura_inicio'), aberturaFim: integer('abertura_fim'), creditos: integer('creditos'), /** Vazio vale a lista automática. */ filler: integer('filler'),
});
export const episodioVistos = sqliteTable('episodio_vistos', {
 usuarioId: pessoa('usuario_id'), episodioId: episodio(), criadoEm: integer('criado_em').notNull(),
}, t => [primaryKey({ columns: [t.usuarioId, t.episodioId] }), index('episodio_vistos_data').on(t.usuarioId, t.criadoEm)]);
export const comentariosEpisodio = sqliteTable('comentarios_episodio', {
 id: text('id').primaryKey().notNull(), episodioId: episodio(), autorId: pessoa('autor_id'), corpo: text('corpo').notNull(),
 spoiler: integer('spoiler').notNull().default(0), segundo: integer('segundo'), respostaId: text('resposta_id'), criadoEm: integer('criado_em').notNull(),
}, t => [index('comentarios_episodio_ordem').on(t.episodioId, t.criadoEm), index('comentarios_episodio_autor').on(t.autorId, t.criadoEm), index('comentarios_episodio_criado').on(t.criadoEm)]);
export const favoritos = sqliteTable('favoritos', {
 usuarioId: pessoa('usuario_id'), tituloId: text('titulo_id').notNull(), criadoEm: integer('criado_em').notNull(),
}, t => [primaryKey({ columns: [t.usuarioId, t.tituloId] }), index('favoritos_titulo').on(t.tituloId, t.usuarioId)]);
export const playlists = sqliteTable('playlists', {
 id: text('id').primaryKey().notNull(), donoId: pessoa('dono_id'), nome: text('nome').notNull(), grupo: integer('grupo').notNull().default(0),
 criadoEm: integer('criado_em').notNull(), atualizadoEm: integer('atualizado_em').notNull(),
}, t => [index('playlists_dono').on(t.donoId, t.atualizadoEm)]);
export const playlistMembros = sqliteTable('playlist_membros', {
 playlistId: text('playlist_id').notNull().references(() => playlists.id, { onDelete: 'cascade' }), usuarioId: pessoa('usuario_id'), criadoEm: integer('criado_em').notNull(),
}, t => [primaryKey({ columns: [t.playlistId, t.usuarioId] }), index('playlist_membros_usuario').on(t.usuarioId)]);
export const playlistItens = sqliteTable('playlist_itens', {
 playlistId: text('playlist_id').notNull().references(() => playlists.id, { onDelete: 'cascade' }), tituloId: text('titulo_id').notNull(),
 autorId: pessoa('autor_id'), criadoEm: integer('criado_em').notNull(),
}, t => [primaryKey({ columns: [t.playlistId, t.tituloId] })]);
export const recados = sqliteTable('recados', {
 id: text('id').primaryKey().notNull(), alvoId: pessoa('alvo_id'), autorId: pessoa('autor_id'), corpo: text('corpo').notNull(), criadoEm: integer('criado_em').notNull(),
}, t => [index('recados_alvo').on(t.alvoId, t.criadoEm), index('recados_autor').on(t.autorId, t.criadoEm), index('recados_criado').on(t.criadoEm)]);
export const reacoesPerfil = sqliteTable('reacoes_perfil', {
 alvoId: pessoa('alvo_id'), autorId: pessoa('autor_id'), tipo: text('tipo').notNull(), criadoEm: integer('criado_em').notNull(),
}, t => [primaryKey({ columns: [t.alvoId, t.autorId] }), check('reacao_tipo', sql`${t.tipo} IN ('estilo','fera','gosto','lenda')`)]);
export const avisos = sqliteTable('avisos', {
 id: text('id').primaryKey().notNull(), usuarioId: pessoa('usuario_id'), evento: text('evento').notNull(), titulo: text('titulo').notNull(),
 descricao: text('descricao').notNull(), destino: text('destino').notNull(), autorId: text('autor_id').references(() => usuarios.id, { onDelete: 'cascade' }),
 criadoEm: integer('criado_em').notNull(), lidaEm: integer('lida_em'), apagada: integer('apagada').notNull().default(0),
}, t => [index('avisos_usuario').on(t.usuarioId, t.criadoEm), index('avisos_autor').on(t.autorId, t.criadoEm), uniqueIndex('avisos_evento').on(t.usuarioId, t.evento)]);
export const missoesConcluidas = sqliteTable('missoes_concluidas', {
 usuarioId: pessoa('usuario_id'), semana: text('semana').notNull(), missao: text('missao').notNull(), criadoEm: integer('criado_em').notNull(),
}, t => [primaryKey({ columns: [t.usuarioId, t.semana, t.missao] })]);
export const clubeMembros = sqliteTable('clube_membros', {
 tituloId: text('titulo_id').notNull(), usuarioId: pessoa('usuario_id'), criadoEm: integer('criado_em').notNull(),
}, t => [primaryKey({ columns: [t.tituloId, t.usuarioId] }), index('clube_membros_usuario').on(t.usuarioId)]);
export const clubeMensagens = sqliteTable('clube_mensagens', {
 id: text('id').primaryKey().notNull(), tituloId: text('titulo_id').notNull(), autorId: pessoa('autor_id'), corpo: text('corpo').notNull(), criadoEm: integer('criado_em').notNull(), spoiler: integer('spoiler').notNull().default(0),
}, t => [index('clube_mensagens_ordem').on(t.tituloId, t.criadoEm), index('clube_mensagens_autor').on(t.autorId, t.criadoEm), index('clube_mensagens_criado').on(t.criadoEm)]);
export const bolaoPalpites = sqliteTable('bolao_palpites', {
 temporada: text('temporada').notNull(), usuarioId: pessoa('usuario_id'), tituloId: text('titulo_id').notNull(), criadoEm: integer('criado_em').notNull(),
}, t => [primaryKey({ columns: [t.temporada, t.usuarioId] })]);
export const bolaoResultados = sqliteTable('bolao_resultados', {
 temporada: text('temporada').notNull(), posicao: integer('posicao').notNull(), tituloId: text('titulo_id').notNull(), total: integer('total').notNull(),
}, t => [primaryKey({ columns: [t.temporada, t.posicao] })]);
export const bolaoPremios = sqliteTable('bolao_premios', {
 temporada: text('temporada').notNull(), usuarioId: pessoa('usuario_id'), xp: integer('xp').notNull(), criadoEm: integer('criado_em').notNull(),
}, t => [primaryKey({ columns: [t.temporada, t.usuarioId] })]);
