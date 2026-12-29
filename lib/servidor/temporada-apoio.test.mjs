import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { sqlite, db, usuario, limpar } from './chat-global-fixture.mjs';

const { leiturasAbertas, escritasAbertas, leiturasEquipe, escritasEquipe, exigirEquipe } = await import('./acesso-equipe.ts');
const { leituras, escritas } = await import('./comunidade-api.ts');
const { planoDe } = await import('./apoiadores.ts');
const { visualEquipado, inventarioPerfil } = await import('./personalizacao-perfil.ts');
const { garantirPerfil } = await import('./social-base.ts');
const { temporadaDe } = await import('../temporada.ts');
const { exibicoes, proximaExibicao, partesDaContagem, SEMANA } = await import('../agenda.ts');
const { casarLista, lerRegistro } = await import('../importar-lista.ts');
const { catalogo } = await import('../catalogo.ts');
const admin = usuario(0), moderador = usuario(1), ana = usuario(2), DIA = 86400000;
const n = (sql, ...v) => sqlite.prepare(sql).get(...v).n, vazio = new URLSearchParams(), padrao = { capa: 'origem', moldura: 'essencial', aura: 'brisa', tema: 'nivel', borda: 'nenhuma' };
beforeEach(() => { limpar(); sqlite.exec('delete from lista;delete from horarios;delete from desafios_temporada;delete from apoiadores;delete from presencas;delete from favoritos;delete from jogos;delete from chat_contagem;delete from limites'); });

