import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { db, limpar, sqlite, usuario } from './chat-global-fixture.mjs';
const api = await import('./comunidade-api.ts'), { leituras: L, escritas: E } = api;
const { leiturasEquipe, exigirEscrita } = await import('./acesso-equipe.ts');
const { listarChatGlobal } = await import('./chat-global.ts'), { enviarChatGlobal } = await import('./chat-global-escrita.ts');
const { mutar, publicacoes } = await import('./yokira.ts'), { paginaNotificacoes, apagarNotificacoes, verNotificacoes } = await import('./notificacoes.ts');
const { listarAmizades } = await import('./social.ts'), { obterSala, obterSalas, mutarSala } = await import('./salas.ts');
const [admin, mod, ana, bia, caio] = [0, 1, 2, 3, 4].map(usuario), q = o => new URLSearchParams(o), n = (s, ...p) => sqlite.prepare(s).get(...p).n;
const amigos = (a, b) => sqlite.prepare("insert into amizades(usuario_a,usuario_b,solicitante_id,estado,criado_em,atualizado_em,ciclo) values(min(?,?),max(?,?),?,'aceita',1,1,?)").run(a.id, b.id, a.id, b.id, a.id, crypto.randomUUID());
const status = s => e => e.status === s, bloquear = (a, b) => sqlite.prepare('insert into bloqueios_sociais(autor_id,alvo_id,criado_em) values(?,?,1)').run(a.id, b.id);
beforeEach(() => { limpar(); sqlite.exec('delete from amizades;delete from bloqueios_sociais;delete from avisos;delete from reacoes;delete from mensagens_privadas;delete from presenca_viva;delete from denuncias;delete from respostas;delete from votos;delete from opcoes;delete from publicacoes;delete from chat_silenciados;delete from comentarios_episodio;delete from clube_mensagens;delete from clube_membros;delete from sala_mensagens;delete from sala_membros;delete from salas;delete from configuracoes;delete from aparelhos_aviso;update usuarios set xp=0;update perfis_sociais set mostrar_online=1'); });

