import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { sqlite, consultas, limpar, usuario } from './chat-global-fixture.mjs';
const { getDb } = await import('../../db/index.ts');
const { obterAcervo } = await import('./catalogo-administrativo.ts');
const { nomeReservado, nomeDaEquipe, nomeLivre } = await import('./nomes.ts');
const { limitarAutenticacao, redeDoIp, validarCredenciais } = await import('./autenticacao-entrada.ts');
const { leituras, escritas } = await import('./minha-conta.ts');
const { marcarScripts, trancarScripts } = await import('../../worker/csp.ts');
const { avisarFalhas } = await import('./alerta-falhas.ts');
beforeEach(limpar);
const pedido = ip => new Request('https://yokira.invalid/api', { headers: { 'cf-connecting-ip': ip } });

test('o acervo só é conferido de novo quando muda', async () => {
 const db = getDb(), a = await obterAcervo(db, true); consultas.length = 0;
 await obterAcervo(db, true); assert.equal(consultas.length, 1); await obterAcervo(db); assert.equal(consultas.length, 3); // A marca de novo e, para o público, quem tem episódio.
 const id = a.catalogo[0].id;
 sqlite.prepare('insert into catalogo_disponibilidade(titulo_id,oculto) values(?,1) on conflict(titulo_id) do update set oculto=1').run(id);
 assert.equal((await obterAcervo(db)).catalogo.some(t => t.id === id), false);
 assert.equal((await obterAcervo(db, true)).catalogo.some(t => t.id === id), true);
 sqlite.prepare('delete from catalogo_disponibilidade where titulo_id=?').run(id);
 assert.equal((await obterAcervo(db)).catalogo.some(t => t.id === id), true);
});
test('nome não imita a equipe', async () => {
 for (const n of ['Admin', 'ADM Yokira', 'M0derador', 'Аdmin', 'a d m i n', 'Suporte', 'Yōkira', 'Equipe Yokira', 'Yokira Oficial', 'St\u200baff']) assert.equal(nomeReservado(n), true, n);
 for (const n of ['Ander', 'Equipe Rocket', 'Fã do Yokira', 'Naruto', 'Admirável', 'Oficial Mustang', '李']) assert.equal(nomeReservado(n), false, n);
 const db = getDb(), chefe = usuario(0);
 assert.equal(await nomeDaEquipe(db, chefe.nome.toUpperCase() + ' ', 'outra'), true);
 assert.equal(await nomeDaEquipe(db, chefe.nome, chefe.id), false);
 assert.equal(await nomeLivre(db, 'pessoa@exemplo.com'), 'Visitante');
 assert.throws(() => validarCredenciais({ email: 'a@b.co', name: 'Moderador', password: 'Senha-forte-123' }, true), /reservado/);
});
test('errar a senha de alguém não trava o dono da conta', async () => {
 const atacante = '203.0.113.9', email = 'dono@exemplo.com';
 for (let i = 0; i < 8; i++) await limitarAutenticacao(pedido(atacante), email);
 await assert.rejects(limitarAutenticacao(pedido(atacante), email), /Muitas tentativas/);
 await limitarAutenticacao(pedido('198.51.100.7'), email);
 sqlite.prepare("insert into auth_usuarios(id,nome,email,email_verificado,criado_em,atualizado_em) values('dono','Dono',?,0,1,1)").run(email);
 sqlite.prepare("insert into auth_sessoes(id,token,usuario_id,expira_em,criado_em,atualizado_em,ip) values('s','t','dono',9999999999999,1,1,'198.51.100.8')").run();
 sqlite.prepare("update auth_tentativas set quantidade=60 where chave like 'email:%' and chave not like 'email:%:%'").run();
 await assert.rejects(limitarAutenticacao(pedido('192.0.2.1'), email), /Muitas tentativas/);
 await limitarAutenticacao(pedido('198.51.100.8'), email);
 assert.equal(redeDoIp('2001:db8:0:1::5'), redeDoIp('2001:0db8:0000:0001:ffff:1:2:3'));
 assert.notEqual(redeDoIp('2001:db8:0:1::5'), redeDoIp('2001:db8:0:2::5'));
 sqlite.exec("delete from auth_usuarios; delete from auth_tentativas");
});
test('baixar meus dados traz só o que é da pessoa', async () => {
 const db = getDb(), a = usuario(2), b = usuario(3);
 for (const u of [a, b]) sqlite.prepare("insert into publicacoes(id,autor_id,tipo,titulo,corpo,criado_em) values(?,?,'forum','T',?,1)").run('p' + u.id, u.id, 'texto de ' + u.id);
 const { dados } = await leituras['meus-dados'](db, a, new URLSearchParams());
 assert.deepEqual(dados.publicacoes.map(p => p.corpo), ['texto de ' + a.id]);
 assert.equal(JSON.stringify(dados).includes('texto de ' + b.id), false); assert.equal(JSON.stringify(dados).includes('senha'), false);
 await assert.rejects(leituras['meus-dados'](db, null, new URLSearchParams()), /Entre com sua conta/);
 for (let i = 0; i < 4; i++) await leituras['meus-dados'](db, a, new URLSearchParams());
 await assert.rejects(leituras['meus-dados'](db, a, new URLSearchParams()), /há pouco/);
 sqlite.exec("delete from publicacoes; delete from limites");
});
test('sair de todos encerra só as entradas da própria conta', async () => {
 const db = getDb();
 for (const id of ['um', 'dois']) {
  sqlite.prepare("insert into auth_usuarios(id,nome,email,email_verificado,criado_em,atualizado_em) values(?,?,?,0,1,1)").run(id, id, id + '@x.co');
  for (const n of [1, 2]) sqlite.prepare("insert into auth_sessoes(id,token,usuario_id,expira_em,criado_em,atualizado_em) values(?,?,?,9999999999999,1,1)").run(id + n, id + n, id);
 }
 await escritas['sair-de-todos'](db, { ...usuario(2), id: 'conta:um' }, {});
 assert.deepEqual(sqlite.prepare('select usuario_id u from auth_sessoes').all().map(l => l.u), ['dois', 'dois']);
 sqlite.exec('delete from auth_usuarios');
});
test('cada visita recebe um código próprio nos scripts', async () => {
 const html = marcarScripts('<link rel="modulepreload" href="/a.js"/><script src="/a.js"></script><script>1</script>');
 const abrir = async () => { const r = await trancarScripts(new Response(html, { headers: { 'content-type': 'text/html' } })); return [await r.text(), r.headers.get('content-security-policy')]; };
 const [t1, p1] = await abrir(), [t2] = await abrir(), codigo = p1.match(/'nonce-([^']+)'/)[1];
 assert.equal(t1.split(`nonce="${codigo}"`).length, 4); assert.notEqual(t1, t2); assert.equal(t1.includes('CODIGO_DA_VISITA'), false);
 assert.equal(p1.includes("'unsafe-eval'"), false);
 const j = new Response('{}', { headers: { 'content-type': 'application/json' } }); assert.equal(await trancarScripts(j), j);
});
test('muitas falhas seguidas avisam os administradores uma vez', async () => {
 const db = getDb(), t = 1e12, avisos = () => sqlite.prepare("select count(*) n from avisos where evento like 'falhas:%'").get().n;
 const somar = n => sqlite.prepare("insert into falhas_site(codigo,detalhe,quantidade,ultima_em) values('SITE-03','',?,1) on conflict(codigo) do update set quantidade=quantidade+?").run(n, n);
 somar(50); assert.equal(await avisarFalhas(db, t), false);
 somar(3); assert.equal(await avisarFalhas(db, t + 1), false);
 somar(20); assert.equal(await avisarFalhas(db, t + 2), true); const n = avisos(); assert.ok(n > 0);
 somar(20); assert.equal(await avisarFalhas(db, t + 3), false); assert.equal(avisos(), n);
 sqlite.exec("delete from falhas_site; delete from configuracoes where chave='alerta-falhas'");
});
