import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { db, limpar, sqlite, usuario } from './chat-global-fixture.mjs';
const admin = usuario(0), ana = usuario(2), bia = usuario(3);
const api = await import('./comunidade-api.ts');
const { leituras, escritas } = await import('./acesso-equipe.ts').then(m => ({ leituras: { ...m.leiturasAbertas, ...api.leituras }, escritas: { ...m.escritasAbertas, ...api.escritas } }));
const { leiturasEquipe, escritasEquipe } = await import('./acesso-equipe.ts');
const { missoesDa, MISSOES } = await import('./eventos.ts');
const { planoDe, avisarFimDoPlano } = await import('./apoiadores.ts');
const { obterPerfilSocial, salvarPerfilSocial } = await import('./social-perfis.ts');
const { recompensasPerfil } = await import('../personalizacao-perfil.ts');
const { obterConquista } = await import('../conquistas.ts');
const { garantirPerfil } = await import('./social-base.ts');
const { semanaDe } = await import('../temporada.ts');
const DIA = 864e5, q = o => new URLSearchParams(o), n = (s, ...p) => sqlite.prepare(s).get(...p).n, xp = () => n('select xp n from usuarios where id=?', ana.id);
const dia = t => new Date(t - 108e5).toISOString().slice(0, 10), equipar = p => escritas['equipar-item'](db, ana, p);
beforeEach(async () => { limpar(); sqlite.exec('delete from primeira_vez;delete from presencas;delete from missoes_concluidas;delete from apoiadores;delete from pagamentos;delete from avisos;delete from conquistas_usuario;delete from jogos;delete from amizades;delete from episodios;delete from limites;delete from notificacoes');
 sqlite.prepare("update usuarios set xp=0 where id=?").run(ana.id); await garantirPerfil(db, ana); await garantirPerfil(db, bia); });

