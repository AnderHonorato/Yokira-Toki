import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { usuarios } from './esquema-base';
const pessoa = (nome: string) => text(nome).notNull().references(() => usuarios.id, { onDelete: 'cascade' });
/** Áreas que a pessoa da equipe alcança. Moderador sem linha aqui alcança todas; editor, nenhuma. */
export const equipeAreas = sqliteTable('equipe_areas', { usuarioId: pessoa('usuario_id').primaryKey(), areas: text('areas').notNull(), atualizadoEm: integer('atualizado_em').notNull() });
/** Como o anime, o editorial ou o episódio estava antes de cada edição. */
export const versoesConteudo = sqliteTable('versoes_conteudo', {
 id: text('id').primaryKey().notNull(), tipo: text('tipo').notNull(), alvoId: text('alvo_id').notNull(), dados: text('dados').notNull(), autorId: text('autor_id').references(() => usuarios.id, { onDelete: 'set null' }), criadoEm: integer('criado_em').notNull(),
}, t => [index('versoes_alvo').on(t.tipo, t.alvoId, t.criadoEm), index('versoes_criado').on(t.criadoEm)]);
/** Quem está com cada item aberto no editor agora. */
export const edicoesAbertas = sqliteTable('edicoes_abertas', { alvo: text('alvo').notNull(), usuarioId: pessoa('usuario_id'), em: integer('em').notNull() }, t => [primaryKey({ columns: [t.alvo, t.usuarioId] }), index('edicoes_em').on(t.em)]);
/** Código do painel enviado por e-mail: só o resumo, e só o mais novo de cada pessoa. */
export const equipeCodigos = sqliteTable('equipe_codigos', { usuarioId: pessoa('usuario_id').primaryKey(), resumo: text('resumo').notNull(), sessao: text('sessao').notNull(), expiraEm: integer('expira_em').notNull(), tentativas: integer('tentativas').notNull().default(0), enviadoEm: integer('enviado_em').notNull(), dia: text('dia').notNull(), envios: integer('envios').notNull().default(1) });
/** Navegadores que já confirmaram o código. */
export const equipeConfirmadas = sqliteTable('equipe_confirmadas', { sessao: text('sessao').primaryKey().notNull(), usuarioId: pessoa('usuario_id'), expiraEm: integer('expira_em').notNull() }, t => [index('equipe_confirmadas_usuario').on(t.usuarioId)]);
