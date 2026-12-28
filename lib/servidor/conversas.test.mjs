import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { sqlite, db, usuario, limpar } from './chat-global-fixture.mjs';

const { leiturasEquipe, escritasEquipe } = await import('./conversas.ts');
const admin = usuario(0), moderador = usuario(1), ana = usuario(2), bia = usuario(3), agora = Date.now();
const ler = (quem, o = {}) => leiturasEquipe.conversas(db, quem, new URLSearchParams(o)), abrir = (quem, o) => leiturasEquipe.conversa(db, quem, new URLSearchParams(o));
const apagar = (quem, itens, motivo) => escritasEquipe['conversas-apagar'](db, quem, { itens, motivo });
const por = (tabela, dados) => { const c = Object.keys(dados); sqlite.prepare(`insert into ${tabela}(${c}) values(${c.map(() => '?')})`).run(...Object.values(dados)); };
const chat = (id, quem, corpo, em) => por('chat_mensagens', { id, autor_id: quem.id, corpo, criado_em: em });
beforeEach(() => {
 limpar();
 sqlite.exec('delete from clube_mensagens;delete from comentarios_episodio;delete from recados;delete from denuncias;delete from respostas;delete from publicacoes;delete from sala_mensagens;delete from salas;delete from registros_moderacao;update usuarios set suspenso=0');
 por('salas', { id: 's1', dono_id: ana.id, titulo_id: '1', episodio_id: 'chat-ep', modo: 'grupo', convite: 'a'.repeat(64), atualizado_em: 1, criado_em: 1 });
 chat('c1', ana, 'oi no chat', agora - 7000);
 por('sala_mensagens', { id: 'sm1', sala_id: 's1', autor_id: bia.id, corpo: 'oi na sala', criado_em: agora - 6000 });
 por('clube_mensagens', { id: 'k1', titulo_id: '1', autor_id: ana.id, corpo: 'oi no clube', criado_em: agora - 5000 });
 por('comentarios_episodio', { id: 'e1', episodio_id: 'chat-ep', autor_id: bia.id, corpo: 'oi no episódio', criado_em: agora - 4000 });
 por('recados', { id: 'r1', alvo_id: usuario(23).id, autor_id: ana.id, corpo: 'oi no mural', criado_em: agora - 3000 });
 por('publicacoes', { id: 'p1', autor_id: ana.id, tipo: 'forum', titulo: 'Meu tópico', corpo: 'oi no fórum', criado_em: agora - 2000 });
 por('respostas', { id: 'x1', publicacao_id: 'p1', autor_id: bia.id, corpo: 'oi na resposta', criado_em: agora - 1000 });
 por('denuncias', { id: 'd1', autor_id: ana.id, alvo_tipo: 'resposta', alvo_id: 'x1', motivo: 'ofensa', criado_em: agora });
});
test('junta os sete lugares em ordem, filtra e esconde e-mail', async () => {
 const { mensagens, proximo } = await ler(moderador);
 assert.deepEqual(mensagens.map(m => m.id), ['x1', 'p1', 'r1', 'e1', 'k1', 'sm1', 'c1']); assert.equal(proximo, null);
 assert.equal(mensagens[2].dono, 'Membro Yokira'); assert.equal(mensagens[3].numero, 1); assert.deepEqual(mensagens[0].denuncias, ['ofensa']);
 assert.ok(!JSON.stringify(mensagens).includes('email.test')); assert.ok(!JSON.stringify(mensagens).includes('a'.repeat(64)));
 const ids = async o => (await ler(moderador, o)).mensagens.map(m => m.id);
 assert.deepEqual(await ids({ lugar: 'forum' }), ['x1', 'p1']); assert.deepEqual(await ids({ pessoa: bia.id }), ['x1', 'e1', 'sm1']);
 assert.deepEqual(await ids({ busca: 'TÓPICO'.toLowerCase() }), ['p1']); assert.deepEqual(await ids({ busca: '@chat_pessoa_2' }), ['p1', 'r1', 'k1', 'c1']);
 assert.deepEqual(await ids({ denuncia: '1' }), ['x1']); assert.deepEqual(await ids({ denuncia: '1', lugar: 'chat' }), []);
 await assert.rejects(ler(moderador, { lugar: 'playlists' }));
});
test('só a equipe lê e apaga', async () => {
 await assert.rejects(ler(ana), e => e.status === 403); await assert.rejects(abrir(ana, { lugar: 'chat', id: 'c1' }), e => e.status === 403);
 await assert.rejects(apagar(ana, [{ lugar: 'chat', id: 'c1' }]), e => e.status === 403);
 // Papel antigo na memória não vale: o banco decide.
 await assert.rejects(apagar({ ...ana, papel: 'administrador' }, [{ lugar: 'mural', id: 'r1' }]), e => e.status === 403);
});
test('cursor percorre tudo sem repetir, mesmo com horários iguais', async () => {
 for (let i = 0; i < 70; i++) chat(`m${String(i).padStart(2, '0')}`, ana, 'n' + i, agora - 100000 - Math.floor(i / 10));
 const vistos = []; let cursor = '';
 do { const r = await ler(moderador, { cursor }); vistos.push(...r.mensagens.map(m => m.id)); cursor = r.proximo; } while (cursor);
 assert.equal(vistos.length, 77); assert.equal(new Set(vistos).size, 77);
 await assert.rejects(ler(moderador, { cursor: 'lixo' }));
});
test('abre a conversa em volta da mensagem e cresce para os dois lados', async () => {
 limpar(); for (let i = 0; i < 100; i++) chat(`m${String(i).padStart(3, '0')}`, i % 2 ? ana : bia, 'n' + i, agora - 100000 + i);
 const c = await abrir(moderador, { lugar: 'chat', id: 'm050' });
 assert.equal(c.mensagens[0].id, 'm031'); assert.equal(c.mensagens.at(-1).id, 'm070'); assert.equal(c.mensagens.length, 40);
 const antes = await abrir(moderador, { lugar: 'chat', id: 'm050', sentido: 'antes', cursor: c.antes }); assert.equal(antes.mensagens.at(-1).id, 'm030'); assert.equal(antes.mensagens[0].id, 'm001');
 const depois = await abrir(moderador, { lugar: 'chat', id: 'm050', sentido: 'depois', cursor: c.depois }); assert.equal(depois.mensagens[0].id, 'm071'); assert.equal(depois.depois, null);
 const forum = await abrir(moderador, { lugar: 'resposta', id: 'x1' }); assert.equal(forum.cabeca.id, 'p1'); assert.deepEqual(forum.mensagens.map(m => m.id), ['x1']);
 assert.deepEqual((await abrir(moderador, { lugar: 'publicacao', id: 'p1' })).mensagens.map(m => m.id), ['x1']);
});
test('mensagem vencida do chat não aparece nem para a equipe', async () => {
 chat('velha', ana, 'ontem', agora - 25 * 3600000);
 assert.ok(!(await ler(moderador, { lugar: 'chat' })).mensagens.some(m => m.id === 'velha')); await assert.rejects(abrir(moderador, { lugar: 'chat', id: 'velha' }), e => e.status === 404);
});
test('apaga várias de lugares diferentes, registra, respeita cargos e devolve o que é possível', async () => {
 chat('da-adm', admin, 'recado da chefia', agora - 500);
 const itens = [['chat', 'c1'], ['chat', 'da-adm'], ['mural', 'r1'], ['resposta', 'x1']].map(([lugar, id]) => ({ lugar, id }));
 const r = await apagar(moderador, itens, 'Fora das regras.');
 assert.deepEqual(r.feitos.sort(), ['c1', 'r1', 'x1']); assert.equal(r.recusados, 1);
 assert.equal(sqlite.prepare("select oculto from chat_mensagens where id='da-adm'").get().oculto, 0); assert.equal(sqlite.prepare('select count(*) n from recados').get().n, 0);
 const logs = sqlite.prepare("select alvo_id,motivo from registros_moderacao where acao='apagar-mensagem'").all();
 assert.equal(logs.length, 3); assert.ok(logs.some(l => l.alvo_id === ana.id && l.motivo === 'Mural: “oi no mural” Fora das regras.'));
 assert.equal((await ler(moderador, { lugar: 'chat' })).mensagens.find(m => m.id === 'c1').oculto, true);
 await escritasEquipe['conversas-restaurar'](db, moderador, { itens: [{ lugar: 'chat', id: 'c1' }] }); assert.equal(sqlite.prepare("select oculto from chat_mensagens where id='c1'").get().oculto, 0);
 await assert.rejects(escritasEquipe['conversas-restaurar'](db, moderador, { itens: [{ lugar: 'mural', id: 'r1' }] }));
 await assert.rejects(apagar(moderador, [{ lugar: 'chat', id: 'da-adm' }]), e => e.status === 403);
 await assert.rejects(apagar(moderador, [])); await assert.rejects(apagar(moderador, Array.from({ length: 51 }, (_, i) => ({ lugar: 'chat', id: 'z' + i }))));
});
test('consultas usam índice e ficam longe dos limites do D1', async () => {
 const { consultas } = await import('./chat-global-fixture.mjs'); consultas.length = 0;
 await ler(moderador, { pessoa: ana.id, cursor: `${agora}:zz` }); await ler(moderador);
 for (const q of consultas.filter(q => q.includes(' lugar,m.id'))) {
  assert.ok((q.match(/\?/g) || []).length < 100);
  const plano = sqlite.prepare('explain query plan ' + q).all(...Array((q.match(/\?/g) || []).length).fill(1)).map(l => l.detail);
  assert.ok(plano.some(d => /m USING (COVERING )?INDEX/.test(d)), plano.join(' | '));
 }
});
