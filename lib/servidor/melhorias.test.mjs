import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import { sqlite, db, usuario, limpar } from './chat-global-fixture.mjs';

const { leiturasEquipe, escritasEquipe, leiturasAbertas, escritasAbertas, exigirEquipe } = await import('./acesso-equipe.ts');
const { escritas } = await import('./comunidade-api.ts');
const { mutar, publicacoes } = await import('./yokira.ts');
const { planoDe } = await import('./apoiadores.ts');
const { limparErro, detalharErro } = await import('./falhas-site.ts');
const { montarSql } = await import('../../scripts/restaurar-copia.mjs');
const admin = usuario(0), moderador = usuario(1), ana = usuario(2), bia = usuario(3);
const n = (sql, ...v) => sqlite.prepare(sql).get(...v)?.n, xp = u => n('select xp n from usuarios where id=?', u.id), DIA = 86400000;
beforeEach(() => { limpar(); sqlite.exec('delete from respostas;delete from publicacoes;delete from favoritos;delete from primeira_vez;delete from apoiadores;delete from bloqueios_sociais;delete from limites;delete from configuracoes;update usuarios set xp=0'); });
const postar = (u, corpo) => mutar(db, u, { acao: 'publicar', tipo: 'forum', titulo: 'Um tema bom', corpo });

test('cópia: só administrador, sem senhas nem sessões, e o arquivo repõe o banco', async () => {
 for (const a of ['copia-tabelas', 'copia-parte', 'copia-registrar']) { assert.throws(() => exigirEquipe(ana, a), /Ação desconhecida/); assert.ok(!(a in leiturasAbertas) && !(a in escritasAbertas)); }
 await assert.rejects(leiturasEquipe['copia-tabelas'](db, moderador, new URLSearchParams()), e => e.status === 403);
 await postar(ana, "Texto com 'aspas' e\nlinha nova");
 const { tabelas } = await leiturasEquipe['copia-tabelas'](db, admin, new URLSearchParams()), dados = {};
 for (const t of ['auth_sessoes', 'auth_credenciais', 'auth_verificacoes', 'links_senha', 'limites']) { assert.ok(!tabelas.includes(t), t); await assert.rejects(leiturasEquipe['copia-parte'](db, admin, new URLSearchParams({ tabela: t })), e => e.status === 404); }
 for (const t of ['usuarios', 'apoiadores', 'publicacoes', 'primeira_vez']) assert.ok(tabelas.includes(t), t);
 for (const tabela of tabelas) { dados[tabela] = []; let apos = 0; while (apos !== null) { const r = await leiturasEquipe['copia-parte'](db, admin, new URLSearchParams({ tabela, apos: String(apos) })); dados[tabela].push(...r.linhas); apos = r.proximo; } assert.equal(dados[tabela].length, n(`select count(*) n from "${tabela}"`), tabela); }
 const novo = new DatabaseSync(':memory:'), pasta = new URL('../../drizzle/', import.meta.url);
 for (const f of readdirSync(pasta).filter(f => f.endsWith('.sql')).sort()) novo.exec(readFileSync(new URL(f, pasta), 'utf8'));
 const sqlTexto = montarSql(JSON.parse(JSON.stringify({ formato: 'yokira-copia', versao: 1, dados })));
 for (let i = 0; i < 2; i++) novo.exec(`BEGIN;${sqlTexto}COMMIT;`);
 assert.equal(novo.prepare('select corpo from publicacoes').get().corpo, "Texto com 'aspas' e\nlinha nova"); assert.equal(novo.prepare('select count(*) n from usuarios').get().n, dados.usuarios.length);
 assert.throws(() => montarSql({ dados: {} })); assert.throws(() => montarSql({ formato: 'yokira-copia', versao: 1, dados: { 'x";drop': [{ a: 1 }] } }));
});
test('recusar pagamento tira da fila sem derrubar o plano que vale', async () => {
 const recusar = quem => escritasEquipe['pessoa-apoio-recusar'](db, quem, { usuarioId: ana.id });
 sqlite.prepare("insert into apoiadores(usuario_id,desde,ate,avisou_em,plano,avisou_plano) values(?,1,?,5,'yokira','yokira')").run(ana.id, Date.now() + 9 * DIA);
 await assert.rejects(recusar(moderador), e => e.status === 409); await recusar(admin);
 assert.equal(await planoDe(db, ana.id), 'yokira'); assert.equal(n('select count(*) n from apoiadores where avisou_em is not null'), 0); await assert.rejects(recusar(admin), e => e.status === 409);
 sqlite.exec('update apoiadores set ate=null,avisou_em=5'); await recusar(admin); assert.equal(n('select count(*) n from apoiadores'), 0);
});
test('fórum: só os primeiros textos rendem, repetido não rende, e ocultar devolve o XP', async () => {
 for (let i = 0; i < 5; i++) await postar(ana, 'Assunto número ' + i); assert.equal(xp(ana), 30);
 await postar(bia, 'Igualzinho'); await postar(bia, '  IGUALZINHO '); assert.equal(xp(bia), 10);
 const id = sqlite.prepare('select id from publicacoes where autor_id=?').get(bia.id).id;
 await mutar(db, bia, { acao: 'responder', publicacaoId: id, corpo: 'eu mesma' }); assert.equal(xp(bia), 10);
 await mutar(db, ana, { acao: 'responder', publicacaoId: id, corpo: 'boa!' }); assert.equal(xp(ana), 32);
 const mudar = oculto => mutar(db, admin, { acao: 'moderar-conteudo', alvoTipo: 'publicacao', alvoId: sqlite.prepare('select id from publicacoes where autor_id=? and xp>0').get(bia.id).id, oculto, motivo: 'Teste da equipe.' });
 await mudar(true); assert.equal(xp(bia), 0); await mudar(false); assert.equal(xp(bia), 10);
});
test('favoritar de novo não conta outra vez', async () => {
 for (const favorito of [true, false, true]) await escritas.favoritar(db, ana, { tituloId: '1', favorito });
 assert.equal(n("select count(*) n from primeira_vez where tipo='favorito'"), 1); await escritas.favoritar(db, ana, { tituloId: '1', favorito: false }); assert.equal(n('select count(*) n from primeira_vez'), 1);
});
test('fórum respeita bloqueio nos dois sentidos', async () => {
 await postar(ana, 'Texto da Ana'); await postar(bia, 'Texto da Bia'); sqlite.prepare('insert into bloqueios_sociais(autor_id,alvo_id,criado_em) values(?,?,1)').run(ana.id, bia.id);
 assert.equal((await publicacoes(db, ana.id)).length, 1); assert.equal((await publicacoes(db, bia.id)).length, 1); assert.equal((await publicacoes(db, '')).length, 2);
});
test('simulador guarda e devolve o XP de verdade', async () => {
 sqlite.prepare('update usuarios set xp=430 where id=?').run(admin.id);
 for (const v of [9900, 100]) await mutar(db, admin, { acao: 'simular-evolucao', xp: v }); assert.equal(xp(admin), 100);
 assert.equal((await mutar(db, admin, { acao: 'simular-evolucao', restaurar: true })).xp, 430); assert.equal(xp(admin), 430);
 await assert.rejects(mutar(db, admin, { acao: 'simular-evolucao', restaurar: true }), e => e.status === 409);
});
test('erro registrado mostra a causa sem expor ninguém', () => {
 const e = new Error('Failed query: select 1\nparams: ana@teste.com', { cause: new Error('no such table: x (ana@teste.com)') });
 assert.equal(detalharErro(e), 'Error: no such table: x ([e-mail])'); assert.ok(!limparErro(e.message).includes('ana'));
});