test('agenda: repete por semana, para no último e a data do próprio episódio vence', () => {
 const base = Date.UTC(2027, 0, 4, 15), h = { tituloId: '1', quando: base, episodio: 3, semanal: true, ultimo: 5 };
 assert.deepEqual(exibicoes([h], base, base + 9 * SEMANA).map(x => x.episodio), [3, 4, 5]);
 assert.deepEqual(proximaExibicao([h], '1', base + 1), { tituloId: '1', quando: base + SEMANA, episodio: 4 });
 assert.equal(proximaExibicao([h], '1', base + 2 * SEMANA + 1), null); assert.equal(proximaExibicao([h], '2', base), null);
 const marcada = { tituloId: '1', quando: base + SEMANA + DIA, episodio: 4, semanal: false, ultimo: null };
 assert.equal(exibicoes([marcada, h], base, base + 3 * SEMANA).find(x => x.episodio === 4).quando, marcada.quando);
 assert.deepEqual(partesDaContagem(DIA + 3661000), { dias: 1, horas: 1, minutos: 1, segundos: 1 }); assert.equal(partesDaContagem(-5).segundos, 0);
});
test('horários: só administrador grava; leitura é aberta e para o público a ação não existe', async () => {
 const quando = Date.now() + DIA, dados = { tituloId: '1', quando, episodio: 2, ultimo: 12 };
 for (const acao of ['horario-salvar', 'horario-remover', 'pessoa-apoio']) { assert.throws(() => exigirEquipe(ana, acao), /Ação desconhecida/); assert.ok(!(acao in escritasAbertas)); }
 await assert.rejects(escritasEquipe['horario-salvar'](db, moderador, dados), e => e.status === 403);
 await assert.rejects(escritasEquipe['horario-salvar'](db, admin, { ...dados, ultimo: 1 })); await assert.rejects(escritasEquipe['horario-salvar'](db, admin, { ...dados, tituloId: 'nada' }), e => e.status === 404);
 await escritasEquipe['horario-salvar'](db, admin, dados); await escritasEquipe['horario-salvar'](db, admin, { ...dados, episodio: 3 });
 assert.deepEqual((await leiturasAbertas.agenda(db, null, vazio)).horarios, [{ tituloId: '1', quando, episodio: 3, semanal: true, ultimo: 12 }]);
 await escritasEquipe['horario-remover'](db, admin, { tituloId: '1' }); assert.equal((await leiturasAbertas.agenda(db, null, vazio)).horarios.length, 0);
});
test('arquivo de lista: reconhece pelo código ou nome igual e não chuta o resto', () => {
 const ler = o => lerRegistro(k => o[k] || '');
 const a = ler({ series_title: 'Shingeki', series_animedb_id: '20', my_status: 'Completed', my_score: '9', my_watched_episodes: '220' }), b = ler({ series_title: 'violet EVERGARDEN', my_status: 'Plan to Watch', my_score: '0' }), c = ler({ series_title: 'Naruto 2', series_animedb_id: '999999', my_status: 'Dropped' });
 assert.equal(ler({ series_title: 'X', my_status: '?' }), null); assert.equal(b.nota, null);
 const r = casarLista([a, b, c, a], catalogo); assert.deepEqual(r.achados.map(x => x.tituloId), ['4', '12']); assert.deepEqual(r.faltam, ['Naruto 2']);
});
test('importar: não mexe no que já existe, a menos que a pessoa peça', async () => {
 sqlite.prepare("insert into lista(usuario_id,titulo_id,criado_em,situacao,episodios_vistos,nota) values(?,'4',1,'assistindo',7,8)").run(ana.id);
 const itens = [{ tituloId: '4', situacao: 'concluido', episodiosVistos: 1, nota: null }, { tituloId: '12', situacao: 'planejado', episodiosVistos: 0, nota: null }, { tituloId: 'fora', situacao: 'planejado', episodiosVistos: 0, nota: null }];
 assert.deepEqual(await escritas['lista-importar'](db, ana, { itens }), { ok: true, salvos: 1, mantidos: 1 }); assert.equal(n("select episodios_vistos n from lista where titulo_id='4'"), 7);
 await escritas['lista-importar'](db, ana, { itens, substituir: true }); const l = sqlite.prepare("select * from lista where titulo_id='4'").get();
 assert.equal(l.situacao, 'concluido'); assert.equal(l.nota, 8); assert.equal(l.episodios_vistos, catalogo.find(t => t.id === '4').episodios);
 for (const ruim of [[], 'x', [{ tituloId: '4', situacao: 'hack', episodiosVistos: 0, nota: null }], [{ tituloId: '4', situacao: 'planejado', episodiosVistos: 0, nota: 11 }], Array(501).fill(itens[0])]) await assert.rejects(escritas['lista-importar'](db, ana, { itens: ruim }));
});
test('desafio: conta só a temporada atual, paga uma vez e a quarta etapa libera a borda dela', async () => {
 const t = temporadaDe(Date.now()), chave = t.chave.slice(-2), estacao = { T1: 'inverno', T2: 'primavera', T3: 'verao', T4: 'outono' }[chave], outra = estacao === 'verao' ? 'inverno' : 'verao';
 await garantirPerfil(db, ana); sqlite.prepare('update usuarios set xp=0 where id=?').run(ana.id);
 const pegar = etapa => escritas['desafio-resgatar'](db, ana, { etapa });
 for (let i = 0; i < 8; i++) sqlite.prepare("insert into primeira_vez(usuario_id,tipo,alvo_id,criado_em) values(?,'favorito',?,?)").run(ana.id, String(i + 1), t.inicio - 1);
 await assert.rejects(pegar('favoritos'), e => e.status === 409); await assert.rejects(pegar('_borda'), e => e.status === 404);
 sqlite.prepare('update primeira_vez set criado_em=?').run(t.inicio + 1);
 assert.equal((await pegar('favoritos')).borda, null); await assert.rejects(pegar('favoritos'), e => e.status === 409); assert.equal(n('select xp n from usuarios where id=?', ana.id), 40);
 for (const e of ['dias', 'episodios']) sqlite.prepare('insert into desafios_temporada values(?,?,?,1)').run(ana.id, t.chave, e);
 assert.equal((await visualEquipado(db, ana.id, { ...padrao, borda: estacao })).borda, 'nenhuma');
 for (let i = 0; i < 15; i++) sqlite.prepare("insert into jogos(id,usuario_id,modo,dados,criado_em,atualizado_em) values(?,?,'quiz','{}',?,1)").run('j' + i, ana.id, t.inicio + 1);
 assert.equal((await pegar('jogos')).borda, estacao); assert.equal(n('select xp n from usuarios where id=?', ana.id), 200);
 assert.equal((await visualEquipado(db, ana.id, { ...padrao, borda: estacao })).borda, estacao); assert.equal((await visualEquipado(db, ana.id, { ...padrao, borda: outra })).borda, 'nenhuma');
 const p = await leituras.desafio(db, ana, vazio); assert.equal(p.completo, true); assert.deepEqual(p.bordas, [estacao]); assert.equal(n("select count(*) n from avisos where usuario_id=? and evento like 'desafio:%'", ana.id), 1);
});
test('apoio: avisar não ativa; só administrador ativa, os dias somam e o visual cai quando vence', async () => {
 await garantirPerfil(db, ana); const definir = (dias, quem = admin) => escritasEquipe['pessoa-apoio'](db, quem, { usuarioId: ana.id, dias }), visual = async () => (await visualEquipado(db, ana.id, { ...padrao, borda: 'apoiador', moldura: 'apoiador', tema: 'apoiador' })).borda;
 await escritasAbertas['apoio-avisar'](db, ana, {}); assert.equal(await planoDe(db, ana.id), null); assert.equal(await visual(), 'nenhuma');
 assert.deepEqual((await leiturasEquipe.pessoas(db, admin, new URLSearchParams({ filtro: 'apoio' }))).pessoas.map(p => [p.id, p.avisouApoio]), [[ana.id, true]]);
 await assert.rejects(definir(30, moderador), e => e.status === 403); await assert.rejects(definir(-3));
 await definir(30); await definir(30); assert.ok(Math.abs(n('select ate n from apoiadores') - Date.now() - 60 * DIA) < 5000); assert.equal(n('select count(*) n from apoiadores where avisou_em is not null'), 0);
 assert.equal(await visual(), 'apoiador'); assert.equal((await inventarioPerfil(db, ana.id)).filter(i => i.apoiador && i.liberada).length, 3); assert.equal((await leiturasAbertas['meu-apoio'](db, ana, vazio)).ativo, true);
 sqlite.prepare('update apoiadores set ate=?').run(Date.now() - 1); assert.equal(await visual(), 'nenhuma'); assert.equal(await planoDe(db, ana.id), null);
 await definir(0); assert.equal(await planoDe(db, ana.id), "apoio"); await definir(null); assert.equal(await planoDe(db, ana.id), null); await assert.rejects(definir(null), e => e.status === 409);
});
