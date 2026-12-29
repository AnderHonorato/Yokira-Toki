import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { sqlite, db, usuario, limpar } from './chat-global-fixture.mjs';

const { leiturasEquipe, escritasEquipe, leituras, escritas, mascarar } = await import('./pessoas.ts');
const { moderar } = await import('./moderacao.ts');
const { contexto } = await import('./yokira.ts');
const { excluirConta } = await import('./excluir-conta.ts');
const admin = usuario(0), moderador = usuario(1), ana = usuario(2), bia = usuario(3), motivo = 'Ofensa no chat';
const lista = async (o = {}, quem = moderador) => (await leiturasEquipe.pessoas(db, quem, new URLSearchParams(o))).pessoas;
const ficha = (id, quem = moderador) => leiturasEquipe.pessoa(db, quem, new URLSearchParams({ id }));
const agir = (acao, quem, p) => escritasEquipe[acao](db, quem, p);
const suspender = (quem, alvo, dias, suspenso = true) => moderar(db, quem, { acao: 'suspender-usuario', usuarioId: alvo.id, suspenso, motivo, ...(dias === undefined ? {} : { dias }) });
const linha = u => sqlite.prepare('select * from usuarios where id=?').get(u.id), n = (sql, ...v) => sqlite.prepare(sql).get(...v).n;
const entrar = u => contexto(new Request('https://yokira.test/', { headers: { 'oai-authenticated-user-id': u.id } }));
const recado = u => leituras['recado-pessoal'](db, u, new URLSearchParams());
beforeEach(() => { limpar(); sqlite.exec("delete from suspensoes;delete from advertencias;delete from notas_equipe;delete from registros_moderacao;delete from denuncias;delete from respostas;delete from publicacoes;delete from recados;delete from chat_silenciados;delete from auth_usuarios;update usuarios set suspenso=0;update usuarios set papel='administrador' where id='chat-u22'"); });

