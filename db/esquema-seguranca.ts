import { sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { usuarios } from './esquema-base';
import { chatImagens } from './esquema-chat';
const pessoa = (nome: string) => text(nome).notNull().references(() => usuarios.id, { onDelete: 'cascade' });
/** Falhas do site agrupadas por código, para o painel. */
export const falhasSite = sqliteTable('falhas_site', {
 codigo: text('codigo').primaryKey().notNull(), detalhe: text('detalhe').notNull().default(''), quantidade: integer('quantidade').notNull().default(1), ultimaEm: integer('ultima_em').notNull(),
});
/** Ajustes do site em JSON, um registro por assunto. */
export const configuracoes = sqliteTable('configuracoes', {
 chave: text('chave').primaryKey().notNull(), valor: text('valor').notNull(), atualizadoEm: integer('atualizado_em').notNull(),
});
/** Mensagens enviadas por dia: a contagem fica mesmo depois que a mensagem expira. */
export const chatContagem = sqliteTable('chat_contagem', {
 usuarioId: pessoa('usuario_id'), dia: text('dia').notNull(), total: integer('total').notNull().default(0),
}, t => [primaryKey({ columns: [t.usuarioId, t.dia] })]);
export const chatSilenciados = sqliteTable('chat_silenciados', {
 usuarioId: text('usuario_id').primaryKey().notNull().references(() => usuarios.id, { onDelete: 'cascade' }), ate: integer('ate').notNull(),
});
/** Imagens guardadas no próprio banco quando o R2 não está ligado, em pedaços de texto base64. */
export const imagemPartes = sqliteTable('imagem_partes', {
 imagemId: text('imagem_id').notNull().references(() => chatImagens.id, { onDelete: 'cascade' }), parte: integer('parte').notNull(), dados: text('dados').notNull(),
}, t => [primaryKey({ columns: [t.imagemId, t.parte] })]);
export const tierLists = sqliteTable('tier_lists', {
 id: text('id').primaryKey().notNull(), usuarioId: pessoa('usuario_id'), nome: text('nome').notNull(), faixas: text('faixas').notNull(),
 publica: integer('publica').notNull().default(1), destaque: integer('destaque').notNull().default(0), criadoEm: integer('criado_em').notNull(), atualizadoEm: integer('atualizado_em').notNull(),
}, t => [index('tier_lists_usuario').on(t.usuarioId, t.atualizadoEm)]);
/** Só o resultado da estimativa. Foto e idade nunca chegam ao servidor. */
export const verificacoesIdade = sqliteTable('verificacoes_idade', {
 usuarioId: text('usuario_id').primaryKey().notNull().references(() => usuarios.id, { onDelete: 'cascade' }), adulto: integer('adulto').notNull(), tentativas: integer('tentativas').notNull().default(1), criadoEm: integer('criado_em').notNull(),
}, t => [check('verificacoes_idade_adulto', sql`${t.adulto} IN (0,1)`)]);
/** Gravações feitas no banco reserva durante uma queda e já repetidas aqui: cada uma entra uma vez só. */
export const diarioFeito = sqliteTable('diario_feito', { id: text('id').primaryKey().notNull(), em: integer('em').notNull() });
