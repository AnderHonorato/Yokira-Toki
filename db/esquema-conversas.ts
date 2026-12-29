import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { usuarios } from './esquema-base';
const pessoa = (nome: string) => text(nome).notNull().references(() => usuarios.id, { onDelete: 'cascade' });
/** Uma reação por pessoa em cada mensagem do chat, clube, episódio ou conversa privada. */
export const reacoes = sqliteTable('reacoes', {
 lugar: text('lugar').notNull(), alvoId: text('alvo_id').notNull(), usuarioId: pessoa('usuario_id'), tipo: text('tipo').notNull(), criadoEm: integer('criado_em').notNull(),
}, t => [primaryKey({ columns: [t.lugar, t.alvoId, t.usuarioId] }), index('reacoes_recentes').on(t.lugar, t.criadoEm)]);
export const mensagensPrivadas = sqliteTable('mensagens_privadas', {
 id: text('id').primaryKey().notNull(), autorId: pessoa('autor_id'), paraId: pessoa('para_id'), corpo: text('corpo').notNull(), criadoEm: integer('criado_em').notNull(), lidaEm: integer('lida_em'),
}, t => [index('privadas_conversa').on(t.autorId, t.paraId, t.criadoEm), index('privadas_recebidas').on(t.paraId, t.lidaEm, t.criadoEm)]);
/** Última vez que a pessoa esteve com o site aberto. */
export const presencaViva = sqliteTable('presenca_viva', { usuarioId: pessoa('usuario_id').primaryKey(), em: integer('em').notNull() });
/** Aparelhos que aceitaram ser avisados com o site fechado. O endereço é do serviço de avisos do navegador. */
export const aparelhosAviso = sqliteTable('aparelhos_aviso', {
 endereco: text('endereco').primaryKey().notNull(), usuarioId: pessoa('usuario_id'), criadoEm: integer('criado_em').notNull(),
}, t => [index('aparelhos_aviso_pessoa').on(t.usuarioId)]);
