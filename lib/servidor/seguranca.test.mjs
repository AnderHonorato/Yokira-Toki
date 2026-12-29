import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { sqlite, db, usuario, limpar } from './chat-global-fixture.mjs';

const { listarChatGlobal } = await import('./chat-global.ts');
const { enviarChatGlobal } = await import('./chat-global-escrita.ts');
const { comandarChat, lerPainelChat } = await import('./chat-regras.ts');
const { lerTierLists, lerTierList, mudarTierList } = await import('./tier-lists.ts');
const { excluirConta } = await import('./excluir-conta.ts');
const { registrarFalhaSite, listarFalhasSite } = await import('./falhas-site.ts');
const { enviarImagemComunidade, obterImagemComunidade } = await import('./imagens-comunidade.ts');
const { validarBytesImagem } = await import('./imagens-comunidade-validacao.ts');
const { guardarIdade, configurarIdade } = await import('./idade.ts');
const { obterAcervo } = await import('./catalogo-administrativo.ts');
const HORA = 3600000, admin = usuario(0), moderador = usuario(1);
const enviar = (i, corpo = 'Oi, gente!') => enviarChatGlobal(db, usuario(i), { corpo });
const textos = async () => (await listarChatGlobal(db, null)).mensagens.map(m => m.corpo);
const regras = extra => comandarChat(db, admin, { comando: 'configurar', duracaoHoras: 24, lento: 0, fechado: false, aviso: '', palavras: '', ...extra });
const pequeno = Uint8Array.from(Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'));
beforeEach(() => { limpar(); sqlite.exec('delete from configuracoes; delete from chat_silenciados; delete from chat_contagem'); });

test('mensagem some 24 h depois do próprio envio, uma a uma, e a contagem de conquistas fica', async () => {
 const a = await enviar(2, 'primeira'), b = await enviar(3, 'segunda'), agora = Date.now();
 const mover = (id, horas) => sqlite.prepare('update chat_mensagens set criado_em=? where id=?').run(agora - horas * HORA, id);
 mover(a.id, 24.01); mover(b.id, 23.9);
 assert.deepEqual(await textos(), ['segunda']);
 assert.equal(sqlite.prepare('select count(*) n from chat_mensagens').get().n, 1);
 assert.equal(sqlite.prepare('select total from chat_contagem where usuario_id=?').get(usuario(2).id).total, 1);
 await regras({ duracaoHoras: 72 }); mover(b.id, 71); assert.equal((await textos()).length, 1); mover(b.id, 73); assert.equal((await textos()).length, 0);
 await enviar(4); sqlite.exec('update chat_mensagens set criado_em=5'); await regras({ duracaoHoras: 0 }); assert.equal((await textos()).length, 1);
 await assert.rejects(regras({ duracaoHoras: 5 }));
});
test('moderação da conversa: fechar, modo lento, palavras, silenciar, apagar e limites de cargo', async () => {
 await regras({ fechado: true }); await assert.rejects(enviar(5), e => e.status === 403); await enviar(0, 'equipe fala');
 await regras({ lento: 30 }); await enviar(5); await assert.rejects(enviar(5, 'de novo'), e => e.status === 429);
 await regras({ palavras: 'Feitiço, x' }); await assert.rejects(enviar(6, 'um FEITICO aqui'));
 await comandarChat(db, moderador, { comando: 'silenciar', alvoId: usuario(6).id, minutos: 10 }); await assert.rejects(enviar(6), e => e.status === 403);
 assert.equal((await lerPainelChat(db, moderador)).silenciados.length, 1);
 await comandarChat(db, moderador, { comando: 'silenciar', alvoId: usuario(6).id, minutos: 0 }); const m = await enviar(6, 'voltei');
 await assert.rejects(comandarChat(db, usuario(7), { comando: 'apagar', id: m.id }), e => e.status === 403);
 await assert.rejects(comandarChat(db, moderador, { comando: 'silenciar', alvoId: admin.id, minutos: 5 }), e => e.status === 403);
 await assert.rejects(comandarChat(db, moderador, { comando: 'limpar' }), e => e.status === 403);
 await comandarChat(db, moderador, { comando: 'apagar', id: m.id }); assert.ok(!(await textos()).includes('voltei'));
 await comandarChat(db, admin, { comando: 'limpar' }); assert.equal((await textos()).length, 0);
 assert.ok(!('palavras' in (await listarChatGlobal(db, null)).regras));
});
test('tier list: guarda ordem, descarta repetido, respeita dono e privacidade', async () => {
 const ids = (await obterAcervo(db)).catalogo.slice(0, 3).map(t => t.id), dono = usuario(8), outro = usuario(9), busca = o => new URLSearchParams(o);
 const faixas = [{ nome: 'S', cor: '#ff7d8d', itens: [ids[1], ids[0], ids[1], 'nao-existe'] }, { nome: 'A', cor: 'red', itens: [ids[2]] }];
 const { id } = await mudarTierList(db, dono, { op: 'salvar', nome: 'Os melhores', faixas, destaque: true });
 const [l] = (await lerTierLists(db, dono, busca({}))).listas;
 assert.deepEqual(l.faixas.map(f => f.itens), [[ids[1], ids[0]], [ids[2]]]); assert.equal(l.faixas[1].cor, '#ffb066'); assert.equal(l.destaque, true);
 await assert.rejects(mudarTierList(db, outro, { op: 'excluir', id }), e => e.status === 404);
 await mudarTierList(db, dono, { op: 'salvar', id, nome: 'Só minha', faixas, publica: false });
 await assert.rejects(lerTierList(db, outro, busca({ id })), e => e.status === 404); assert.equal((await lerTierList(db, dono, busca({ id }))).lista.nome, 'Só minha');
 for (let i = 0; i < 9; i++) await mudarTierList(db, dono, { op: 'salvar', nome: 'L' + i, faixas });
 await assert.rejects(mudarTierList(db, dono, { op: 'salvar', nome: 'demais', faixas }), e => e.status === 409);
 await mudarTierList(db, dono, { op: 'excluir', id });
});
test('imagem sem R2 vai e volta igual pelo banco; GIF cortado não passa', async () => {
 assert.deepEqual(validarBytesImagem(pequeno, 'image/gif'), { largura: 1, altura: 1 });
 assert.throws(() => validarBytesImagem(pequeno.slice(0, -4), 'image/gif')); assert.throws(() => validarBytesImagem(Uint8Array.from([...pequeno, 1]), 'image/gif'));
 // Um comentário grande dentro do GIF força mais de um pedaço no banco.
 const bloco = Buffer.concat([Buffer.from([255]), Buffer.alloc(255, 65)]), grande = Buffer.concat([pequeno.slice(0, -1), Buffer.from([0x21, 0xfe]), ...Array(4000).fill(bloco), Buffer.from([0, 0x3b])]);
 const pedir = () => new Request('https://yokira.test/api/comunidade/imagens', { method: 'POST', duplex: 'half', headers: { origin: 'https://yokira.test', 'content-type': 'image/gif', 'x-finalidade': 'avatar', 'x-tamanho-arquivo': String(grande.length) }, body: grande });
 const r = await enviarImagemComunidade(db, usuario(10), undefined, pedir());
 assert.ok(sqlite.prepare('select count(*) n from imagem_partes where imagem_id=?').get(r.id).n > 1);
 const volta = await obterImagemComunidade(db, undefined, new Request('https://yokira.test' + r.url), r.id, usuario(10));
 assert.equal(volta.headers.get('content-type'), 'image/gif'); assert.ok(Buffer.from(await volta.arrayBuffer()).equals(grande));
 sqlite.prepare('update chat_imagens set criado_em=1 where id=?').run(r.id); await enviarImagemComunidade(db, usuario(10), undefined, pedir());
 assert.equal(sqlite.prepare('select count(*) n from chat_imagens where usuario_id=?').get(usuario(10).id).n, 1);
});
test('idade: regra no chat barra quem não verificou e limita tentativas', async () => {
 await assert.rejects(configurarIdade(db, usuario(11), { chat: true })); await configurarIdade(db, admin, { chat: true });
 await assert.rejects(enviar(11), e => e.status === 403); await guardarIdade(db, usuario(11), { adulto: true }); await enviar(11);
 for (let i = 0; i < 5; i++) await guardarIdade(db, usuario(12), { adulto: false });
 await assert.rejects(guardarIdade(db, usuario(12), { adulto: true }), e => e.status === 429);
});
test('falhas do site aceitam só códigos conhecidos', async () => {
 await assert.rejects(registrarFalhaSite(db, { codigo: 'QUALQUER-99' })); await registrarFalhaSite(db, { codigo: 'ACERVO-01', detalhe: 'teste' });
 assert.equal((await listarFalhasSite(db))[0].codigo, 'ACERVO-01');
});
test('excluir conta exige a frase, poupa administradores e não deixa nada para trás', async () => {
 const u = usuario(13), id = u.id;
 await enviar(13); await mudarTierList(db, u, { op: 'salvar', nome: 'x', faixas: [{ nome: 'S', itens: [(await obterAcervo(db)).catalogo[0].id] }, { nome: 'A', itens: [] }] });
 sqlite.prepare("insert into publicacoes(id,autor_id,tipo,titulo,corpo,criado_em) values('pub-x',?,'topico','t','c',1)").run(id);
 sqlite.prepare("insert into respostas(id,publicacao_id,autor_id,corpo,criado_em) values('res-x','pub-x',?,'c',1)").run(usuario(14).id);
 sqlite.prepare("insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) values('mod-x',?,'a','b','c','motivo',1)").run(id);
 await assert.rejects(excluirConta(db, u, { frase: 'sim' })); await assert.rejects(excluirConta(db, admin, { frase: 'EXCLUIR MINHA CONTA' }), e => e.status === 403);
 await excluirConta(db, u, { frase: 'excluir minha conta' });
 for (const { name } of sqlite.prepare("select name from sqlite_master where type='table'").all())
  for (const fk of sqlite.prepare(`pragma foreign_key_list(${name})`).all().filter(f => f.table === 'usuarios'))
   assert.equal(sqlite.prepare(`select count(*) n from ${name} where ${fk.from}=?`).get(id).n, 0, `${name}.${fk.from}`);
 assert.equal(sqlite.prepare('select count(*) n from usuarios where id=?').get(id).n, 0); assert.ok(sqlite.prepare('select 1 from usuarios where id=?').get(usuario(14).id));
});