test('privadas: só entre amigos, some para quem bloqueou, marca como lida e não vaza para terceiros nem para a equipe', async () => {
 await assert.rejects(E['privada-enviar'](db, ana, { para: bia.id, corpo: 'oi' }), status(403)); amigos(ana, bia);
 const { id } = await E['privada-enviar'](db, ana, { para: bia.id, corpo: 'segredo nosso' });
 assert.equal((await L.privadas(db, bia, q())).conversas[0].novas, 1); assert.equal((await L.pulso(db, bia, q())).privadas, 1);
 await assert.rejects(L.privada(db, null, q({ com: 'chat_pessoa_2' })), status(401));
 const c = await L.privada(db, bia, q({ com: 'chat_pessoa_2' })); assert.equal(c.mensagens[0].corpo, 'segredo nosso'); assert.equal(c.mensagens[0].minha, false);
 assert.equal((await L.pulso(db, bia, q())).privadas, 0);
 const depois = await L.privada(db, bia, q({ com: 'chat_pessoa_2' })); assert.equal((await L.privada(db, bia, q({ com: 'chat_pessoa_2', marca: depois.marca }))).igual, true);
 assert.equal((await L.privada(db, caio, q({ com: 'chat_pessoa_2' }))).mensagens.length, 0); assert.equal((await L.privada(db, ana, q({ com: 'chat_pessoa_3' }))).mensagens[0].lida, true);
 for (const quem of [admin, mod]) { assert.ok(!JSON.stringify(await leiturasEquipe.conversas(db, quem, q())).includes('segredo')); await assert.rejects(leiturasEquipe.conversa(db, quem, q({ lugar: 'privada', id })), status(404)); }
 await assert.rejects(mutar(db, caio, { acao: 'denunciar', alvoTipo: 'privada', alvoId: id, motivo: 'curioso' }), status(404));
 await mutar(db, bia, { acao: 'denunciar', alvoTipo: 'privada', alvoId: id, motivo: 'ofensa' }); await E['privada-enviar'](db, ana, { para: bia.id, corpo: 'outra' });
 const visto = JSON.stringify(await leiturasEquipe.conversas(db, mod, q({ denuncia: '1' }))); assert.ok(visto.includes('segredo')); assert.ok(!visto.includes('outra'));
 await assert.rejects(E['privada-apagar'](db, bia, { id }), status(404)); await E['privada-apagar'](db, ana, { id });
 bloquear(bia, ana); await assert.rejects(E['privada-enviar'](db, ana, { para: bia.id, corpo: 'oi' }), status(403)); await assert.rejects(L.privada(db, ana, q({ com: 'chat_pessoa_3' })), status(404));
});
test('chat: responder e mencionar avisam uma vez, respeitam bloqueio, e a citação com spoiler não mostra o texto', async () => {
 const { id } = await enviarChatGlobal(db, ana, { corpo: 'O final é triste', spoiler: true }); sqlite.exec('update chat_mensagens set criado_em=criado_em-5'); await enviarChatGlobal(db, bia, { corpo: 'Nossa @chat_pessoa_2 @chat_pessoa_4 @nao_existe', respostaId: id });
 const m = (await listarChatGlobal(db, ana)).mensagens; assert.equal(m[0].spoiler, true); assert.deepEqual({ ...m[1].resposta }, { id, nome: 'Pessoa 2', corpo: 'Spoiler', spoiler: true });
 assert.equal(n('select count(*) n from avisos where usuario_id=?', ana.id), 1); assert.equal(n('select count(*) n from avisos where usuario_id=?', caio.id), 1);
 bloquear(caio, bia); await enviarChatGlobal(db, bia, { corpo: '@chat_pessoa_4 de novo' }); assert.equal(n('select count(*) n from avisos where usuario_id=?', caio.id), 1);
});
test('chat: reação é uma por pessoa, muda a marca da conversa e página antiga continua de onde parou', async () => {
 const { id } = await enviarChatGlobal(db, ana, { corpo: 'oi' }), marca = (await listarChatGlobal(db, bia)).marca; assert.equal((await listarChatGlobal(db, bia, undefined, marca)).igual, true);
 await E['mensagem-reagir'](db, bia, { lugar: 'chat', id, tipo: 'fogo' }); await E['mensagem-reagir'](db, bia, { lugar: 'chat', id, tipo: 'amei' }); await E['mensagem-reagir'](db, caio, { lugar: 'chat', id, tipo: 'amei' });
 const p = await listarChatGlobal(db, bia, undefined, marca); assert.deepEqual(p.mensagens[0].reacoes.map(r => ({ ...r })), [{ tipo: 'amei', total: 2, minha: 1 }]);
 await assert.rejects(E['mensagem-reagir'](db, bia, { lugar: 'chat', id, tipo: 'x' })); await assert.rejects(E['mensagem-reagir'](db, bia, { lugar: 'chat', id: 'nada', tipo: 'amei' }), status(404)); await E['mensagem-reagir'](db, bia, { lugar: 'chat', id, tipo: null });
 const agora = Date.now(); for (let i = 0; i < 70; i++) sqlite.prepare('insert into chat_mensagens(id,autor_id,corpo,criado_em) values(?,?,?,?)').run(`v${i}`, bia.id, `n${i}`, agora - 1e6 + i);
 const a = await listarChatGlobal(db, ana); assert.equal(a.mensagens.length, 60); assert.equal(a.mais, true); const b = await listarChatGlobal(db, ana, undefined, '', a.mensagens[0].criadoEm); assert.equal(b.mensagens.length, 11); assert.equal(b.mais, false);
 assert.equal((await L.pulso(db, ana, q({ chat: String(agora - 2e6) }))).chat, 70); assert.equal((await L.pulso(db, null, q())).privadas, undefined);
});
test('fórum: avisa a resposta, só o autor edita e apaga, e o XP volta', async () => {
 const { id } = await mutar(db, ana, { acao: 'publicar', tipo: 'forum', titulo: 'Meu tópico', corpo: 'Primeiro texto' }); const r = await mutar(db, bia, { acao: 'responder', publicacaoId: id, corpo: 'Concordo', spoiler: true });
 assert.equal(n("select count(*) n from avisos where usuario_id=? and evento like 'resposta:%'", ana.id), 1); await mutar(db, ana, { acao: 'responder', publicacaoId: id, corpo: 'Valeu' }); assert.equal(n('select count(*) n from avisos'), 1);
 await assert.rejects(E['texto-editar'](db, bia, { alvo: 'publicacao', id, titulo: 'Troquei', corpo: 'hacker' }), status(404)); await E['texto-editar'](db, ana, { alvo: 'publicacao', id, titulo: 'Meu tópico 2', corpo: 'Texto novo' });
 const [p] = await publicacoes(db, ana.id, id); assert.equal(p.titulo, 'Meu tópico 2'); assert.ok(p.editadoEm); assert.equal(p.comentarios.find(c => c.id === r.id).spoiler, 1);
 assert.equal(n('select xp n from usuarios where id=?', bia.id), 2); await assert.rejects(E['texto-apagar'](db, ana, { alvo: 'resposta', id: r.id }), status(404)); await E['texto-apagar'](db, bia, { alvo: 'resposta', id: r.id }); assert.equal(n('select xp n from usuarios where id=?', bia.id), 0);
 await mutar(db, caio, { acao: 'denunciar', alvoTipo: 'publicacao', alvoId: id, motivo: 'ruim' }); await E['texto-apagar'](db, ana, { alvo: 'publicacao', id }); assert.equal(n('select oculto n from publicacoes where id=?', id), 1); assert.equal(n('select xp n from usuarios where id=?', ana.id), 0);
 for (let i = 0; i < 25; i++) sqlite.prepare("insert into publicacoes(id,autor_id,tipo,titulo,corpo,criado_em) values(?,?,'forum','tit','c',?)").run(`p${i}`, bia.id, 100 + i); const l = await L.forum(db, null, q({ antes: '1000' })); assert.deepEqual([l.publicacoes.length, l.mais], [20, true]);
});
test('silêncio e palavras barradas valem em todo lugar público', async () => {
 await E.clube(db, ana, { operacao: 'entrar', tituloId: '1' }); sqlite.prepare('insert into chat_silenciados values(?,?)').run(ana.id, Date.now() + 1e6);
 for (const f of [() => E.clube(db, ana, { operacao: 'mensagem', tituloId: '1', corpo: 'oi' }), () => E['comentar-episodio'](db, ana, { episodioId: 'chat-ep', corpo: 'oi', spoiler: false }), () => E.recado(db, ana, { alvoId: ana.id, corpo: 'oi' }), () => mutar(db, ana, { acao: 'publicar', tipo: 'forum', titulo: 'Título', corpo: 'texto' }), () => enviarChatGlobal(db, ana, { corpo: 'oi' })]) await assert.rejects(f(), status(403));
 sqlite.exec('delete from chat_silenciados'); sqlite.prepare("insert into configuracoes(chave,valor,atualizado_em) values('chat',?,1)").run(JSON.stringify({ duracaoHoras: 24, lento: 0, fechado: false, aviso: '', palavras: ['feião'] }));
 await assert.rejects(E.clube(db, ana, { operacao: 'mensagem', tituloId: '1', corpo: 'seu FEIAO' }), /palavra/); await E.clube(db, ana, { operacao: 'mensagem', tituloId: '1', corpo: 'bonito', spoiler: true });
 const c = await L.clube(db, ana, q({ id: '1' })); assert.equal(c.mensagens[0].spoiler, true); assert.equal(c.ranking.length, 1); assert.equal((await L.clube(db, ana, q({ id: '1', marca: c.marca }))).igual, true); assert.equal((await L.clube(db, ana, q({ id: '1', leve: '1' }))).ranking, undefined);
});
test('comentários: resposta entra na conversa, avisa o autor e a página não corta respostas', async () => {
 await E['comentar-episodio'](db, ana, { episodioId: 'chat-ep', corpo: 'raiz', spoiler: false }); const raiz = (await L['comentarios-episodio'](db, bia, q({ episodioId: 'chat-ep' }))).comentarios[0];
 await E['comentar-episodio'](db, bia, { episodioId: 'chat-ep', corpo: 'filha', spoiler: false, respostaId: raiz.id }); const filha = (await L['comentarios-episodio'](db, bia, q({ episodioId: 'chat-ep' }))).comentarios.find(c => c.corpo === 'filha');
 await E['comentar-episodio'](db, caio, { episodioId: 'chat-ep', corpo: 'neta', spoiler: false, respostaId: filha.id }); assert.equal(n("select count(*) n from comentarios_episodio where resposta_id=?", raiz.id), 2); assert.equal(n('select count(*) n from avisos where usuario_id=?', ana.id), 1); assert.equal(n('select count(*) n from avisos where usuario_id=?', bia.id), 1);
 for (let i = 0; i < 24; i++) sqlite.prepare("insert into comentarios_episodio(id,episodio_id,autor_id,corpo,criado_em) values(?,'chat-ep',?,'x',?)").run(`c${i}`, caio.id, 100 + i);
 const p = await L['comentarios-episodio'](db, ana, q({ episodioId: 'chat-ep' })); assert.deepEqual([p.total, p.mais, p.comentarios.length], [27, true, 22]);
 const r = await L['comentarios-episodio'](db, ana, q({ episodioId: 'chat-ep', antes: '105' })); assert.deepEqual([r.mais, r.comentarios.length], [false, 5]); await E['apagar-comentario'](db, ana, { id: raiz.id }); assert.equal(n("select count(*) n from comentarios_episodio where corpo in ('filha','neta')"), 0);
});
test('sino: vem por página, conta tudo, apaga lidas e não ressuscita nada', async () => {
 for (let i = 0; i < 80; i++) sqlite.prepare("insert into avisos(id,usuario_id,evento,titulo,descricao,destino,criado_em) values(?,?,?,'t','d','/?p=chat',?)").run(i.toString(16).padStart(32, '0'), caio.id, `apoio:${i}`, 1000 + i);
 const p = await paginaNotificacoes(db, caio, true); assert.deepEqual([p.mais, p.naoLidas >= 80, p.notificacoes.length >= 60], [true, true, true]); assert.equal(p.notificacoes.find(x => x.tipo === 'aviso').origem, 'apoio');
 const velho = Math.min(...p.notificacoes.filter(x => x.tipo === 'aviso').map(x => x.criadoEm)), r = await paginaNotificacoes(db, caio, true, velho); assert.equal(r.notificacoes.length, 80 - p.notificacoes.filter(x => x.tipo === 'aviso').length); assert.equal(r.mais, false);
 await verNotificacoes(db, caio, { ids: ['0'.repeat(32)], ler: true }); await apagarNotificacoes(db, caio, { lidas: true }); await apagarNotificacoes(db, ana, { id: '1'.padStart(32, '0') }); assert.equal(n('select count(*) n from avisos where apagada=0'), 79);
 await apagarNotificacoes(db, caio, { id: '1'.padStart(32, '0') }); assert.equal(n('select count(*) n from avisos where apagada=0'), 78); assert.equal(n('select count(*) n from avisos'), 80); await assert.rejects(apagarNotificacoes(db, caio, {}));
 const id = i => i.toString(16).padStart(32, '0'); await assert.rejects(apagarNotificacoes(db, caio, { ids: [] })); await assert.rejects(apagarNotificacoes(db, caio, { ids: ["x' or 1=1"] }));
 await apagarNotificacoes(db, ana, { ids: [id(5)] }); await apagarNotificacoes(db, ana, { todas: true }); assert.equal(n('select count(*) n from avisos where apagada=0'), 78);
 await apagarNotificacoes(db, caio, { ids: [id(5), id(6), id(7)] }); assert.equal(n('select count(*) n from avisos where apagada=0'), 75);
 sqlite.prepare('update usuarios set xp=9800 where id=?').run(caio.id);
 for (let i = 0; i < 9; i++) sqlite.prepare("insert into notificacoes(id,usuario_id,evento,tipo,titulo,descricao,destino,criado_em,celebrada_em) values(?,?,?,'nivel',?,'d','/?p=perfil',?,1)").run(`c${i}`.padStart(32, '0'), caio.id, `nivel:9${i}`, `Nível 9${i} alcançado`, i);
 const antes = (await paginaNotificacoes(db, caio, true)).naoLidas; await apagarNotificacoes(db, caio, { niveis: true }); assert.equal((await paginaNotificacoes(db, caio, true)).naoLidas, antes - 1);
 await apagarNotificacoes(db, caio, { todas: true }); const vazio = await paginaNotificacoes(db, caio, true); assert.equal(vazio.notificacoes.filter(x => x.tipo === 'aviso').length, 0); assert.equal(n('select count(*) n from avisos where lida_em is null'), 0);
});
test('online: só amigos veem, e dá para esconder', async () => {
 amigos(ana, bia); await L.pulso(db, bia, q()); let p = await listarAmizades(db, ana); assert.equal(p.amigos[0].online, true); assert.equal(p.mostroOnline, true);
 await E['online-mostrar'](db, bia, { ativo: false }); p = await listarAmizades(db, ana); assert.equal(p.amigos[0].online, undefined); assert.equal((await listarAmizades(db, bia)).mostroOnline, false);
});
test('sala: fechar a aba libera a vaga; quem volta entra de novo se ainda couber', async () => {
 const { salaId, convite } = await mutarSala(db, ana, { acao: 'sala-criar', tituloId: '1', episodioId: 'chat-ep', modo: 'dupla' }); await mutarSala(db, bia, { acao: 'sala-entrar', convite }); await assert.rejects(mutarSala(db, caio, { acao: 'sala-entrar', convite }));
 await mutarSala(db, bia, { acao: 'sala-ausente', salaId }); assert.equal((await obterSala(db, ana, salaId)).participantes, 1); assert.equal((await obterSala(db, bia, salaId)).id, salaId); assert.equal((await obterSala(db, ana, salaId)).participantes, 2);
 await mutarSala(db, bia, { acao: 'sala-ausente', salaId }); await mutarSala(db, caio, { acao: 'sala-entrar', convite }); await assert.rejects(obterSala(db, bia, salaId), /vaga foi ocupada/); assert.equal((await obterSalas(db, ana)).salas[0].participantes, 2);
 await mutarSala(db, caio, { acao: 'sala-mensagem', salaId, corpo: 'ops' }); const [m] = (await obterSala(db, ana, salaId)).mensagens; await assert.rejects(mutarSala(db, ana, { acao: 'sala-apagar-mensagem', salaId, id: m.id }), status(404)); await mutarSala(db, caio, { acao: 'sala-apagar-mensagem', salaId, id: m.id }); assert.equal((await obterSala(db, ana, salaId)).mensagens.length, 0);
});
test('aparelho: só aceita os serviços dos navegadores e o texto do aviso é só da própria pessoa', async () => {
 for (const endereco of ['http://fcm.googleapis.com/fcm/send/abcdefgh', 'https://evil.test/fcm.googleapis.com/abc', 'https://fcm.googleapis.com.evil.test/abcdef', 'https://169.254.169.254/latest/meta-data', 'https://fcm.googleapis.com:8443/fcm/send/abc']) await assert.rejects(E['aparelho-ligar'](db, ana, { endereco }), /não aceita/);
 for (let i = 0; i < 7; i++) await E['aparelho-ligar'](db, ana, { endereco: `https://fcm.googleapis.com/fcm/send/abcdef${i}` }); assert.equal(n('select count(*) n from aparelhos_aviso'), 5);
 amigos(ana, bia); await E['privada-enviar'](db, bia, { para: ana.id, corpo: 'oi' }); assert.deepEqual({ ...(await L['aparelho-aviso'](db, ana, q())).aviso }, { titulo: 'Pessoa 3', corpo: 'Mandou uma mensagem para você.', destino: '/?p=chat&com=chat_pessoa_3' }); assert.equal((await L['aparelho-aviso'](db, caio, q())).aviso, null); assert.equal((await L['aparelho-chave'](db, null, q())).chave, null);
});
test('a rota aceita as ações novas, inclusive as da sala', () => {
 for (const acao of ['sala-ausente', 'sala-apagar-mensagem', 'mensagem-reagir', 'privada-enviar', 'privada-apagar', 'online-mostrar', 'texto-editar', 'texto-apagar', 'aparelho-ligar', 'aparelho-desligar', 'notificacoes-apagar']) assert.doesNotThrow(() => exigirEscrita(ana, acao), acao);
 assert.throws(() => exigirEscrita(ana, 'nao-existe'));
});

