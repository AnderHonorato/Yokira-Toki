import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { sqlite, db, usuario, limpar } from './chat-global-fixture.mjs';

const { leiturasEquipe, escritasEquipe, escritasAbertas, exigirEquipe } = await import('./acesso-equipe.ts');
const { leituras, escritas } = await import('./comunidade-api.ts');
const { denunciar } = await import('./moderacao.ts');
const { novaSenha, senhaForte } = await import('./senha.ts');
const { verifyPassword } = await import('better-auth/crypto');
const admin = usuario(0), moderador = usuario(1), ana = usuario(2), bia = usuario(3), vazio = new URLSearchParams();
const n = (sql, ...v) => sqlite.prepare(sql).get(...v)?.n;
beforeEach(() => { limpar(); sqlite.exec("delete from denuncias;delete from problemas_video;delete from progresso;delete from episodio_vistos;delete from recados;delete from links_senha;delete from auth_sessoes;delete from auth_credenciais;delete from auth_usuarios;delete from avisos;delete from episodios where id<>'chat-ep';delete from usuarios where id='conta:a'"); });

test('senha: link da equipe vale uma vez, derruba as sessões e só administrador cria', async () => {
 assert.throws(() => exigirEquipe(ana, 'pessoa-link-senha'), /Ação desconhecida/);
 sqlite.exec("insert into usuarios(id,nome,papel,criado_em) values('conta:a','Conta A','membro',1);insert into auth_usuarios(id,nome,email,criado_em,atualizado_em) values('a','Conta A','a@t.io',1,1);insert into auth_credenciais(id,conta_id,provedor_id,usuario_id,senha_hash,criado_em,atualizado_em) values('c','a','credential','a','velha',1,1);insert into auth_sessoes(id,token,usuario_id,expira_em,criado_em,atualizado_em) values('s','t','a',9999999999999,1,1)");
 const criar = quem => escritasEquipe['pessoa-link-senha'](db, quem, { usuarioId: 'conta:a' });
 await assert.rejects(criar(moderador), e => e.status === 403); await assert.rejects(escritasEquipe['pessoa-link-senha'](db, admin, { usuarioId: ana.id }), e => e.status === 409);
 const velho = (await criar(admin)).link.split('#senha=')[1], codigo = (await criar(admin)).link.split('#senha=')[1], senha = 'NovaSenha#2026';
 assert.equal(n('select count(*) n from links_senha where resumo=?', codigo), 0); assert.equal(n('select count(*) n from links_senha'), 1);
 await assert.rejects(novaSenha({ codigo: velho, senha }), e => e.status === 410); await assert.rejects(novaSenha({ codigo, senha: 'fraca' })); await assert.rejects(novaSenha({ codigo: 'x', senha }), e => e.status === 410);
 await novaSenha({ codigo, senha }); assert.ok(await verifyPassword({ hash: sqlite.prepare('select senha_hash h from auth_credenciais').get().h, password: senha })); assert.equal(n('select count(*) n from auth_sessoes'), 0);
 await assert.rejects(novaSenha({ codigo, senha }), e => e.status === 410);
 await criar(admin); const [{ link }] = [await criar(admin)]; sqlite.exec('update links_senha set expira_em=1'); await assert.rejects(novaSenha({ codigo: link.split('=').pop(), senha }), e => e.status === 410); assert.throws(() => senhaForte('semnumero#ABC'));
});
test('vídeo com problema: junta por episódio, avisa quem reclamou e some da fila', async () => {
 const avisar = (u, tipo = 'trava') => escritasAbertas['video-problema'](db, u, { episodioId: 'chat-ep', tipo, servidor: 2 });
 await avisar(ana); await avisar(ana, 'sem-som'); await avisar(bia); await assert.rejects(avisar(ana, 'x')); await assert.rejects(escritasAbertas['video-problema'](db, ana, { episodioId: 'nada', tipo: 'trava' }), e => e.status === 404);
 const [p] = (await leiturasEquipe['videos-problemas'](db, moderador, vazio)).problemas; assert.equal(p.total, 2); assert.deepEqual(p.tipos.sort(), ['sem-som', 'trava']); assert.deepEqual(p.servidores, [2]);
 await escritasEquipe['video-problema-resolver'](db, moderador, { episodioId: 'chat-ep', consertado: true }); assert.equal((await leiturasEquipe['videos-problemas'](db, moderador, vazio)).problemas.length, 0); assert.equal(n("select count(*) n from avisos where titulo='Vídeo consertado!'"), 2);
 await assert.rejects(escritasEquipe['video-problema-resolver'](db, moderador, { episodioId: 'chat-ep' }), e => e.status === 409);
});
test('denúncia vale em todo lugar, guarda o trecho e não aceita o que a pessoa não vê', async () => {
 const pedir = (u, alvoTipo, alvoId) => denunciar(db, u, { alvoTipo, alvoId, motivo: 'Spam ou golpe' });
 sqlite.prepare("insert into chat_mensagens(id,autor_id,corpo,criado_em) values('m1',?,'compre já',?)").run(bia.id, Date.now()); sqlite.prepare("insert into recados(id,alvo_id,autor_id,corpo,criado_em) values('r1',?,?,'recado chato',1)").run(ana.id, bia.id);
 await pedir(ana, 'chat', 'm1'); await pedir(ana, 'mural', 'r1'); await pedir(ana, 'perfil', bia.id);
 assert.equal(sqlite.prepare("select motivo from denuncias where alvo_tipo='chat'").get().motivo, 'Spam ou golpe · “compre já”');
 await assert.rejects(pedir(bia, 'chat', 'm1'), e => e.status === 404); await assert.rejects(pedir(ana, 'sala', 'm1'), e => e.status === 404); await assert.rejects(pedir(ana, 'segredo', 'm1'));
 assert.deepEqual((await leiturasEquipe.pessoas(db, moderador, new URLSearchParams({ filtro: 'denuncia' }))).pessoas.map(p => p.id), [bia.id]);
});
test('continuar: um por anime, pula para o próximo quando terminou e dá para tirar', async () => {
 sqlite.exec("insert into episodios(id,temporada_id,titulo_id,numero,titulo,duracao,video_url,publicado,criado_em,atualizado_em) values('ep2','chat-temp','1',2,'Dois',24,'x',1,1,1),('ep3','chat-temp','1',3,'Três',24,'x',0,1,1)");
 const parar = (id, s, em) => sqlite.prepare('insert or replace into progresso(usuario_id,titulo_id,segundos,atualizado_em) values(?,?,?,?)').run(ana.id, 'episodio:' + id, s, em), ler = async (q = vazio) => (await leituras.continuar(db, ana, q)).itens;
 parar('chat-ep', 600, 5); let [i] = await ler(); assert.equal(i.episodioId, 'chat-ep'); assert.equal(i.novo, false); assert.ok(Math.abs(i.parte - 600 / 1440) < .001);
 parar('chat-ep', 1430, 6); [i] = await ler(new URLSearchParams({ tituloId: '1' })); assert.equal(i.episodioId, 'ep2'); assert.equal(i.novo, true);
 parar('ep2', 1430, 7); assert.equal((await ler()).length, 0); parar('ep2', 90, 8); assert.equal((await ler()).length, 1);
 await escritas['continuar-tirar'](db, ana, { tituloId: '1' }); assert.equal((await ler()).length, 0); await assert.rejects(leituras.continuar(db, null, vazio), e => e.status === 401);
});
