import assert from 'node:assert/strict';
import { beforeEach, test, mock } from 'node:test';
import { sqlite, db, usuario } from './chat-global-fixture.mjs';

const { leituras, escritas, leiturasEquipe, escritasEquipe } = await import('./eventos-comunidade.ts');
const regras = await import('../eventos-comunidade.ts');
const { obterAcervo } = await import('./catalogo-administrativo.ts');
const { mudarTierList } = await import('./tier-lists.ts');
const { gravarConfiguracao } = await import('./configuracoes.ts');
const { loteAtomico } = await import('./permissoes.ts');
const DIA = 86400000, admin = usuario(0), moderador = usuario(1), membro = usuario(2);
const titulos = (await obterAcervo(db)).catalogo, ids = titulos.map(t => t.id);
const um = (q, ...p) => sqlite.prepare(q).get(...p), n = (tabela, onde = '1=1') => um(`select count(*) n from ${tabela} where ${onde}`).n;
const ler = (acao, u = null, p = {}) => leituras[acao](db, u, new URLSearchParams(p));
const pedir = (i, nome) => escritas['pedir-anime'](db, usuario(i), { nome });
const status = s => e => e.status === s;
const em = data => mock.timers.setTime(Date.parse(data));
mock.timers.enable({ apis: ['Date'] });
beforeEach(() => { em('2026-06-03T15:00:00Z'); sqlite.exec("delete from pedidos_anime; delete from pedidos_votos; delete from semana_votos; delete from mata_votos; delete from mata_matas; delete from avisos; delete from limites; delete from configuracoes; delete from tier_lists; delete from lista; delete from favoritos; delete from registros_moderacao; delete from catalogo_disponibilidade"); });

