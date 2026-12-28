import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { usuarios } from './esquema-base';

const pessoa = (nome: string) => text(nome).notNull().references(() => usuarios.id, { onDelete: 'cascade' });
/** Advertência que a pessoa vê e precisa confirmar que leu. */
export const advertencias = sqliteTable('advertencias', {
 id: text('id').primaryKey().notNull(), usuarioId: pessoa('usuario_id'), autorId: text('autor_id').notNull(), motivo: text('motivo').notNull(), criadoEm: integer('criado_em').notNull(), lidaEm: integer('lida_em'),
}, t => [index('advertencias_usuario').on(t.usuarioId, t.criadoEm)]);
/** Prazo e motivo da suspensão, que a pessoa vê. `ate` zero: sem data para acabar. */
export const suspensoes = sqliteTable('suspensoes', {
 usuarioId: pessoa('usuario_id').primaryKey(), ate: integer('ate').notNull(), motivo: text('motivo').notNull(), autorId: text('autor_id').notNull(), criadoEm: integer('criado_em').notNull(),
});
/** Anotação interna: só a equipe lê. */
export const notasEquipe = sqliteTable('notas_equipe', {
 id: text('id').primaryKey().notNull(), usuarioId: pessoa('usuario_id'), autorId: text('autor_id').notNull(), corpo: text('corpo').notNull(), criadoEm: integer('criado_em').notNull(),
}, t => [index('notas_equipe_usuario').on(t.usuarioId, t.criadoEm)]);
/** Aviso da equipe para todos: faixa no topo, janela ou sino. */
export const comunicados = sqliteTable('comunicados', {
 id: text('id').primaryKey().notNull(), titulo: text('titulo').notNull(), corpo: text('corpo').notNull().default(''), formato: text('formato').notNull(), tom: text('tom').notNull().default('info'),
 publico: text('publico').notNull().default('todos'), destino: text('destino').notNull().default(''), rotulo: text('rotulo').notNull().default(''), imagem: text('imagem').notNull().default(''),
 inicioEm: integer('inicio_em').notNull(), fimEm: integer('fim_em'), ativo: integer('ativo').notNull().default(1), autorId: text('autor_id').notNull(), criadoEm: integer('criado_em').notNull(), atualizadoEm: integer('atualizado_em').notNull(),
}, t => [index('comunicados_vigentes').on(t.ativo, t.inicioEm)]);
export const comunicadosVistos = sqliteTable('comunicados_vistos', {
 comunicadoId: text('comunicado_id').notNull().references(() => comunicados.id, { onDelete: 'cascade' }), usuarioId: pessoa('usuario_id'), vistoEm: integer('visto_em').notNull(), fechadoEm: integer('fechado_em'),
}, t => [primaryKey({ columns: [t.comunicadoId, t.usuarioId] })]);
