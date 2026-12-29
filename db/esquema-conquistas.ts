import { sql } from 'drizzle-orm';
import { check, foreignKey, index, integer, primaryKey, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core';
import { episodios, usuarios } from './esquema-base';
export const conquistasUsuario = sqliteTable('conquistas_usuario', {
 usuarioId: text('usuario_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
 badgeId: text('badge_id').notNull(), obtidaEm: integer('obtida_em').notNull(),
}, t => [primaryKey({ columns: [t.usuarioId, t.badgeId] })]);
export const conquistasDestaques = sqliteTable('conquistas_destaques', {
 usuarioId: text('usuario_id').notNull(), badgeId: text('badge_id').notNull(), posicao: integer('posicao').notNull(),
}, t => [primaryKey({ columns: [t.usuarioId, t.badgeId] }), unique().on(t.usuarioId, t.posicao),
 foreignKey({ columns: [t.usuarioId, t.badgeId], foreignColumns: [conquistasUsuario.usuarioId, conquistasUsuario.badgeId] }).onDelete('cascade'),
 check('conquistas_destaques_posicao', sql`${t.posicao} BETWEEN 0 AND 4`),
]);
export const presencas = sqliteTable('presencas', {
 usuarioId: text('usuario_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
 dia: text('dia').notNull(), madrugada: integer('madrugada').notNull().default(0),
}, t => [primaryKey({ columns: [t.usuarioId, t.dia] }), index('presencas_dia').on(t.dia)]);
export const vitrinePerfil = sqliteTable('vitrine_perfil', {
 usuarioId: text('usuario_id').primaryKey().notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
 modo: text('modo').notNull().default('manual'), frase: text('frase').notNull().default(''),
});
/** Segundos que cada pessoa realmente assistiu; no máximo um minuto por minuto. */
export const tempoEpisodio = sqliteTable('tempo_episodio', {
 usuarioId: text('usuario_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
 episodioId: text('episodio_id').notNull().references(() => episodios.id, { onDelete: 'cascade' }), segundos: integer('segundos').notNull().default(0),
}, t => [primaryKey({ columns: [t.usuarioId, t.episodioId] })]);
export const compartilhamentos = sqliteTable('compartilhamentos', {
 usuarioId: text('usuario_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
 tituloId: text('titulo_id').notNull(), dia: text('dia').notNull(),
}, t => [primaryKey({ columns: [t.usuarioId, t.tituloId, t.dia] })]);
export const pontosCategoria = sqliteTable('pontos_categoria', {
 usuarioId: text('usuario_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
 categoria: text('categoria').notNull(), pontos: integer('pontos').notNull().default(0),
}, t => [primaryKey({ columns: [t.usuarioId, t.categoria] })]);
/** Avisos de 25, 50 e 75% do caminho. A chave é o emblema seguinte ou "nivel:N"; "_inicio" guarda a estreia, que é silenciosa. */
export const marcosUsuario = sqliteTable('marcos_usuario', {
 usuarioId: text('usuario_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
 chave: text('chave').notNull(), marco: integer('marco').notNull(), atual: integer('atual').notNull().default(0),
 criadoEm: integer('criado_em').notNull(), vistoEm: integer('visto_em'),
}, t => [primaryKey({ columns: [t.usuarioId, t.chave] }), index('marcos_usuario_novos').on(t.usuarioId, t.vistoEm)]);