test('suspensão com prazo termina sozinha na próxima visita; sem prazo não termina', async () => {
 await suspender(moderador, ana, 3); await suspender(moderador, bia);
 assert.equal((await entrar(ana)).usuario.suspenso, true);
 const { pausa } = await recado({ ...ana, suspenso: true }); assert.equal(pausa.motivo, motivo); assert.ok(Math.abs(pausa.ate - Date.now() - 3 * 86400000) < 5000);
 sqlite.prepare('update suspensoes set ate=? where usuario_id=?').run(Date.now() - 1, ana.id);
 assert.equal((await entrar(ana)).usuario.suspenso, false); assert.equal(linha(ana).suspenso, 0); assert.equal(n('select count(*) n from suspensoes where usuario_id=?', ana.id), 0);
 assert.equal((await entrar(bia)).usuario.suspenso, true); assert.deepEqual({ ...(await recado({ ...bia, suspenso: true })).pausa }, { ate: 0, motivo });
});
test('trocar o prazo e reativar limpam a suspensão anterior', async () => {
 await suspender(moderador, ana, 1); await suspender(moderador, ana, null); assert.equal(sqlite.prepare('select ate from suspensoes').get().ate, 0);
 await suspender(moderador, ana, undefined, false); assert.equal(linha(ana).suspenso, 0); assert.equal(n('select count(*) n from suspensoes'), 0);
 await assert.rejects(suspender(moderador, ana, 2)); await assert.rejects(suspender(moderador, ana, '3'));
 assert.equal(n("select count(*) n from registros_moderacao where acao='suspender-usuario'"), 3);
});
test('cargos: ninguém passa do próprio limite, nem deixa rastro ao tentar', async () => {
 for (const alvo of [admin, moderador]) await assert.rejects(suspender(moderador, alvo, 1), e => e.status === 403);
 await assert.rejects(suspender(ana, bia, 1), e => e.status === 403); await assert.rejects(agir('pessoa-advertir', moderador, { usuarioId: admin.id, motivo }), e => e.status === 403);
 await assert.rejects(agir('pessoa-advertir', { ...ana, papel: 'administrador' }, { usuarioId: bia.id, motivo }), e => e.status === 403);
 await assert.rejects(agir('pessoa-apagar-escritos', moderador, { usuarioId: ana.id, frase: 'APAGAR TUDO' }), e => e.status === 403);
 await assert.rejects(agir('pessoa-encerrar-sessoes', moderador, { usuarioId: ana.id }), e => e.status === 403);
 await assert.rejects(leiturasEquipe.pessoas(db, ana, new URLSearchParams()), e => e.status === 403); await assert.rejects(ficha(bia.id, ana), e => e.status === 403);
 assert.equal(n('select count(*) n from suspensoes') + n('select count(*) n from registros_moderacao'), 0);
 await suspender(admin, usuario(22), 1); await assert.rejects(moderar(db, admin, { acao: 'alterar-papel', usuarioId: admin.id, papel: 'membro', motivo }), e => e.status === 409);
});
test('advertência: a pessoa lê, confirma uma vez, e só a dela', async () => {
 await agir('pessoa-advertir', moderador, { usuarioId: ana.id, motivo }); await assert.rejects(agir('pessoa-advertir', moderador, { usuarioId: ana.id, motivo: 'fale com a@b.com' }));
 const r = (await recado(ana)).recado; assert.equal(r.motivo, motivo); assert.deepEqual(Object.keys(r), ['id', 'motivo', 'criadoEm']);
 await escritas['recado-pessoal-lido'](db, bia, { id: r.id }); assert.ok((await recado(ana)).recado);
 assert.equal((await escritas['recado-pessoal-lido'](db, ana, { id: r.id })).recado, null); assert.ok((await ficha(ana.id)).advertencias[0].lidaEm);
 assert.deepEqual(await recado(null), { recado: null, pausa: null });
});
test('lista: busca, filtros, ordem e nada de e-mail', async () => {
 const pub = sqlite.prepare("insert into publicacoes(id,autor_id,tipo,titulo,corpo,criado_em) values('p9',?,'forum','t','corpo',1)"); pub.run(ana.id);
 sqlite.prepare("insert into denuncias(id,autor_id,alvo_tipo,alvo_id,motivo,criado_em) values('d9',?,'publicacao','p9','feio',1)").run(bia.id);
 await agir('pessoa-advertir', moderador, { usuarioId: bia.id, motivo }); await suspender(moderador, usuario(5), 7);
 const ids = async o => (await lista(o)).map(p => p.id);
 assert.deepEqual(await ids({ filtro: 'denuncia' }), [ana.id]); assert.deepEqual(await ids({ filtro: 'advertencia' }), [bia.id]); assert.deepEqual(await ids({ filtro: 'suspensas' }), [usuario(5).id]);
 assert.equal((await ids({ filtro: 'equipe' })).length, 3); assert.deepEqual(await ids({ busca: '@chat_pessoa_7' }), [usuario(7).id]);
 assert.deepEqual(await ids({ busca: 'privado@email' }), []); assert.ok(!JSON.stringify(await lista()).includes('email.test'));
 for (const ordem of ['recentes', 'visita', 'nivel', 'nome']) assert.equal((await lista({ ordem })).length, 24);
 await assert.rejects(lista({ filtro: 'constructor' })); const f = await ficha(ana.id); assert.equal(f.denuncias[0].motivo, 'feio'); assert.equal(f.recentes[0].id, 'p9'); assert.equal(f.pode, true);
});
test('notas internas: só para quem pode agir; autor ou administrador apagam', async () => {
 await agir('pessoa-nota', admin, { usuarioId: moderador.id, corpo: 'conversar com calma' }); assert.equal((await ficha(moderador.id)).notas.length, 0); assert.equal((await ficha(moderador.id, admin)).notas.length, 1);
 await agir('pessoa-nota', admin, { usuarioId: ana.id, corpo: 'de olho' }); const [nota] = (await ficha(ana.id)).notas;
 await assert.rejects(agir('pessoa-nota-apagar', moderador, { id: nota.id }), e => e.status === 403); await agir('pessoa-nota-apagar', admin, { id: nota.id }); assert.equal((await ficha(ana.id)).notas.length, 0);
});
test('apagar tudo exige a frase e poupa as respostas dos outros', async () => {
 sqlite.prepare("insert into chat_mensagens(id,autor_id,corpo,criado_em) values('c9',?,'x',1)").run(ana.id); sqlite.prepare("insert into recados(id,alvo_id,autor_id,corpo,criado_em) values('r9',?,?,'x',1)").run(bia.id, ana.id);
 sqlite.prepare("insert into publicacoes(id,autor_id,tipo,titulo,corpo,criado_em) values('p9',?,'forum','t','c',1)").run(ana.id); sqlite.prepare("insert into respostas(id,publicacao_id,autor_id,corpo,criado_em) values('x9','p9',?,'c',1)").run(bia.id);
 await assert.rejects(agir('pessoa-apagar-escritos', admin, { usuarioId: ana.id, frase: 'sim' })); await agir('pessoa-apagar-escritos', admin, { usuarioId: ana.id, frase: 'apagar tudo' });
 assert.equal(n('select count(*) n from chat_mensagens') + n('select count(*) n from recados'), 0); assert.equal(n("select oculto n from publicacoes where id='p9'"), 1); assert.equal(n("select oculto n from respostas where id='x9'"), 0);
});
test('sessões: encerra só as da pessoa, e o e-mail sai mascarado só para administrador', async () => {
 for (const i of ['a', 'b']) { sqlite.prepare("insert into auth_usuarios(id,nome,email,email_verificado,criado_em,atualizado_em) values(?,?,?,0,1,1)").run(i, i, `${i}lguem@teste.com`);
  sqlite.prepare("insert or ignore into usuarios(id,nome,criado_em) values(?,?,1)").run('conta:' + i, 'Conta ' + i); sqlite.prepare("insert into auth_sessoes(id,token,usuario_id,expira_em,criado_em,atualizado_em) values(?,?,?,?,1,1)").run('s' + i, 't' + i, i, Date.now() + 1e6); }
 assert.equal((await ficha('conta:a')).conta, null); assert.deepEqual((await ficha('conta:a', admin)).conta, { email: 'a•••@teste.com', sessoes: 1, entradas: [] });
 assert.equal((await agir('pessoa-encerrar-sessoes', admin, { usuarioId: 'conta:a' })).encerradas, 1); assert.equal(n('select count(*) n from auth_sessoes'), 1);
 await assert.rejects(agir('pessoa-encerrar-sessoes', admin, { usuarioId: ana.id }), e => e.status === 409); assert.equal(mascarar('x@y.com'), 'x•••@y.com');
});
test('quem exclui a conta leva junto advertências, notas e trechos guardados', async () => {
 const u = usuario(15); await agir('pessoa-advertir', moderador, { usuarioId: u.id, motivo }); await agir('pessoa-nota', moderador, { usuarioId: u.id, corpo: 'x' });
 sqlite.prepare("insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) values('t1',?,'apagar-mensagem','usuario',?,'Mural: “x”',1)").run(moderador.id, u.id);
 await excluirConta(db, u, { frase: 'EXCLUIR MINHA CONTA' });
 assert.equal(n('select count(*) n from advertencias') + n('select count(*) n from notas_equipe') + n("select count(*) n from registros_moderacao where acao='apagar-mensagem'"), 0);
});