test('borda: a mesma em amigos, mural e chat, e a do plano some quando ele acaba', async () => {
 amigos(ana, bia); sqlite.prepare("update perfis_sociais set visual=json_set(coalesce(nullif(visual,''),'{}'),'$.moldura','yokira') where usuario_id=?").run(bia.id);
 const vista = async () => (await listarAmizades(db, ana)).amigos.find(p => p.id === bia.id); assert.equal((await vista()).moldura, 'essencial');
 sqlite.prepare("insert or replace into apoiadores(usuario_id,plano,ate,desde) values(?,'yokira',0,1)").run(bia.id);
 let p = await vista(); assert.deepEqual([p.moldura, p.premium, typeof p.progresso, 'borda' in p], ['yokira', true, 'number', false]);
 const { conversas } = await L.privadas(db, ana, q()); const c = conversas.find(x => x.autor.id === bia.id); assert.deepEqual([c.autor.moldura, c.autor.premium, c.autor.progresso], ['yokira', true, p.progresso]);
 sqlite.prepare('update apoiadores set ate=1000 where usuario_id=?').run(bia.id); p = await vista(); assert.deepEqual([p.moldura, p.premium], ['essencial', undefined]);
});
test('borda: lida igual como texto ou já aberta pelo banco', async () => {
 const { lerBorda } = await import('./borda.ts'); const b = { m: 'jade', x: 85, p: null };
 assert.deepEqual(lerBorda(b), lerBorda(JSON.stringify(b))); assert.equal(lerBorda(b).moldura, 'jade'); assert.deepEqual(lerBorda(null), {});
});