test('sequência: um prêmio por dia, soma dias seguidos e recomeça quando falha um', async () => {
 const agora = Date.now(); for (const d of [1, 2, 4]) sqlite.prepare("insert into primeira_vez values(?,'dia',?,1)").run(ana.id, dia(agora - d * DIA));
 assert.deepEqual(await leituras.jornada(db, ana, q()).then(({ dias, hoje }) => ({ dias, hoje })), { dias: 2, hoje: false });
 assert.deepEqual(await escritas['jornada-dia'](db, ana, {}), { dias: 3, hoje: true, xp: 10 }); assert.equal(xp(), 10);
 assert.equal((await escritas['jornada-dia'](db, ana, {})).xp, 0); assert.equal(xp(), 10);
 sqlite.prepare("delete from primeira_vez where alvo_id in (?,?)").run(dia(agora), dia(agora - DIA)); assert.equal((await leituras.jornada(db, ana, q())).dias, 0);
});
test('missões: nada impossível, troca uma vez por semana e a lista não muda no meio dela', async () => {
 const antes = (await leituras.missoes(db, ana, q())).missoes.map(m => m.id);
 assert.equal(antes.length, 4); for (const m of ['episodios', 'comentarios', 'respostas']) assert.ok(!antes.includes(m), m);
 for (let s = 0; s < 12; s++) { const l = missoesDa(s, new Set(['episodios', 'chat'])); assert.equal(new Set(l).size, 4); assert.ok(!l.some(m => ['episodios', 'chat'].includes(m.id))); }
 await assert.rejects(escritas['missao-trocar'](db, ana, { missao: MISSOES.find(m => !antes.includes(m.id)).id }), e => e.status === 404);
 await escritas['missao-trocar'](db, ana, { missao: antes[1] }); const p = await leituras.missoes(db, ana, q()), depois = p.missoes.map(m => m.id);
 assert.equal(depois.length, 4); assert.ok(!depois.includes(antes[1])); assert.equal(depois.filter(m => antes.includes(m)).length, 3); assert.equal(p.podeTrocar, false);
 await assert.rejects(escritas['missao-trocar'](db, ana, { missao: antes[0] }), e => e.status === 409); await assert.rejects(escritas['missao-resgatar'](db, ana, { missao: antes[1] }), e => e.status === 404);
 assert.equal((await leituras.jornada(db, ana, q())).missoes, 0); assert.equal(n("select count(*) n from missoes_concluidas where usuario_id=? and semana=? and substr(missao,1,3)='_m:'", ana.id, semanaDe(Date.now()).chave), 4);
});
test('"Usar agora" veste só o que está liberado e não mexe no resto', async () => {
 await assert.rejects(equipar({ tipo: 'moldura', id: 'cristal' }), e => e.status === 403); await assert.rejects(equipar({ tipo: 'nome', id: 'veneno' }), e => e.status === 403); await assert.rejects(equipar({ tipo: 'x', id: 'y' }));
 sqlite.prepare('update usuarios set xp=450 where id=?').run(ana.id); await equipar({ tipo: 'moldura', id: 'cristal' }); await equipar({ tipo: 'tema', id: 'sakura' }); await equipar({ tipo: 'frase', id: 'Só mais um episódio…' });
 const { perfil } = await obterPerfilSocial(db, ana); assert.deepEqual([perfil.visual.moldura, perfil.visual.tema, perfil.visual.capa, perfil.frase], ['cristal', 'sakura', 'origem', 'Só mais um episódio…']);
 await assert.rejects(equipar({ tipo: 'frase', id: 'Eu sou o infinito.' }), e => e.status === 403);
});
test('salvar o perfil com o plano vencido guarda o visual para quem renovar', async () => {
 const ativar = dias => escritasEquipe['pessoa-apoio'](db, admin, { usuarioId: ana.id, dias, plano: 'yokira' }); await ativar(5); sqlite.prepare('update apoiadores set ate=?').run(Date.now() - 1);
 const { perfil, painel } = await obterPerfilSocial(db, ana, true); assert.ok(painel.conquistas.length); assert.equal(perfil.visual.moldura, 'essencial');
 const dados = { nome: 'Ana Nova', handle: perfil.handle, bio: 'Oi', publico: true, mostrarConquistas: true, visual: perfil.visual };
 assert.equal((await salvarPerfilSocial(db, ana, dados)).perfil.visual.moldura, 'essencial'); await ativar(5);
 assert.equal((await obterPerfilSocial(db, ana)).perfil.visual.moldura, 'yokira');
 await assert.rejects(salvarPerfilSocial(db, bia, { ...dados, nome: 'Bia', handle: 'bia_x', visual: { ...perfil.visual, moldura: 'yokira' } }), e => e.status === 403);
});
test('"Já paguei" mostra cada etapa: enviado, conferindo, ativado e recusado', async () => {
 const etapa = async () => (await leituras['meu-apoio'](db, ana, q())).pagamento?.estado; assert.equal(await etapa(), undefined);
 await escritas['apoio-avisar'](db, ana, { plano: 'yokira' }); await escritas['apoio-avisar'](db, ana, { plano: 'apoio' }); assert.equal(n('select count(*) n from pagamentos'), 1); assert.equal(await etapa(), 'enviado');
 await leiturasEquipe.pessoa(db, admin, q({ id: ana.id })); assert.equal(await etapa(), 'conferindo');
 await escritasEquipe['pessoa-apoio-recusar'](db, admin, { usuarioId: ana.id }); assert.equal(await etapa(), 'recusado');
 await escritas['apoio-avisar'](db, ana, { plano: 'yokira' }); await escritasEquipe['pessoa-apoio'](db, admin, { usuarioId: ana.id, dias: 30, plano: 'yokira' }); assert.equal(await etapa(), 'ativado'); assert.equal(n("select dias n from pagamentos where estado='ativado'"), 30);
});
test('quando o plano acaba, o aviso sai uma vez e leva à renovação', async () => {
 sqlite.prepare("insert into apoiadores(usuario_id,desde,ate,plano) values(?,1,?,'yokira')").run(ana.id, Date.now() - DIA);
 assert.equal(await avisarFimDoPlano(db, ana.id), null); await avisarFimDoPlano(db, ana.id);
 const a = sqlite.prepare("select destino from avisos where evento like 'plano-acabou:%'").all(); assert.equal(a.length, 1); assert.equal(a[0].destino, '/?p=perfil&plano=1');
 assert.ok((await leituras['meu-apoio'](db, ana, q())).acabouEm); sqlite.prepare('update apoiadores set depois=-1').run(); assert.equal(await planoDe(db, ana.id), 'apoio');
});
test('contas novas em série não inflam amizade; álbum e comparação só mostram o permitido', async () => {
 const total = async () => (await obterPerfilSocial(db, ana, true)).painel.conquistas.find(c => c.badgeId === 'amizade-5').progresso;
 for (let i = 0; i < 6; i++) { sqlite.prepare("insert or ignore into usuarios(id,nome,criado_em,papel,suspenso,xp) values(?,?,1,'membro',0,0)").run('zz' + i, 'Z' + i); const [a, b] = [ana.id, 'zz' + i].sort(); sqlite.prepare("insert into amizades(usuario_a,usuario_b,solicitante_id,estado,criado_em,atualizado_em) values(?,?,?,'aceita',1,1)").run(a, b, ana.id); }
 assert.equal(await total(), 1); for (const u of ['zz0', 'zz1', 'zz2']) for (const d of ['2026-01-01', '2026-01-02', '2026-01-03']) sqlite.prepare('insert into presencas values(?,?,0)').run(u, d); assert.equal(await total(), 3);
 for (const [i, t] of ['1', '1', '2'].entries()) sqlite.prepare("insert into jogos(id,usuario_id,modo,dados,criado_em,atualizado_em) values(?,?,'gacha',?,?,1)").run('g' + i, ana.id, JSON.stringify({ tituloId: t }), i + 1);
 assert.deepEqual((await leituras.album(db, ana, q())).cartas.map(c => [c.tituloId, c.total, c.desde]), [['1', 2, 1], ['2', 1, 3]]);
 const handle = sqlite.prepare('select handle from perfis_sociais where usuario_id=?').get(bia.id).handle, comparar = () => leituras['comparar-estante'](db, ana, q({ handle })); await assert.rejects(comparar(), e => e.status === 404);
 const [a, b] = [ana.id, bia.id].sort(); sqlite.prepare("insert into amizades(usuario_a,usuario_b,solicitante_id,estado,criado_em,atualizado_em) values(?,?,?,'aceita',1,1)").run(a, b, ana.id);
 sqlite.prepare("update perfis_sociais set mostrar_conquistas=1 where usuario_id=?").run(bia.id); assert.ok(Array.isArray((await comparar()).dele)); sqlite.prepare("update perfis_sociais set mostrar_conquistas=0 where usuario_id=?").run(bia.id); await assert.rejects(comparar(), e => e.status === 404);
});
test('textos de desbloqueio usam o nome real do emblema', () => { for (const r of recompensasPerfil) if (r.conquista) assert.equal(r.descricao, `Desbloqueie ${obterConquista(r.conquista).titulo}.`); });
