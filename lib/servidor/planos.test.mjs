import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { sqlite, db, usuario, limpar } from './chat-global-fixture.mjs';

const { leiturasAbertas, escritasAbertas, escritasEquipe } = await import('./acesso-equipe.ts');
const { avisarFimDoPlano, planoDe } = await import('./apoiadores.ts');
const { visualEquipado } = await import('./personalizacao-perfil.ts');
const { garantirPerfil } = await import('./social-base.ts');
const { listarChatGlobal } = await import('./chat-global.ts');
const { listarConquistas, equiparConquistas, obterFrasePerfil } = await import('./conquistas.ts');
const { obterCartaoPerfil } = await import('./perfis-ricos.ts');
const { tempoRestante } = await import('../planos.ts');
const { visualPerfilPadrao } = await import('../personalizacao-perfil.ts');
const admin = usuario(0), ana = usuario(2), DIA = 86400000, vazio = new URLSearchParams();
const linha = () => sqlite.prepare('select * from apoiadores where usuario_id=?').get(ana.id), ativar = (dias, plano = 'yokira') => escritasEquipe['pessoa-apoio'](db, admin, { usuarioId: ana.id, dias, plano });
const vencer = () => sqlite.prepare('update apoiadores set ate=?').run(Date.now() - 1), salvo = () => sqlite.prepare('select visual from perfis_sociais where usuario_id=?').get(ana.id).visual;
beforeEach(async () => { limpar(); sqlite.exec('delete from apoiadores;delete from avisos;delete from vitrine_perfil;delete from limites;delete from chat_mensagens'); await garantirPerfil(db, ana); });

test('ativar o Yokira veste o perfil, renovar soma e trocar de plano não perde dias', async () => {
 await ativar(30); assert.equal(await planoDe(db, ana.id), 'yokira');
 const visual = await visualEquipado(db, ana.id, salvo()); assert.deepEqual([visual.moldura, visual.borda, visual.nome, visual.chat, visual.capa], ['yokira', 'yokira', 'veneno', 'nome', 'origem']);
 sqlite.prepare("update perfis_sociais set visual=json_set(visual,'$.nome','neon') where usuario_id=?").run(ana.id);
 await ativar(30); assert.ok(Math.abs(linha().ate - Date.now() - 60 * DIA) < 5000); assert.equal(JSON.parse(salvo()).nome, 'neon', 'renovar não desfaz a escolha');
 await ativar(30, 'apoio'); assert.ok(Math.abs(linha().ate - Date.now() - 60 * DIA) < 5000); assert.equal(linha().depois, 30 * DIA); assert.equal(await planoDe(db, ana.id), 'yokira');
 vencer(); assert.equal(await planoDe(db, ana.id), 'apoio', 'os dias guardados começam quando o Yokira acaba'); assert.equal((await leiturasAbertas['meu-apoio'](db, ana, vazio)).plano, 'apoio');
 await ativar(10); assert.equal(await planoDe(db, ana.id), 'yokira'); assert.ok(Math.abs(linha().depois - 30 * DIA) < 5000, 'subir de plano guarda o que faltava do outro');
 sqlite.prepare('update apoiadores set ate=?,depois=0').run(Date.now() - 1); assert.equal(await planoDe(db, ana.id), null);
 assert.equal((await visualEquipado(db, ana.id, salvo())).moldura, 'essencial'); await assert.rejects(ativar(30, 'outro'));
});
test('quando vence, moldura, nome, destaque e frase somem do perfil e do chat na mesma hora', async () => {
 await ativar(1); sqlite.prepare("update perfis_sociais set visual=json_set(visual,'$.chat','frase') where usuario_id=?").run(ana.id);
 const painel = await listarConquistas(db, ana), frase = 'O veneno corre em mim.'; assert.ok(painel.frases.includes(frase)); await equiparConquistas(db, ana, { destaques: [], modo: 'manual', frase });
 sqlite.prepare("insert into chat_mensagens(id,autor_id,corpo,criado_em,oculto) values('m1',?,'oi',?,0)").run(ana.id, Date.now());
 const autor = async () => (await listarChatGlobal(db, admin)).mensagens[0].autor;
 let a = await autor(); assert.equal(a.moldura, 'yokira'); assert.equal(a.premium, true); assert.deepEqual(a.destaque, { tipo: 'frase', efeito: 'veneno', frase });
 sqlite.prepare('update perfis_sociais set publico=1 where usuario_id=?').run(ana.id); let { perfil } = await obterCartaoPerfil(db, ana.id, admin); assert.equal(perfil.plano, 'yokira'); assert.equal(perfil.frase, frase);
 vencer(); a = await autor(); assert.equal(a.moldura, 'essencial'); assert.ok(!('premium' in a) && !('destaque' in a));
 ({ perfil } = await obterCartaoPerfil(db, ana.id, admin)); assert.equal(perfil.plano, null); assert.equal(perfil.frase, ''); assert.deepEqual(perfil.visual, visualPerfilPadrao);
 const depois = await listarConquistas(db, ana); assert.ok(!depois.frases.includes(frase)); assert.equal(depois.trancadas.find(f => f.texto === frase).como, 'Plano Yokira');
 assert.equal(await obterFrasePerfil(db, ana.id), frase, 'fica guardada para quem renovar');
 await assert.rejects(equiparConquistas(db, ana, { destaques: [], modo: 'manual', frase }));
});
test('frases por nível abrem no nível certo', async () => {
 sqlite.prepare('update usuarios set xp=? where id=?').run(1399, ana.id); assert.ok(!(await listarConquistas(db, ana)).frases.includes('Silêncio. A abertura começou.'));
 sqlite.prepare('update usuarios set xp=? where id=?').run(1400, ana.id); assert.ok((await listarConquistas(db, ana)).frases.includes('Silêncio. A abertura começou.')); sqlite.prepare('update usuarios set xp=0 where id=?').run(ana.id);
});
test('contador usa a hora do servidor, e o aviso de fim sai uma vez só nos últimos três dias', async () => {
 await ativar(10); await avisarFimDoPlano(db, ana.id); const fim = () => sqlite.prepare("select count(*) n from avisos where evento like 'plano-fim:%'").get().n; assert.equal(fim(), 0);
 sqlite.prepare('update apoiadores set ate=?').run(Date.now() + 2 * DIA); await avisarFimDoPlano(db, ana.id); await avisarFimDoPlano(db, ana.id); assert.equal(fim(), 1);
 const m = await leiturasAbertas['meu-apoio'](db, ana, vazio); assert.ok(Math.abs(m.servidorEm - Date.now()) < 2000 && m.plano === 'yokira');
 assert.deepEqual(tempoRestante(90061000, 0), { dias: 1, horas: 1, minutos: 1, segundos: 1, acabou: false }); assert.equal(tempoRestante(5, 10).acabou, true);
 await escritasAbertas['apoio-avisar'](db, ana, { plano: 'yokira' }); assert.equal(linha().avisou_plano, 'yokira'); await assert.rejects(escritasAbertas['apoio-avisar'](db, ana, { plano: 'x' }));
});
