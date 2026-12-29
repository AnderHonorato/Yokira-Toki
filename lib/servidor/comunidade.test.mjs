import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
const sqlite = new DatabaseSync(':memory:'); sqlite.exec('PRAGMA foreign_keys=ON');
const pasta = new URL('../../drizzle/', import.meta.url);
for (const f of readdirSync(pasta).filter(f => f.endsWith('.sql')).sort()) sqlite.exec(readFileSync(new URL(f, pasta), 'utf8'));
class Prepared {
 constructor(q, p = []) { this.q = q; this.p = p; }
 bind(...p) { assert.ok(p.length <= 100, 'D1 aceita até 100 variáveis'); return new Prepared(this.q, p); }
 async raw() { const s = sqlite.prepare(this.q); s.setReturnArrays(true); return s.all(...this.p); }
 async all() { return { success: true, results: sqlite.prepare(this.q).all(...this.p), meta: {} }; }
 async run() { return { success: true, results: [], meta: { changes: Number(sqlite.prepare(this.q).run(...this.p).changes) } }; }
}
globalThis.__comunidadeEnv = { DB: { prepare: q => new Prepared(q), async batch(l) { sqlite.exec('BEGIN'); try { const r = []; for (const s of l) r.push(await s.all()); sqlite.exec('COMMIT'); return r; } catch (e) { sqlite.exec('ROLLBACK'); throw e; } } } };
registerHooks({ resolve(s, c, next) {
 if (s === 'cloudflare:workers') return { url: 'data:text/javascript,export const env=globalThis.__comunidadeEnv', shortCircuit: true };
 try { return next(s, c); } catch (e) { if (s.startsWith('.')) for (const x of ['.ts', '/index.ts']) { const u = new URL(s + x, c.parentURL); if (existsSync(u)) return next(u.href, c); } throw e; }
} });
const { GET, POST } = await import('../../app/api/yokira/route.ts');
const { semanaDe, temporadaAberta, temporadaDe } = await import('../temporada.ts');
const { missoesDa } = await import('./eventos.ts');
const { compararGostos } = await import('../compatibilidade.ts');
const base = 'https://yokira.test/api/yokira';
const quem = id => id ? { 'oai-authenticated-user-id': id, 'oai-authenticated-user-full-name': id } : {};
async function ler(id, params, status = 200) { const r = await GET(new Request(base + '?' + new URLSearchParams(params), { headers: quem(id) })); const d = await r.json(); assert.equal(r.status, status, JSON.stringify(d)); return d; }
async function fazer(id, dados, status = 200) { sqlite.exec("delete from limites where janela like 'social:%'"); const r = await POST(new Request(base, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://yokira.test', ...quem(id) }, body: JSON.stringify(dados) })); const d = await r.json(); assert.equal(r.status, status, JSON.stringify(d)); return d; }
const handle = id => sqlite.prepare('select handle from perfis_sociais where usuario_id=?').get(id).handle;
const agora = Date.now();
for (const id of ['ana', 'bia', 'caio']) await ler(id, { acao: 'perfil-social' });
sqlite.exec("update perfis_sociais set publico=1");
sqlite.prepare("insert into temporadas(id,titulo_id,numero,nome,ordem,criado_em,atualizado_em) values('t1','1',1,'T1',1,1,1)").run();
const episodio = (id, n, publicado = 1, em = agora) => sqlite.prepare("insert into episodios(id,temporada_id,titulo_id,numero,titulo,duracao,video_url,publicado,criado_em,atualizado_em) values(?,'t1','1',?,?,24,'https://exemplo.test/v.mp4',?,?,1)").run(id, n, 'Ep ' + n, publicado, em);
episodio('e1', 1, 1, 1000); episodio('rascunho', 2, 0);
test('linha quente soma pessoas, tem teto por envio e por minuto e ignora rascunho', async () => {
 await fazer('ana', { acao: 'calor', episodioId: 'e1', faixas: [[10, 20], [11, 10]] });
 await fazer('bia', { acao: 'calor', episodioId: 'e1', faixas: [[10, 20]] });
 const d = await ler('', { acao: 'episodio-extras', episodioId: 'e1' });
 assert.equal(d.calor[10], 1); assert.equal(d.calor[11], .25); assert.equal(d.assistido, 50);
 await fazer('ana', { acao: 'calor', episodioId: 'e1', faixas: [[1, 60], [2, 60]] }, 400);
 await fazer('ana', { acao: 'calor', episodioId: 'e1', faixas: [[100, 5]] }, 400);
 await fazer('caio', { acao: 'calor', episodioId: 'rascunho', faixas: [[1, 5]] });
 assert.equal(sqlite.prepare("select count(*) n from calor_episodio where episodio_id='rascunho'").get().n, 0);
 for (let i = 0; i < 6; i++) await fazer('caio', { acao: 'calor', episodioId: 'e1', faixas: [[50, 1]] });
 assert.ok(sqlite.prepare("select segundos from calor_episodio where faixa=50").get().segundos <= 4);
 await fazer('', { acao: 'calor', episodioId: 'e1', faixas: [[1, 1]] }, 401);
 await fazer('ana', { acao: 'episodio-marcas', episodioId: 'e1', aberturaInicio: 1, aberturaFim: 90, creditos: null }, 400);
});
test('spoiler não sai do servidor antes de a pessoa ver o episódio', async () => {
 await fazer('ana', { acao: 'comentar-episodio', episodioId: 'e1', corpo: 'O vilão é o irmão', spoiler: true, segundo: 90 });
 const antes = await ler('bia', { acao: 'comentarios-episodio', episodioId: 'e1' });
 assert.equal(antes.comentarios[0].oculto, true); assert.ok(!JSON.stringify(antes).includes('irmão'));
 assert.equal((await ler('bia', { acao: 'comentarios-episodio', episodioId: 'e1', revelar: antes.comentarios[0].id })).comentarios[0].corpo, 'O vilão é o irmão');
 await fazer('bia', { acao: 'episodio-visto', episodioId: 'e1', visto: true });
 assert.equal((await ler('bia', { acao: 'comentarios-episodio', episodioId: 'e1' })).comentarios[0].oculto, false);
 await fazer('bia', { acao: 'apagar-comentario', id: antes.comentarios[0].id }, 404);
 await fazer('ana', { acao: 'apagar-comentario', id: antes.comentarios[0].id });
});
test('playlist privada não existe para os outros; em grupo só amigos entram', async () => {
 const { id } = await fazer('ana', { acao: 'playlist', operacao: 'criar', nome: 'Só minha', grupo: false });
 await fazer('ana', { acao: 'playlist', operacao: 'adicionar', id, tituloId: '1' });
 await ler('bia', { acao: 'playlist', id }, 404); await fazer('bia', { acao: 'playlist', operacao: 'adicionar', id, tituloId: '2' }, 403);
 await fazer('ana', { acao: 'playlist', operacao: 'convidar', id, alvoId: 'bia' }, 403);
 const g = (await fazer('ana', { acao: 'playlist', operacao: 'criar', nome: 'Nossa', grupo: true })).id;
 await fazer('ana', { acao: 'playlist', operacao: 'convidar', id: g, alvoId: 'bia' }, 403);
 await fazer('ana', { acao: 'amizade', operacao: 'solicitar', alvoId: 'bia' }); await fazer('bia', { acao: 'amizade', operacao: 'aceitar', alvoId: 'ana' });
 await fazer('ana', { acao: 'playlist', operacao: 'convidar', id: g, alvoId: 'bia' });
 await fazer('bia', { acao: 'playlist', operacao: 'adicionar', id: g, tituloId: '2' }); await fazer('ana', { acao: 'playlist', operacao: 'adicionar', id: g, tituloId: '1' });
 await fazer('bia', { acao: 'playlist', operacao: 'tirar', id: g, tituloId: '1' }, 403); await fazer('bia', { acao: 'playlist', operacao: 'excluir', id: g }, 403);
 const vista = (await ler('bia', { acao: 'playlist', id: g })).playlist;
 assert.deepEqual(vista.itens.map(i => i.autor.id).sort(), ['ana', 'bia']); assert.equal(vista.minha, false);
 assert.ok((await ler('bia', { acao: 'notificacoes' })).notificacoes.some(n => n.tipo === 'aviso' && n.destino === `/?p=colecoes&lista=${g}`));
 await fazer('bia', { acao: 'playlist', operacao: 'sair', id: g }); await ler('bia', { acao: 'playlist', id: g }, 404);
});
test('mural respeita bloqueio e perfil privado; compatibilidade é só entre amigos', async () => {
 await fazer('bia', { acao: 'recado', alvoId: 'ana', corpo: 'Oi!' }); await fazer('bia', { acao: 'reagir', alvoId: 'ana', tipo: 'lenda' }); await fazer('bia', { acao: 'reagir', alvoId: 'ana', tipo: 'fera' });
 await fazer('ana', { acao: 'reagir', alvoId: 'ana', tipo: 'fera' }, 400);
 for (const id of ['ana', 'bia', 'caio']) for (const t of ['1', '2', '3']) await fazer(id, { acao: 'acompanhamento', tituloId: t, situacao: 'assistindo', episodiosVistos: 1, nota: 9 });
 const m = await ler('bia', { acao: 'mural', handle: handle('ana') });
 assert.deepEqual(m.reacoes, { fera: 1 }); assert.equal(m.minha, 'fera'); assert.equal(m.recados[0].autor.id, 'bia'); assert.equal(m.compatibilidade.porcento, 100);
 assert.equal((await ler('caio', { acao: 'mural', handle: handle('ana') })).compatibilidade, null);
 assert.ok((await ler('ana', { acao: 'notificacoes' })).notificacoes.some(n => n.descricao === 'bia deixou um recado para você.'));
 await fazer('ana', { acao: 'amizade', operacao: 'bloquear', alvoId: 'bia' });
 await ler('bia', { acao: 'mural', handle: handle('ana') }, 404); await fazer('bia', { acao: 'recado', alvoId: 'ana', corpo: 'De novo' }, 404);
 sqlite.exec("update perfis_sociais set publico=0 where usuario_id='caio'"); await ler('ana', { acao: 'mural', handle: handle('caio') }, 404);
});
test('missões recontam no servidor e pagam uma vez; semana completa dá bônus', async () => {
 const semana = semanaDe(Date.now()), lista = missoesDa(semana.numero);
 await fazer('caio', { acao: 'missao-resgatar', missao: 'inexistente' }, 404);
 const xp = () => sqlite.prepare("select xp from usuarios where id='caio'").get().xp, antes = xp();
 sqlite.prepare('insert into clube_membros values(?,?,?)').run('1', 'caio', agora);
 for (let i = 0; i < 6; i++) {
  sqlite.prepare("insert into chat_mensagens(id,autor_id,corpo,criado_em) values(?,?,?,?)").run('m' + i, 'caio', 'x', agora);
  sqlite.prepare("insert into clube_mensagens(id,titulo_id,autor_id,corpo,criado_em) values(?,?,?,?,?)").run('c' + i, '1', 'caio', 'x', agora);
  sqlite.prepare("insert into comentarios_episodio(id,episodio_id,autor_id,corpo,criado_em) values(?,?,?,?,?)").run('k' + i, 'e1', 'caio', 'x', agora);
  sqlite.prepare("insert into favoritos values(?,?,?)").run('caio', String(i + 1), agora);
  for (const [tipo, alvo] of [['favorito', String(i + 1)], ['visto', 'v' + i], ['nota', String(i + 1)]]) sqlite.prepare('insert or ignore into primeira_vez values(?,?,?,?)').run('caio', tipo, alvo, agora);
  sqlite.prepare("insert into recados values(?,?,?,?,?)").run('r' + i, 'bia', 'caio', 'x', agora);
  sqlite.prepare("insert into jogos(id,usuario_id,modo,dados,criado_em,atualizado_em) values(?,?,'quiz','{}',?,?)").run('j' + i, 'caio', agora, agora);
  sqlite.prepare('insert or ignore into presencas values(?,?,0)').run('caio', new Date(semana.inicio + i * 864e5).toISOString().slice(0, 10));
  if (i) { episodio('v' + i, 10 + i); sqlite.prepare('insert into episodio_vistos values(?,?,?)').run('caio', 'v' + i, agora); }
 }
 sqlite.prepare("insert into publicacoes(id,autor_id,tipo,titulo,corpo,criado_em) values('p1','bia','forum','Tema','x',1)").run();
 for (const i of [1, 2]) sqlite.prepare("insert into respostas(id,publicacao_id,autor_id,corpo,criado_em) values(?,'p1','caio','x',?)").run('s' + i, agora);
 for (const [i, m] of lista.entries()) assert.equal((await fazer('caio', { acao: 'missao-resgatar', missao: m.id })).semanaPerfeita, i === lista.length - 1, m.id);
 assert.equal(xp() - antes, lista.length * 20 + 40);
 await fazer('caio', { acao: 'missao-resgatar', missao: lista[0].id }, 409); assert.equal(xp() - antes, lista.length * 20 + 40);
 const { conquistas } = await ler('caio', { acao: 'conquistas' });
 assert.ok(conquistas.find(c => c.badgeId === 'semana-1').obtidaEm);
});
test('bolão paga a temporada encerrada uma única vez', async () => {
 const passada = '2026-T1', dentro = Date.UTC(2026, 1, 2);
 for (const [u, t] of [['ana', '1'], ['bia', '2']]) sqlite.prepare('insert into bolao_palpites values(?,?,?,?)').run(passada, u, t, 1);
 for (const [u, t] of [['ana', '5'], ['bia', '5'], ['ana', '6']]) sqlite.prepare('insert or replace into favoritos values(?,?,?)').run(u, t, dentro);
 sqlite.prepare("update bolao_palpites set titulo_id='5' where usuario_id='ana'").run(); sqlite.prepare("update bolao_palpites set titulo_id='6' where usuario_id='bia'").run();
 sqlite.prepare('insert or replace into favoritos values(?,?,?)').run('caio', '7', dentro);
 for (const u of ['ana', 'bia']) for (const d of ['2026-02-01', '2026-02-02', '2026-02-03']) sqlite.prepare('insert or ignore into presencas values(?,?,0)').run(u, d);
 const xp = id => sqlite.prepare('select xp from usuarios where id=?').get(id).xp, a = xp('ana'), b = xp('bia');
 for (let i = 0; i < 2; i++) { await ler('ana', { acao: 'bolao' }); await ler('bia', { acao: 'bolao' }); }
 assert.equal(xp('ana') - a, 100); assert.equal(xp('bia') - b, 40);
 await fazer('ana', { acao: 'bolao-palpite', tituloId: '3' }); assert.equal((await ler('ana', { acao: 'bolao' })).meu, '3');
 assert.equal(temporadaAberta(Date.UTC(2026, 11, 28)).chave, '2027-T1'); assert.equal(temporadaAberta(Date.UTC(2027, 0, 20)).chave, '2027-T1'); assert.equal(temporadaAberta(Date.UTC(2027, 1, 20)).chave, '2027-T2');
 assert.equal(temporadaDe(Date.UTC(2027, 0, 1, 1)).chave, '2026-T4');
});
test('episódio novo avisa só quem acompanha, uma vez, com o nome do anime', async () => {
 const n = (await ler('ana', { acao: 'notificacoes' })).notificacoes.filter(x => x.titulo.startsWith('Episódio novo de'));
 assert.equal(n.length <= 1, true); sqlite.exec('delete from avisos'); episodio('novo', 99, 1, Date.now() + 5);
 await new Promise(r => setTimeout(r, 10));
 for (let i = 0; i < 2; i++) await ler('ana', { acao: 'notificacoes' });
 const avisos = (await ler('ana', { acao: 'notificacoes' })).notificacoes.filter(x => x.titulo.startsWith('Episódio novo de'));
 assert.equal(avisos.length, 1); assert.match(avisos[0].titulo, /BLEACH/); assert.equal(avisos[0].destino, '/?p=player&id=1&episodio=novo');
 await ler('dora', { acao: 'notificacoes' }); assert.equal(sqlite.prepare("select count(*) n from avisos where usuario_id='dora'").get().n, 0);
});
test('clube, feed e retrospectiva', async () => {
 await fazer('bia', { acao: 'clube', operacao: 'mensagem', tituloId: '2', corpo: 'oi' }, 403); await fazer('bia', { acao: 'clube', operacao: 'entrar', tituloId: '2' });
 await fazer('bia', { acao: 'clube', operacao: 'mensagem', tituloId: '2', corpo: 'oi' });
 const c = await ler('caio', { acao: 'clube', id: '2' }); assert.equal(c.ranking[0].pontos, 2); assert.equal(c.meu, false);
 await ler('', { acao: 'clubes' }); await ler('', { acao: 'feed' }, 401); assert.ok(Array.isArray((await ler('bia', { acao: 'feed' })).feed));
 const r = await ler('ana', { acao: 'retrospectiva' }); assert.equal(r.titulos, 3); assert.ok(r.horas >= 0);
 assert.equal(compararGostos([], [], []), null);
});
