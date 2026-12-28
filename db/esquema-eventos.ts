import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { usuarios } from './esquema-base';

const pessoa = (nome: string) => text(nome).notNull().references(() => usuarios.id, { onDelete: 'cascade' });
/** Anime pedido pela comunidade; `chave` junta nomes iguais num pedido só. */
export const pedidosAnime = sqliteTable('pedidos_anime', {
 id: text('id').primaryKey().notNull(), nome: text('nome').notNull(), chave: text('chave').notNull(), estado: text('estado').notNull().default('aberto'), resposta: text('resposta').notNull().default(''),
 tituloId: text('titulo_id'), autorId: text('autor_id'), criadoEm: integer('criado_em').notNull(), atualizadoEm: integer('atualizado_em').notNull(),
}, t => [uniqueIndex('pedidos_anime_chave').on(t.chave), index('pedidos_anime_estado').on(t.estado, t.criadoEm)]);
export const pedidosVotos = sqliteTable('pedidos_votos', {
 pedidoId: text('pedido_id').notNull().references(() => pedidosAnime.id, { onDelete: 'cascade' }), usuarioId: pessoa('usuario_id'), criadoEm: integer('criado_em').notNull(),
}, t => [primaryKey({ columns: [t.pedidoId, t.usuarioId] }), index('pedidos_votos_usuario').on(t.usuarioId)]);
/** Um voto por pessoa e semana; `semana` é a segunda-feira (AAAA-MM-DD). */
export const semanaVotos = sqliteTable('semana_votos', {
 semana: text('semana').notNull(), usuarioId: pessoa('usuario_id'), tituloId: text('titulo_id').notNull(), criadoEm: integer('criado_em').notNull(),
}, t => [primaryKey({ columns: [t.semana, t.usuarioId] }), index('semana_votos_titulo').on(t.semana, t.tituloId)]);
/** Mata-mata do mês (AAAA-MM). `participantes` é a lista ordenada de títulos, em JSON. */
export const mataMatas = sqliteTable('mata_matas', {
 mes: text('mes').primaryKey().notNull(), nome: text('nome').notNull(), participantes: text('participantes').notNull(), criadoEm: integer('criado_em').notNull(), campeaoId: text('campeao_id'),
});
export const mataVotos = sqliteTable('mata_votos', {
 mes: text('mes').notNull().references(() => mataMatas.mes, { onDelete: 'cascade' }), rodada: integer('rodada').notNull(), confronto: integer('confronto').notNull(), usuarioId: pessoa('usuario_id'), tituloId: text('titulo_id').notNull(), criadoEm: integer('criado_em').notNull(),
}, t => [primaryKey({ columns: [t.mes, t.rodada, t.confronto, t.usuarioId] }), index('mata_votos_contagem').on(t.mes, t.rodada, t.confronto, t.tituloId)]);
