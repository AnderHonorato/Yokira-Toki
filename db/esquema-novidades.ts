import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { usuarios } from './esquema-base';

export const novidadesVistas = sqliteTable('novidades_vistas', {
  usuarioId: text('usuario_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  versao: text('versao').notNull(),
  vistoEm: integer('visto_em').notNull(),
}, t => [primaryKey({ columns: [t.usuarioId, t.versao] })]);
