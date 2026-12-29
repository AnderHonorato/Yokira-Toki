import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { episodios, usuarios } from './esquema-base';

/** A primeira vez de cada coisa não se apaga ao desmarcar: refazer não vale de novo para missões e emblemas. */
export const primeiraVez = sqliteTable('primeira_vez', {
 usuarioId: text('usuario_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }), tipo: text('tipo', { enum: ['favorito', 'visto', 'nota'] }).notNull(), alvoId: text('alvo_id').notNull(), criadoEm: integer('criado_em').notNull(),
}, t => [primaryKey({ columns: [t.usuarioId, t.tipo, t.alvoId] }), index('primeira_vez_data').on(t.usuarioId, t.tipo, t.criadoEm)]);
/** Link de uso único para criar outra senha. Só o resumo do código fica guardado. */
export const linksSenha = sqliteTable('links_senha', {
 resumo: text('resumo').primaryKey(), contaId: text('conta_id').notNull(), autorId: text('autor_id'), expiraEm: integer('expira_em').notNull(),
}, t => [index('links_senha_conta').on(t.contaId)]);
/** Um aviso por pessoa e episódio. `resolvidoEm` vazio está na fila da equipe. */
export const problemasVideo = sqliteTable('problemas_video', {
 episodioId: text('episodio_id').notNull(), usuarioId: text('usuario_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }), tipo: text('tipo').notNull(), servidor: integer('servidor').notNull().default(0),
 criadoEm: integer('criado_em').notNull(), resolvidoEm: integer('resolvido_em'),
}, t => [primaryKey({ columns: [t.episodioId, t.usuarioId] }), index('problemas_video_fila').on(t.resolvidoEm, t.criadoEm)]);
/** Legenda em WebVTT, escolhida pela equipe para o episódio. */
export const legendasEpisodio = sqliteTable('legendas_episodio', {
 id: text('id').primaryKey().notNull(), episodioId: text('episodio_id').notNull().references(() => episodios.id, { onDelete: 'cascade' }), nome: text('nome').notNull(), corpo: text('corpo').notNull(), criadoEm: integer('criado_em').notNull(),
}, t => [index('legendas_episodio_lista').on(t.episodioId, t.criadoEm)]);
