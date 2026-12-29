import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sqlite, db, u, criar, entrar, mutarSala, obterSala } from './salas-fixture.mjs';
const { marcarVisto, salvarMarcas, lerExtras } = await import('./episodio-social.ts');
const { escritasEquipe, leituras, leiturasEquipe } = await import('./legendas.ts');
const { vizinho } = await import('../controle-tv.ts');
const admin = { ...u(0), papel: 'administrador' }, ep = sqlite.prepare('select id,titulo_id t,temporada_id s,numero n from episodios where publicado=1 order by numero limit 1').get();
sqlite.prepare("insert into episodios(id,temporada_id,titulo_id,numero,titulo,duracao,video_url,publicado,criado_em,atualizado_em) values('ep-b',?,?,?,'Segundo',24,'https://v.exemplo.com/b.mp4',1,1,1)").run(ep.s, ep.t, ep.n + 1);
const conta = (sql, ...p) => sqlite.prepare(sql).get(...p).n;
test('"vi até aqui" marca os anteriores e não vale XP', async () => {
 const r = await marcarVisto(db, u(1), { episodioId: 'ep-b', ate: true });
 assert.equal(r.marcados, 2); assert.equal(conta("select count(*) n from primeira_vez where usuario_id='u1' and tipo='visto'"), 0);
 assert.equal((await marcarVisto(db, u(1), { episodioId: 'ep-b', ate: true })).marcados, 0);
});
test('marcar à mão não conta; assistir de verdade conta', async () => {
 await marcarVisto(db, u(2), { episodioId: ep.id, visto: true, manual: true }); assert.equal(conta("select count(*) n from primeira_vez where usuario_id='u2'"), 0);
 await marcarVisto(db, u(2), { episodioId: ep.id, visto: true }); assert.equal(conta("select count(*) n from primeira_vez where usuario_id='u2'"), 1);
});
test('marcas valem para a temporada inteira', async () => {
 const r = await salvarMarcas(db, admin, { episodioId: ep.id, aberturaInicio: 5, aberturaFim: 90, creditos: 1300, temporada: true });
 assert.ok(r.episodios >= 2); assert.equal((await lerExtras(db, null, new URLSearchParams({ episodioId: 'ep-b' }))).marcas.aberturaFim, 90);
 await assert.rejects(() => salvarMarcas(db, u(1), { episodioId: ep.id, aberturaInicio: 5, aberturaFim: 90, creditos: null, temporada: true }), e => e.status === 403);
});
test('legenda: só admin envia, em pedaços, e quem assiste lê inteira', async () => {
 const a = 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nOlá\n', b = '\n00:00:03.000 --> 00:00:04.000\nTudo bem?\n';
 await assert.rejects(() => escritasEquipe['legenda-salvar'](db, u(1), { episodioId: ep.id, nome: 'Português', corpo: a }), e => e.status === 403);
 await assert.rejects(() => escritasEquipe['legenda-salvar'](db, admin, { episodioId: ep.id, nome: 'Português', corpo: 'WEBVTT nada' }), /não parece/);
 const { id } = await escritasEquipe['legenda-salvar'](db, admin, { episodioId: ep.id, nome: 'Português', corpo: a }); await escritasEquipe['legenda-salvar'](db, admin, { id, corpo: b });
 assert.equal((await leituras.legenda(db, null, new URLSearchParams({ id }))).corpo, a + b);
 assert.deepEqual((await lerExtras(db, null, new URLSearchParams({ episodioId: ep.id }))).legendas.map(l => [l.id, l.nome]), [[id, 'Português']]);
 sqlite.prepare('update episodios set publicado=0 where id=?').run(ep.id); await assert.rejects(() => leituras.legenda(db, null, new URLSearchParams({ id })), e => e.status === 404); sqlite.prepare('update episodios set publicado=1 where id=?').run(ep.id);
 await escritasEquipe['legenda-excluir'](db, admin, { id }); assert.equal((await leiturasEquipe['legendas-admin'](db, admin, new URLSearchParams({ episodioId: ep.id }))).legendas.length, 0);
});
test('sala: só o dono troca o episódio e convida, e só amigos', async () => {
 const s = await criar(0, 'grupo'); await entrar(1, s.convite);
 await assert.rejects(() => mutarSala(db, u(1), { acao: 'sala-episodio', salaId: s.salaId, episodioId: 'ep-b' }), e => e.status === 403);
 await assert.rejects(() => mutarSala(db, u(0), { acao: 'sala-episodio', salaId: s.salaId, episodioId: 'nao-existe' }), e => e.status === 409);
 await mutarSala(db, u(0), { acao: 'sala-episodio', salaId: s.salaId, episodioId: 'ep-b' });
 const lida = await obterSala(db, u(1), s.salaId); assert.equal(lida.episodioId, 'ep-b'); assert.equal(lida.estado.posicao, 0); assert.equal(lida.estado.pausado, true);
 await assert.rejects(() => mutarSala(db, u(0), { acao: 'sala-convidar', salaId: s.salaId, usuarioId: 'u5' }), e => e.status === 403);
 sqlite.prepare("insert into amizades(usuario_a,usuario_b,solicitante_id,estado,ciclo,criado_em,atualizado_em) values('u0','u5','u0','aceita','c1',1,1)").run();
 await mutarSala(db, u(0), { acao: 'sala-convidar', salaId: s.salaId, usuarioId: 'u5' });
 const aviso = sqlite.prepare("select destino,titulo from avisos where usuario_id='u5'").get(); assert.match(aviso.destino, /p=salas&convite=[a-f0-9]{64}$/);
 await assert.rejects(() => mutarSala(db, u(0), { acao: 'sala-convidar', salaId: s.salaId, usuarioId: 'u5' }), /já recebeu/);
});
test('controle da TV vai ao vizinho certo', () => {
 const q = (left, top) => ({ left, top, right: left + 100, bottom: top + 40, width: 100, height: 40 }), a = { r: q(120, 0), e: 'direita' }, b = { r: q(0, 60), e: 'baixo' };
 assert.equal(vizinho(q(0, 0), [a, b], [1, 0]), 'direita'); assert.equal(vizinho(q(0, 0), [a, b], [0, 1]), 'baixo'); assert.equal(vizinho(q(0, 0), [a, b], [-1, 0]), null);
});
