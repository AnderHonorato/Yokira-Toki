import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
registerHooks({ resolve(e, c, n) { try { return n(e, c); } catch (erro) { if (e.startsWith('.')) { const u = new URL(e + '.ts', c.parentURL); if (existsSync(u)) return n(u.href, c); } throw erro; } } });
const { BancoDuplo, Reserva, acabouLimite, ehLeitura } = await import('../../db/reserva.ts');
const LIMITE = "D1_ERROR: Your account has exceeded D1's free tier daily row read limit. Upgrade to a paid plan or wait until tomorrow (midnight UTC) to continue.";
const banco = extra => { const b = new DatabaseSync(':memory:'); b.exec(`create table contas(id text primary key,xp integer not null default 0);insert into contas values('ander',10);${extra}`); return b; };
function montar() {
 const p = banco('create table diario_feito(id text primary key,em integer)'), r = banco('create table _diario(id text primary key not null,em integer not null,comandos text not null,falhou text)');
 const estado = { queda: null, agora: 1_000_000, reservaFora: false, pedidos: 0 }, tarefas = [];
 const rodar = (b, sql, args) => { const c = b.prepare(sql); if (c.columns().length) { const linhas = c.all(...args); return { results: linhas, cols: c.columns().map(x => x.name), changes: 0 }; } return { results: [], cols: [], changes: Number(c.run(...args).changes) }; };
 class C { constructor(q, a = []) { this.q = q; this.a = a; } bind(...a) { return new C(this.q, a); } async all() { if (estado.queda) throw new Error(estado.queda); const x = rodar(p, this.q, this.a); return { results: x.results, success: true, meta: { changes: x.changes } }; } run() { return this.all(); } async raw() { return (await this.all()).results.map(Object.values); } }
 const d1 = { prepare: q => new C(q), async batch(l) { if (estado.queda) throw new Error(estado.queda); p.exec('begin'); try { const s = []; for (const c of l) { try { s.push(await c.all()); } catch (e) { throw new Error(`D1_ERROR: ${e.message}: SQLITE_CONSTRAINT`); } } p.exec('commit'); return s; } catch (e) { p.exec('rollback'); throw e; } } };
 const buscar = async (_u, o) => {
  estado.pedidos++; if (estado.reservaFora) return new Response('', { status: 503 }); assert.equal(o.headers.Authorization, 'Bearer chave');
  const { steps } = JSON.parse(o.body).requests[1].batch, feitos = [], erros = [], vale = c => !c || (c.type === 'ok' ? !!feitos[c.step] : !vale(c.cond));
  steps.forEach((s, i) => { feitos[i] = erros[i] = null; if (!vale(s.condition)) return; try { const x = rodar(r, s.stmt.sql, (s.stmt.args || []).map(a => a.type === 'null' ? null : a.type === 'integer' ? Number(a.value) : a.value)); feitos[i] = { cols: x.cols.map(name => ({ name })), rows: x.results.map(l => Object.values(l).map(v => v === null ? { type: 'null' } : typeof v === 'number' ? { type: 'integer', value: String(v) } : { type: 'text', value: v })), affected_row_count: x.changes, last_insert_rowid: null }; } catch (e) { erros[i] = { message: e.message }; } });
  return Response.json({ results: [{ type: 'ok' }, { type: 'ok', response: { result: { step_results: feitos, step_errors: erros } } }, { type: 'ok' }] });
 };
 const duplo = new BancoDuplo(d1, new Reserva('https://r', 'chave', buscar), x => tarefas.push(x), () => estado.agora);
 return { p, r, estado, duplo, fim: async () => { while (tarefas.length) await tarefas.shift(); }, xp: b => b.prepare("select xp from contas where id='ander'").get()?.xp, somar: n => duplo.batch([duplo.prepare('update contas set xp=xp+? where id=?').bind(n, 'ander')]) };
}
test('no dia normal o principal responde e o reserva recebe a cópia', async () => {
 const m = montar(); await m.somar(5); assert.equal((await m.duplo.prepare('select xp from contas').all()).results[0].xp, 15); await m.fim(); assert.deepEqual([m.xp(m.p), m.xp(m.r)], [15, 15]);
 assert.equal(m.r.prepare('select count(*) n from _diario').get().n, 0); const antes = m.estado.pedidos; await m.duplo.prepare('select 1 a').raw(); assert.equal(m.estado.pedidos, antes);
 m.estado.reservaFora = true; await m.somar(1); await m.fim(); assert.equal(m.xp(m.p), 16);
});
test('acabou o limite: lê e grava no reserva, e devolve uma vez só quando o principal volta', async () => {
 const m = montar(); m.estado.queda = LIMITE; assert.deepEqual(await m.duplo.prepare('select id,xp from contas').raw(), [['ander', 10]]); await m.somar(7);
 assert.equal((await m.duplo.prepare('insert into contas(id) values(?) returning id').bind('nova').all()).results[0].id, 'nova'); assert.deepEqual([m.xp(m.p), m.xp(m.r)], [10, 17]);
 m.estado.queda = null; m.estado.agora += 61_000; await m.duplo.prepare('select 1 a').all(); await m.fim();
 assert.deepEqual([m.xp(m.p), m.xp(m.r), m.p.prepare('select count(*) n from contas').get().n, m.r.prepare('select count(*) n from _diario').get().n], [17, 17, 2, 0]);
 // A devolução caiu depois de gravar e antes de limpar: não pode somar de novo.
 const id = m.p.prepare('select id from diario_feito').get().id; m.r.prepare('insert into _diario values(?,1,?,null)').run(id, JSON.stringify([['update contas set xp=xp+?', [{ type: 'integer', value: '50' }]]])); assert.equal(await m.duplo.devolver(), 1); assert.equal(m.xp(m.p), 17);
});
test('erro de SQL não vira queda, e gravação duvidosa não é repetida', async () => {
 const m = montar(); await assert.rejects(m.duplo.batch([m.duplo.prepare("insert into contas(id) values('ander')")])); await assert.rejects(m.duplo.prepare('select * from nada').all()); assert.equal(m.estado.pedidos, 0);
 m.estado.queda = 'D1_ERROR: D1 DB is overloaded. Requests queued for too long.'; await assert.rejects(m.somar(1)); assert.equal((await m.duplo.prepare('select xp from contas').first('xp')), 10); assert.equal(m.xp(m.r), 10);
 m.estado.queda = LIMITE; await assert.rejects(m.duplo.batch([m.duplo.prepare('update contas set xp=99'), m.duplo.prepare("insert into contas(id) values('ander')")]), /UNIQUE/); assert.equal(m.xp(m.r), 10); assert.equal(m.r.prepare('select count(*) n from _diario').get().n, 0);
 m.estado.reservaFora = true; await assert.rejects(m.somar(1), /RESERVA|free tier/);
});
test('um registro que o principal recusa fica separado e não trava os outros', async () => {
 const m = montar(); m.estado.queda = LIMITE; await m.duplo.prepare("insert into contas(id) values('repetida')").run(); await m.somar(3); m.p.exec("insert into contas(id) values('repetida')"); m.estado.queda = null;
 assert.equal(await m.duplo.devolver(), 1); assert.equal(m.xp(m.p), 13); assert.equal(m.r.prepare('select count(*) n from _diario where falhou is not null').get().n, 1);
});
test('reconhece leitura, gravação e o aviso de limite', () => {
 for (const q of ['select 1', ' WITH a as (select 1) select * from a', 'pragma table_info(x)']) assert.equal(ehLeitura(q), true, q);
 for (const q of ['insert into a values(1)', 'with n as (select 1) insert or ignore into a select * from n', 'UPDATE a set b=1', 'with x as (select 1) update a set b=1', 'delete from a']) assert.equal(ehLeitura(q), false, q);
 assert.equal(acabouLimite(new Error('x', { cause: new Error(LIMITE) })), true); assert.equal(acabouLimite(new Error('LIKE or GLOB pattern too complex')), false); assert.equal(acabouLimite(new Error('Limite de votos')), false);
});
