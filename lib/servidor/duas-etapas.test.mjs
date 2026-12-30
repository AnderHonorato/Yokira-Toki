import assert from 'node:assert/strict';
import test from 'node:test';
import { sqlite, db, usuario } from './chat-global-fixture.mjs';
const env = globalThis.__chatGlobalEnv;
const { atenderDuasEtapas, exigirDuasEtapas } = await import('./duas-etapas.ts');
const { faltaAntes, GUIAS } = await import('../guias.ts');
const { catalogo } = await import('../catalogo.ts');
const { ehFiller, FILLERS, marcarFillers, proximoEpisodio } = await import('../fillers.ts');
const { salvarFiller, salvarMarcas } = await import('./episodio-social.ts');
const { obterEpisodiosPublicos } = await import('./temporadas.ts');
const { leiturasEquipe, exigirEquipe } = await import('./acesso-equipe.ts');

const admin = { ...usuario(0), id: 'conta:dono' }, req = aparelho => new Request('https://x.test/', { headers: { 'oai-authenticated-user-id': aparelho } });
sqlite.exec("insert into usuarios(id,nome,papel,criado_em) values('conta:dono','Dono','administrador',1)");
const col = sqlite.prepare("select name,\"notnull\" n,dflt_value d,type t from pragma_table_info('auth_usuarios')").all(), preciso = col.filter(c => c.n && c.d === null || ['id', 'email', 'name', 'nome'].includes(c.name));
sqlite.prepare(`insert into auth_usuarios(${preciso.map(c => c.name)}) values(${preciso.map(() => '?')})`).run(...preciso.map(c => c.name === 'id' ? 'dono' : c.name === 'email' ? 'dono@email.test' : /int/i.test(c.t) ? 1 : 'x'));
let enviado = '', recusar = false; const real = globalThis.fetch;
globalThis.fetch = async (url, o) => { assert.match(String(url), /api\.resend\.com/); enviado = JSON.parse(o.body).text.match(/\b\d{6}\b/)[0]; return new Response('{}', { status: recusar ? 422 : 200 }); };
const liberar = () => sqlite.exec('update equipe_codigos set enviado_em=0');
const ir = (aparelho, acao, p = {}) => atenderDuasEtapas(req(aparelho), db, admin, acao, acao === 'equipe-acesso' ? null : p);
test('sem envio de e-mail, nada é exigido e ninguém fica trancado', async () => {
 sqlite.exec("insert into configuracoes(chave,valor,atualizado_em) values('duas-etapas','sim',1)");
 await exigirDuasEtapas(req('a'), db, admin); assert.equal((await ir('a', 'equipe-acesso')).ligada, false);
 await assert.rejects(ir('a', 'equipe-codigo'), e => e.status === 503); sqlite.exec("delete from configuracoes where chave='duas-etapas'");
});
test('ligar exige código confirmado, e a confirmação vale só para aquele aparelho', async () => {
 Object.assign(env, { RESEND_API_KEY: 'k', EMAIL_REMETENTE: 'a@b.test', BETTER_AUTH_SECRET: 'segredo-de-teste-com-mais-de-32-letras' });
 await assert.rejects(ir('a', 'equipe-duas-etapas', { ligar: true }), e => e.status === 428);
 await ir('a', 'equipe-codigo'); assert.ok(!JSON.stringify(sqlite.prepare('select * from equipe_codigos').all()).includes(enviado));
 await assert.rejects(ir('a', 'equipe-codigo'), e => e.status === 429);
 await assert.rejects(ir('b', 'equipe-confirmar', { codigo: enviado }), e => e.status === 400);
 await ir('a', 'equipe-confirmar', { codigo: enviado }); await assert.rejects(ir('a', 'equipe-confirmar', { codigo: enviado }), e => e.status === 400);
 await ir('a', 'equipe-duas-etapas', { ligar: true });
 await exigirDuasEtapas(req('a'), db, admin); await assert.rejects(exigirDuasEtapas(req('b'), db, admin), e => e.status === 428);
 sqlite.exec('update equipe_confirmadas set expira_em=1'); await assert.rejects(exigirDuasEtapas(req('a'), db, admin), e => e.status === 428);
});
test('cinco erros queimam o código, e ele vence', async () => {
 liberar(); await ir('b', 'equipe-codigo'); const certo = enviado, errado = certo === '000000' ? '111111' : '000000';
 for (let i = 0; i < 5; i++) await assert.rejects(ir('b', 'equipe-confirmar', { codigo: errado }));
 await assert.rejects(ir('b', 'equipe-confirmar', { codigo: certo }), e => e.status === 400);
 liberar(); await ir('b', 'equipe-codigo'); sqlite.exec('update equipe_codigos set expira_em=1'); await assert.rejects(ir('b', 'equipe-confirmar', { codigo: enviado }));
 sqlite.exec('update equipe_codigos set envios=10,enviado_em=0'); await assert.rejects(ir('b', 'equipe-codigo'), e => e.status === 429);
});
test('quem não é da equipe recebe a resposta de ação que não existe', async () => {
 await assert.rejects(atenderDuasEtapas(req('c'), db, usuario(5), 'equipe-acesso', null), /Ação desconhecida/);
 assert.throws(() => exigirEquipe(usuario(5), 'equipe-codigo'), /Ação desconhecida/); assert.throws(() => exigirEquipe(usuario(5), 'uso-areas'), /Ação desconhecida/);
 globalThis.fetch = real;
});
test('guias em ordem, com uma temporada por número', () => {
 const slugs = new Set(catalogo.map(t => t.slug));
 for (const [slug, g] of Object.entries(GUIAS)) { assert.ok(slugs.has(slug), slug); const anos = g.map(p => p.ano); assert.deepEqual(anos, [...anos].sort((a, b) => a - b), slug); const n = g.flatMap(p => p.t || []); assert.deepEqual(n, n.map((_, i) => i + 1), slug); }
 assert.equal(faltaAntes('haikyu', [2]), 'a 1ª temporada'); assert.equal(faltaAntes('haikyu', [1, 2]), null); assert.equal(faltaAntes('haikyu', []), null); assert.equal(faltaAntes('jujutsu-kaisen', [3]), 'da 1ª à 2ª temporada'); assert.match(faltaAntes('bleach', [1]), /2004/); assert.equal(faltaAntes('outro', [2]), null);
});
test('fillers: lista, numeração que recomeça, escolha da equipe e pulo', async () => {
 assert.ok(ehFiller('naruto', 101) && ehFiller('naruto', 106) && !ehFiller('naruto', 107) && !ehFiller('bleach', 101)); assert.ok(FILLERS['one-piece']);
 const ep = (id, numero, temporadaId) => ({ id, numero, temporadaId }), t = [{ id: 't1', numero: 1 }, { id: 't2', numero: 2 }];
 const m = marcarFillers('naruto', [ep('a', 25, 't1'), ep('b', 26, 't1'), ep('c', 97, 't2')], t, new Map([['c', false], ['a', true]]));
 assert.deepEqual(m.map(e => !!e.filler), [true, true, false]);
 assert.ok(marcarFillers('naruto', [ep('a', 26, 't1'), ep('b', 1, 't2')], t, new Map()).every(e => !e.filler));
 assert.equal(proximoEpisodio(m, 0, true).id, 'c'); assert.equal(proximoEpisodio(m, 0, false).id, 'b'); assert.equal(proximoEpisodio(m, -1, false), undefined);
 await assert.rejects(salvarFiller(db, usuario(5), { episodioId: 'chat-ep', filler: true }), e => e.status === 403);
 await salvarFiller(db, usuario(0), { episodioId: 'chat-ep', filler: true }); await salvarMarcas(db, usuario(0), { episodioId: 'chat-ep', aberturaInicio: 1, aberturaFim: 9, creditos: null });
 assert.equal((await obterEpisodiosPublicos(db, '1')).episodios[0].filler, true); await salvarFiller(db, usuario(0), { episodioId: 'chat-ep', filler: false }); assert.equal((await obterEpisodiosPublicos(db, '1')).episodios[0].filler, undefined);
});
test('uso por recurso: só contagens, e só para administrador', async () => {
 const r = await leiturasEquipe['uso-areas'](db, usuario(0), new URLSearchParams()); assert.equal(r.areas.length, 19); assert.deepEqual(Object.keys(r.areas[0]).sort(), ['nome', 'pessoas', 'vezes']);
 await assert.rejects(leiturasEquipe['uso-areas'](db, usuario(1), new URLSearchParams()));
});