test('chave da equipe: papel conferido no banco, não só no objeto da sessão', async () => {
 const falso = { ...membro, papel: 'administrador' };
 for (const u of [membro, falso, null]) for (const f of Object.values(leiturasEquipe)) await assert.rejects(f(db, u, new URLSearchParams()), status(403));
 for (const u of [membro, falso]) for (const f of Object.values(escritasEquipe)) await assert.rejects(f(db, u, { id: 'x' }), status(403));
 await assert.rejects(leiturasEquipe['mata-equipe'](db, moderador, new URLSearchParams()), status(403));
 await assert.rejects(leiturasEquipe['semana-equipe'](db, moderador, new URLSearchParams()), status(403));
 await assert.rejects(escritasEquipe['semana-concorrentes'](db, moderador, { semana: '2026-06-01', titulos: [] }), status(403));
 await assert.rejects(escritasEquipe['mata-montar'](db, moderador, { op: 'renomear', mes: '2026-06', nome: 'x' }), status(403));
 await leiturasEquipe['pedidos-equipe'](db, moderador, new URLSearchParams());
});
test('pedidos iguais viram um só, com votos e limite por pessoa', async () => {
 await pedir(2, 'Dr. Stône!'); const r = await pedir(3, '  dr   STONE '); assert.equal(r.novo, false); await pedir(3, 'Dr Stone');
 let p = await ler('pedidos', usuario(3)); assert.equal(p.pedidos.length, 1); assert.deepEqual([p.pedidos[0].votos, p.pedidos[0].meu], [2, true]);
 assert.ok(!JSON.stringify(p).includes('chat-u')); assert.equal((await ler('pedidos')).pedidos[0].meu, false);
 assert.deepEqual(await pedir(4, titulos[0].nome.toUpperCase()), { ok: true, tituloId: ids[0] });
 await pedir(2, 'Outro'); await pedir(2, 'Mais um'); await assert.rejects(pedir(2, 'Quarto'), status(429));
 await assert.rejects(pedir(5, '!!!')); await assert.rejects(pedir(5, 'veja www.site.com')); await assert.rejects(pedir(5, 'a@b.com')); await assert.rejects(pedir(5, 'x'.repeat(81)));
 await loteAtomico(db, [gravarConfiguracao('chat', { palavras: ['ass'] })]); await pedir(5, 'Assassination Classroom'); await assert.rejects(pedir(5, 'big ass'));
 await escritas['pedido-votar'](db, usuario(3), { id: r.id, votar: false }); p = await ler('pedidos', usuario(3)); assert.equal(p.pedidos.find(x => x.id === r.id).votos, 1);
});
test('limite de votos em pedidos abertos', async () => {
 for (let i = 0; i < 31; i++) sqlite.prepare("insert into pedidos_anime(id,nome,chave,criado_em,atualizado_em) values(?,?,?,1,1)").run('p' + i, 'P' + i, 'p' + i);
 for (let i = 0; i < 30; i++) await escritas['pedido-votar'](db, membro, { id: 'p' + i });
 await assert.rejects(escritas['pedido-votar'](db, membro, { id: 'p30' }), status(409)); await escritas['pedido-votar'](db, membro, { id: 'p3' }); assert.equal(n('pedidos_votos'), 30);
});
test('atender, recusar, juntar e excluir avisam quem votou e ficam registrados', async () => {
 const responder = (d, u = moderador) => escritasEquipe['pedido-responder'](db, u, d);
 const a = (await pedir(2, 'Alfa')).id; await pedir(3, 'Alfa'); const b = (await pedir(4, 'Alfa: a série')).id; await pedir(3, 'Alfa a serie');
 await assert.rejects(responder({ op: 'juntar', id: b, destinoId: b })); await responder({ op: 'juntar', id: b, destinoId: a });
 assert.equal((await ler('pedidos')).pedidos[0].votos, 3); assert.equal(n('pedidos_votos', `pedido_id='${b}'`), 0);
 assert.equal((await pedir(5, 'alfa a série')).id, a, 'pedir o nome juntado cai no pedido certo');
 await assert.rejects(responder({ op: 'atender', id: a, tituloId: 'nada' }), status(404));
 await responder({ op: 'atender', id: a, tituloId: ids[1] }); await assert.rejects(responder({ op: 'recusar', id: a, resposta: 'tarde' }), status(409));
 assert.equal(n('avisos'), 4); const aviso = um('select * from avisos limit 1'); assert.equal(aviso.destino, `/?p=titulo&id=${ids[1]}`); assert.equal(aviso.autor_id, null);
 assert.equal((await pedir(6, 'Alfa')).tituloId, ids[1]); assert.equal((await ler('pedidos')).atendidos[0].tituloId, ids[1]);
 const c = (await pedir(7, 'Beta')).id; await responder({ op: 'recusar', id: c, resposta: 'Ainda sem licença.' }); assert.equal(um("select descricao from avisos where usuario_id='chat-u7'").descricao, 'Ainda sem licença.');
 await assert.rejects(pedir(8, 'beta'), e => e.status === 409 && e.message.includes('licença'));
 await responder({ op: 'reabrir', id: c }); await pedir(8, 'beta'); await responder({ op: 'excluir', id: c }); await responder({ op: 'excluir', id: a });
 assert.equal(n('pedidos_anime'), 0); assert.equal(n('pedidos_votos'), 0); assert.equal(n('registros_moderacao'), 6);
 const e = (await pedir(9, 'Gama')).id; sqlite.prepare("update usuarios set papel='membro' where id=?").run(moderador.id);
 await assert.rejects(responder({ op: 'excluir', id: e }), status(403)); sqlite.prepare("update usuarios set papel='moderador' where id=?").run(moderador.id);
 const equipe = await leiturasEquipe['pedidos-equipe'](db, moderador, new URLSearchParams({ busca: 'GÁMA' })); assert.equal(equipe.pedidos[0].autor.nome, 'Pessoa 9'); assert.equal(equipe.totais.aberto, 1);
});
test('semana vira na segunda de Brasília; um voto por pessoa, que pode trocar', async () => {
 const votar = (i, t) => escritas['semana-votar'](db, usuario(i), { tituloId: t });
 em('2026-06-08T02:59:00Z'); await votar(2, ids[0]); await votar(2, ids[1]); await votar(3, ids[2]); await votar(4, ids[2]);
 let s = await ler('anime-semana', membro); assert.equal(s.meu, ids[1]); assert.deepEqual({ ...s.parcial[0] }, { tituloId: ids[2], total: 2 }); assert.equal(s.votos, 3); assert.equal(s.campeao, null);
 em('2026-06-08T03:00:00Z'); s = await ler('anime-semana', membro); assert.equal(s.votos, 0); assert.equal(s.meu, null); assert.equal(s.campeao.tituloId, ids[2]);
 sqlite.prepare('insert into catalogo_disponibilidade(titulo_id,oculto) values(?,1)').run(ids[2]); assert.equal((await ler('anime-semana')).campeao.tituloId, ids[1]); await assert.rejects(votar(5, ids[2]), status(404));
});
test('empate da semana fica com quem chegou primeiro; equipe escolhe concorrentes', async () => {
 const votar = (i, t) => escritas['semana-votar'](db, usuario(i), { tituloId: t }), escolher = (semana, titulos) => escritasEquipe['semana-concorrentes'](db, admin, { semana, titulos });
 await votar(2, ids[5]); mock.timers.tick(1000); await votar(3, ids[4]); assert.equal((await ler('anime-semana')).parcial[0].tituloId, ids[5]);
 await escolher('2026-06-01', [ids[4], ids[6]]); const s = await ler('anime-semana', membro); assert.deepEqual(s.concorrentes, [ids[4], ids[6]]); assert.equal(s.meu, null); assert.equal(s.votos, 1);
 await assert.rejects(votar(2, ids[5]), status(409)); await votar(2, ids[6]);
 await assert.rejects(escolher('2026-06-01', [ids[1]])); await assert.rejects(escolher('2026-06-01', [ids[1], ids[1]])); await assert.rejects(escolher('2026-05-25', []));
 await escolher('2026-06-08', [ids[1], ids[2]]); const e = await leiturasEquipe['semana-equipe'](db, admin, new URLSearchParams()); assert.equal(e.concorrentes['2026-06-08'].length, 2); assert.equal(e.concorrentes['2026-06-01'].length, 2);
 await escolher('2026-06-01', []); assert.equal((await ler('anime-semana')).concorrentes, null);
});
test('prazos cabem no mês, em dias inteiros, inclusive para chave criada tarde', () => {
 for (const chave of ['2026-02', '2028-02', '2026-04', '2026-12']) for (const rodadas of [3, 4]) { const mes = regras.mesPor(chave), dias = Math.round((mes.fim - mes.inicio) / DIA);
  for (let d = 0; d < dias; d++) { const j = regras.janelasDaChave(mes, mes.inicio + d * DIA + 5000, rodadas); if (dias - d < rodadas) { assert.equal(j, null); continue; }
   assert.equal(j.length, rodadas); assert.ok(j[0].inicio >= mes.inicio && j.at(-1).fim <= mes.fim); j.forEach((x, i) => { assert.ok(x.fim - x.inicio >= DIA); if (i) assert.equal(x.inicio, j[i - 1].fim); }); } }
 assert.deepEqual(regras.ordemDaChave(8), [0, 7, 3, 4, 1, 6, 2, 5]); assert.equal(regras.mesDe(Date.parse('2027-01-01T02:59:00Z')).chave, '2026-12');
});
test('chave nasce uma vez só, com os mais queridos, e só no que está visível', async () => {
 for (const i of [2, 3, 4]) sqlite.prepare("insert into favoritos(usuario_id,titulo_id,criado_em) values(?,?,1)").run(usuario(i).id, ids[9]);
 sqlite.prepare('insert into catalogo_disponibilidade(titulo_id,oculto) values(?,1)').run(ids[0]);
 const [x, y] = await Promise.all([ler('mata-mata'), ler('mata-mata')]); assert.deepEqual(x.chave, y.chave); assert.equal(n('mata_matas'), 1);
 const lista = JSON.parse(um('select participantes p from mata_matas').p); assert.equal(lista.length, 16); assert.equal(lista[0], ids[9]); assert.ok(!lista.includes(ids[0]));
 em('2026-06-30T15:00:00Z'); sqlite.exec('delete from mata_matas'); assert.equal((await ler('mata-mata')).chave, null);
});
test('mata-mata completo: voto por confronto, parcial escondida, empate pelo número e campeão guardado', async () => {
 const chave = ids.slice(0, 8), montar = d => escritasEquipe['mata-montar'](db, admin, { op: 'montar', mes: '2026-06', nome: 'Copa', participantes: chave, ...d });
 const votar = (i, rodada, confronto, t) => escritas['mata-votar'](db, usuario(i), { rodada, confronto, tituloId: t });
 em('2026-06-01T12:00:00Z'); await assert.rejects(montar({ participantes: ids.slice(0, 9) })); await assert.rejects(montar({ participantes: [...ids.slice(0, 7), ids[0]] })); await montar();
 await votar(2, 1, 0, ids[7]); await assert.rejects(votar(2, 1, 0, ids[1]), status(409)); await assert.rejects(votar(2, 2, 0, ids[0]), status(409));
 let m = await ler('mata-mata', usuario(2)); assert.equal(m.chave.rodadas[0].confrontos[0].votosB, 1); assert.equal((await ler('mata-mata')).chave.rodadas[0].confrontos[0].votosB, null); assert.equal(m.chave.rodadas[1].confrontos[0].a, null);
 await votar(2, 1, 0, ids[0]); await votar(3, 1, 0, ids[7]); assert.equal(n('mata_votos'), 2);
 await assert.rejects(montar({ participantes: ids.slice(8, 16) }), status(409)); assert.equal(n('mata_votos'), 2);
 em('2026-06-09T03:00:00Z'); m = await ler('mata-mata'); assert.equal(m.chave.aberta, 2); assert.deepEqual(m.chave.rodadas[0].confrontos.map(c => c.vencedor), [ids[0], ids[3], ids[1], ids[2]]);
 await assert.rejects(votar(4, 1, 0, ids[7]), status(409)); await votar(4, 2, 0, ids[3]);
 em('2026-06-20T12:00:00Z'); await votar(5, 3, 0, ids[3]); em('2026-06-25T03:00:00Z'); m = await ler('mata-mata'); assert.equal(m.chave.campeao, ids[3]); assert.equal(m.chave.aberta, null); assert.equal(m.historico[0].campeaoId, ids[3]);
 assert.equal(um('select sum(xp) x from usuarios').x, 0);
 em('2026-07-02T12:00:00Z'); assert.equal((await ler('mata-mata')).historico[0].rotulo, 'Junho de 2026');
});
test('campeão é guardado mesmo se ninguém abriu o site no fim do mês', async () => {
 em('2026-06-01T12:00:00Z'); await ler('mata-mata'); em('2026-08-10T12:00:00Z'); const m = await ler('mata-mata'); assert.deepEqual(m.historico.map(h => h.mes), ['2026-06']);
});
test('equipe refaz com confirmação, renomeia e prepara o mês seguinte', async () => {
 const op = d => escritasEquipe['mata-montar'](db, admin, { op: 'montar', nome: 'Copa', mes: '2026-06', participantes: ids.slice(0, 8), ...d });
 await op({}); await escritas['mata-votar'](db, membro, { rodada: 1, confronto: 0, tituloId: ids[0] }); await assert.rejects(op({}), status(409));
 mock.timers.tick(5 * DIA); await op({ refazer: true, participantes: ids.slice(4, 20) }); assert.equal(n('mata_votos'), 0);
 await op({ op: 'renomear', nome: 'Copa de inverno' }); await op({ mes: '2026-07' }); await assert.rejects(op({ mes: '2026-08' })); await assert.rejects(op({ mes: '2026-05' }));
 const e = await leiturasEquipe['mata-equipe'](db, admin, new URLSearchParams()); assert.equal(e.atual.nome, 'Copa de inverno'); assert.equal(e.atual.participantes.length, 16); assert.equal(e.proximo.chave.aberta, null);
 em('2026-07-03T12:00:00Z'); assert.equal((await ler('mata-mata')).chave.rodadas[0].inicio, Date.parse('2026-07-01T03:00:00Z')); assert.equal(n('registros_moderacao'), 4);
});
test('parecidos: gêneros e gente em comum, sem número nem pista de quem', async () => {
 const alvo = titulos[0], longe = titulos.find(t => !t.generos.some(g => alvo.generos.includes(g))) || titulos.at(-1);
 const guardar = (i, t) => sqlite.prepare("insert into lista(usuario_id,titulo_id,criado_em) values(?,?,1)").run(usuario(i).id, t);
 for (const i of [2, 3]) { guardar(i, alvo.id); guardar(i, longe.id); }
 let r = await ler('parecidos', null, { id: alvo.id }); assert.ok(r.parecidos.length > 0 && r.parecidos.length <= 6); assert.ok(!r.parecidos.some(p => p.id === alvo.id)); assert.ok(r.parecidos.every(p => p.motivo.startsWith('Também tem')), 'com duas pessoas nada muda');
 await mudarTierList(db, usuario(4), { op: 'salvar', nome: 'T', faixas: [{ nome: 'S', itens: [alvo.id, longe.id] }, { nome: 'A', itens: [] }] });
 r = await ler('parecidos', null, { id: alvo.id }); const achado = r.parecidos.find(p => p.id === longe.id); assert.ok(achado); assert.ok(!achado.motivo.startsWith('Também tem')); assert.deepEqual(Object.keys(achado).sort(), ['id', 'motivo']);
 sqlite.exec('update tier_lists set publica=0'); r = await ler('parecidos', null, { id: alvo.id }); assert.ok(r.parecidos.every(p => p.motivo.startsWith('Também tem')));
 sqlite.exec('update tier_lists set publica=1'); sqlite.prepare('insert into catalogo_disponibilidade(titulo_id,oculto) values(?,1)').run(longe.id); r = await ler('parecidos', null, { id: alvo.id }); assert.ok(!r.parecidos.some(p => p.id === longe.id));
});
test('média das tier lists: mesma régua, uma pessoa vale um, privadas ficam de fora', async () => {
 const lista = (i, faixas, publica = true) => mudarTierList(db, usuario(i), { op: 'salvar', nome: 'L', publica, faixas: faixas.map((itens, k) => ({ nome: 'F' + k, itens })) });
 await lista(2, [[ids[0]], [ids[1]]]); for (let k = 0; k < 3; k++) await lista(3, [[ids[0]], [], [], [], [ids[1]]]); assert.deepEqual((await ler('tier-media')).medias, []);
 await lista(4, [[ids[0]], [ids[1]]], false); assert.deepEqual((await ler('tier-media')).medias, []);
 await lista(5, [[], [ids[1]], [ids[0]]]); const { medias } = await ler('tier-media'); assert.deepEqual(medias, [{ id: ids[0], media: .333, pessoas: 3 }, { id: ids[1], media: .833, pessoas: 3 }]);
 const f = regras.faixasDaMedia(medias); assert.deepEqual(f.map(x => x.itens), [[], [ids[0]], [], [], [ids[1]]]);
 assert.equal(regras.diferencaTier(0, 5, .333), 'acima'); assert.equal(regras.diferencaTier(4, 5, .333), 'abaixo'); assert.equal(regras.diferencaTier(1, 5, .333), null); assert.equal(regras.diferencaTier(1, 5, undefined), null);
});
