import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { sqlite, db, usuario, limpar } from './chat-global-fixture.mjs';

const c = await import('./comunicados.ts');
const { listarNotificacoes } = await import('./notificacoes.ts');
const admin = usuario(0), moderador = usuario(1), membro = usuario(5), outro = usuario(6), HORA = 3600000;
const base = { titulo: 'Oi, gente', corpo: 'Tem novidade', formato: 'faixa', tom: 'info', publico: 'todos' };
const salvar = (quem, extra = {}) => c.escritasEquipe['comunicado-salvar'](db, quem, { ...base, ...extra });
const vigentes = quem => c.listarVigentes(db, quem), status = n => e => e.status === n;
const lista = async (quem = admin) => (await c.leiturasEquipe.comunicados(db, quem, new URLSearchParams())).comunicados;
const sinos = i => sqlite.prepare("select * from avisos where usuario_id=? and evento like 'comunicado:%'").all(usuario(i).id);
beforeEach(() => { limpar(); sqlite.exec("delete from comunicados; delete from avisos; delete from registros_moderacao; update usuarios set papel='moderador' where id='chat-u1'"); });

test('janela e sino para todos são só do administrador; membro com papel antigo não passa', async () => {
 await assert.rejects(salvar(moderador, { formato: 'janela' }), status(403)); await assert.rejects(salvar(moderador, { formato: 'sino' }), status(403)); await assert.rejects(salvar(moderador, { formato: 'sino', publico: 'logados' }), status(403));
 await salvar(moderador); await salvar(moderador, { formato: 'sino', publico: 'pessoa', handle: '@chat_pessoa_5' }); await salvar(admin, { formato: 'janela' });
 sqlite.exec("update usuarios set papel='membro' where id='chat-u1'"); await assert.rejects(salvar(moderador), status(403));
 assert.equal((await lista()).length, 3); assert.equal(sqlite.prepare("select count(*) n from registros_moderacao where acao='criar-comunicado'").get().n, 3);
});
test('moderador mexe só no que criou', async () => {
 const { id } = await salvar(admin), meu = await salvar(moderador);
 for (const acao of ['comunicado-encerrar', 'comunicado-excluir']) await assert.rejects(c.escritasEquipe[acao](db, moderador, { id }), status(403));
 await assert.rejects(salvar(moderador, { id, titulo: 'Troquei' }), status(403)); await assert.rejects(salvar(admin, { id: 'nada' }), status(404));
 await salvar(moderador, { id: meu.id, titulo: 'Meu novo' }); await c.escritasEquipe['comunicado-encerrar'](db, moderador, { id: meu.id });
 assert.deepEqual((await lista(moderador)).map(x => [x.titulo, x.situacao, x.podeMexer]), [['Oi, gente', 'ativo', false], ['Meu novo', 'encerrado', true]]);
});
test('a faixa fica até a equipe encerrar ou o prazo acabar, mesmo que a pessoa tente fechar', async () => {
 const { id } = await salvar(admin, { titulo: 'Fixa' }), dela = async () => (await vigentes(membro)).some(x => x.id === id);
 await c.escritas['comunicado-ver'](db, membro, { id, fechar: true }); assert.equal(await dela(), true);
 sqlite.prepare('update comunicados set fim_em=1 where id=?').run(id); assert.equal(await dela(), false);
 sqlite.exec('delete from comunicados');
});
test('público, horário e fechar valem na conta; a contagem conta pessoas', async () => {
 const { id } = await salvar(admin, { formato: 'janela' }); await salvar(admin, { titulo: 'Só logados', publico: 'logados' });
 await salvar(admin, { titulo: 'Depois', inicioEm: Date.now() + HORA }); const curto = await salvar(admin, { titulo: 'Acabou', fimEm: Date.now() + HORA }); sqlite.prepare('update comunicados set fim_em=1 where id=?').run(curto.id);
 assert.deepEqual((await vigentes(null)).map(x => x.titulo), ['Oi, gente']); assert.equal((await vigentes(membro)).length, 2);
 assert.ok(!('autorId' in (await vigentes(null))[0]) && !('publico' in (await vigentes(null))[0]));
 const ver = (quem, fechar) => c.escritas['comunicado-ver'](db, quem, { id, fechar });
 await ver(membro, false); assert.equal((await vigentes(membro)).length, 2); await ver(membro, true); await ver(membro, false); await ver(outro, false);
 assert.deepEqual((await vigentes(membro)).map(x => x.titulo), ['Só logados']); assert.equal((await vigentes(outro)).length, 2);
 const [x] = (await lista()).filter(y => y.id === id); assert.deepEqual([x.vistos, x.fechados], [2, 1]);
 await salvar(admin, { id, formato: 'janela', repetir: true }); assert.equal((await vigentes(membro)).length, 2); assert.ok(!(await lista()).some(y => y.id === id));
 assert.deepEqual((await lista()).map(y => y.situacao).sort(), ['agendado', 'ativo', 'ativo', 'encerrado']);
});
test('sino: uma pessoa, lotes para todos sem repetir, agendado na visita, editar e apagar', async () => {
 const um = await salvar(admin, { formato: 'sino', publico: 'pessoa', handle: 'chat_pessoa_5', destino: '/?p=clubes' });
 assert.equal(um.entregar, false); assert.deepEqual([sinos(5).length, sinos(6).length, sinos(5)[0].destino], [1, 0, '/?p=clubes']); assert.equal(sinos(5)[0].autor_id, null);
 const inserir = sqlite.prepare("insert into usuarios(id,nome,papel,criado_em) values(?,'Lote','membro',1)"); for (let i = 0; i < c.LOTE_SINO + 5; i++) inserir.run('lote-' + String(i).padStart(4, '0'));
 const todos = await salvar(admin, { formato: 'sino', titulo: 'Festa' }); assert.equal(todos.entregar, true);
 await assert.rejects(c.escritasEquipe['comunicado-entregar'](db, moderador, { id: todos.id }), status(403));
 await vigentes(membro); // quem visita no meio do envio não recebe em dobro
 let cursor = null, enviados = 0, voltas = 0; do { const r = await c.escritasEquipe['comunicado-entregar'](db, admin, { id: todos.id, cursor }); cursor = r.proximo; enviados += r.enviados; voltas++; } while (cursor);
 const total = sqlite.prepare('select count(*) n from usuarios where suspenso=0').get().n; assert.equal(enviados, total - 1); assert.equal(voltas, 2);
 assert.equal(sqlite.prepare('select count(*) n from avisos where evento=?').get('comunicado:' + todos.id).n, total);
 assert.ok((await listarNotificacoes(db, membro)).some(n => n.titulo === 'Festa'));
 await salvar(admin, { id: todos.id, formato: 'sino', titulo: 'Festa às 20h' }); assert.ok(sinos(6).some(a => a.titulo === 'Festa às 20h'));
 await assert.rejects(salvar(admin, { id: todos.id }), status(400));
 await c.escritasEquipe['comunicado-excluir'](db, admin, { id: todos.id }); assert.equal(sinos(6).length, 0); assert.equal(sinos(5).length, 1);
 const ag = await salvar(admin, { formato: 'sino', titulo: 'Agendado', inicioEm: Date.now() + HORA }); await vigentes(outro); assert.equal(sinos(6).length, 0);
 sqlite.prepare('update comunicados set inicio_em=? where id=?').run(Date.now() - 1000, ag.id); assert.equal((await vigentes(outro)).length, 0); await vigentes(outro); assert.equal(sinos(6).length, 1);
 sqlite.exec("delete from usuarios where nome='Lote'");
});
test('recusa destino de fora ou da administração, imagem de fora, datas trocadas e pessoa inexistente', async () => {
 for (const destino of ['https://x.com', '/?p=admin', 'javascript:1', '/?p=salas&x=<b>']) await assert.rejects(salvar(admin, { destino }), status(400), destino);
 await assert.rejects(salvar(admin, { formato: 'janela', imagem: 'https://fora.test/x.png' }), status(400)); await salvar(admin, { formato: 'janela', imagem: '/arte/frieren.webp', destino: '/?p=titulo&id=2', rotulo: 'Ver anime' });
 await assert.rejects(salvar(admin, { fimEm: Date.now() - 1 }), status(400)); await assert.rejects(salvar(admin, { formato: 'sino', publico: 'pessoa', handle: 'ninguem' }), status(404)); await assert.rejects(salvar(admin, { publico: 'pessoa', handle: 'chat_pessoa_5' }), status(400));
 await assert.rejects(salvar(admin, { titulo: 'fale com a@b.com' }), status(400));
});
