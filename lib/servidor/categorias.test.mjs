import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { drizzle } from 'drizzle-orm/d1';

const sqlite = new DatabaseSync(':memory:');
sqlite.exec('PRAGMA foreign_keys=ON');
const pasta = new URL('../../drizzle/', import.meta.url);
for (const arquivo of readdirSync(pasta).filter(a => a.endsWith('.sql')).sort()) sqlite.exec(readFileSync(new URL(arquivo, pasta), 'utf8'));
class Preparado {
 constructor(query, params = []) { this.query = query; this.params = params; }
 bind(...params) { return new Preparado(this.query, params); }
 async all() { return { success: true, results: sqlite.prepare(this.query).all(...this.params), meta: {} }; }
}
const cliente = {
 prepare(query) { return new Preparado(query); },
 async batch(consultas) {
  sqlite.exec('BEGIN');
  try { const resultados = []; for (const consulta of consultas) resultados.push(await consulta.all()); sqlite.exec('COMMIT'); return resultados; }
  catch (erro) { sqlite.exec('ROLLBACK'); throw erro; }
 },
};
registerHooks({ resolve(specifier, context, next) {
 if (specifier === 'cloudflare:workers') return { url: 'data:text/javascript,export const env={}', shortCircuit: true };
 try { return next(specifier, context); } catch (erro) {
  if (specifier.startsWith('.')) for (const sufixo of ['.ts', '/index.ts']) { const url = new URL(specifier + sufixo, context.parentURL); if (existsSync(url)) return next(url.href, context); }
  throw erro;
 }
} });
const { listarNotificacoes, verNotificacoes } = await import('./notificacoes.ts');
const { listarMarcos, verMarcos, compartilharAnime, mapaCategorias } = await import('./categorias.ts');
const { somarCalor } = await import('./episodio-social.ts');
const { listarChatGlobal } = await import('./chat-global.ts');
const { CATEGORIAS, METAS_CATEGORIA, categoriasDoTitulo } = await import('../categorias.ts');
const { obterAcervo } = await import('./catalogo-administrativo.ts');
const db = drizzle(cliente);
let agora = new Date().setUTCHours(15, 0, 0, 0);
Date.now = () => agora;
const acervo = (await obterAcervo(db, true)).catalogo, anime = acervo.find(t => categoriasDoTitulo(t.generos).length > 1), cats = categoriasDoTitulo(anime.generos), n = cats.length;
sqlite.prepare("INSERT INTO temporadas(id,titulo_id,numero,nome,ordem,criado_em,atualizado_em) VALUES('t1',?,1,'T1',1,1,1)").run(anime.id);
for (const e of ['e1', 'e2']) sqlite.prepare("INSERT INTO episodios(id,titulo_id,temporada_id,numero,titulo,duracao,video_url,publicado,criado_em,atualizado_em) VALUES(?,?,'t1',?,?,24,'https://exemplo.com/v.mp4',1,1,1)").run(e, anime.id, Number(e[1]), e);
function pessoa(id, xp = 0) {
 sqlite.prepare('INSERT INTO usuarios(id,nome,xp,criado_em) VALUES(?,?,?,?)').run(id, id, xp, agora);
 return { id, nome: id, xp, papel: 'membro', suspenso: false, criadoEm: 1 };
}
const pontos = id => sqlite.prepare('SELECT pontos FROM pontos_categoria WHERE usuario_id=? AND categoria=?').get(id, cats[0])?.pontos || 0;
const assistir = (id, episodio, segundos) => sqlite.prepare('INSERT INTO tempo_episodio VALUES(?,?,?) ON CONFLICT DO UPDATE SET segundos=excluded.segundos').run(id, episodio, segundos);

test('todo gênero do acervo tem emblema e as metas sobem em degraus largos', () => {
 for (const t of acervo) for (const g of t.generos) assert.equal(categoriasDoTitulo([g]).length, 1, g);
 assert.equal(new Set(CATEGORIAS.map(c => c.id)).size, 14);
 METAS_CATEGORIA.slice(1).forEach((m, i) => assert.ok(m >= METAS_CATEGORIA[i] * 2));
});
test('pontos vêm só do que foi feito, dividem entre categorias, têm teto e não caem', async () => {
 const u = pessoa('pontua');
 await listarNotificacoes(db, u); assert.equal(pontos(u.id), 0);
 assistir(u.id, 'e1', 24 * 60); await listarNotificacoes(db, u);
 assert.equal(pontos(u.id), Math.floor((24 + 10) / n + .001));
 assistir(u.id, 'e1', 24 * 60 * 500); await listarNotificacoes(db, u);
 const teto = Math.floor((24 * 4 + 10 + 8 * 3) / n + .001);
 assert.equal(pontos(u.id), teto);
 for (let i = 0; i < 4; i++) await compartilharAnime(db, u, { tituloId: anime.id });
 await listarNotificacoes(db, u); assert.equal(pontos(u.id), Math.floor((24 * 4 + 10 + 24 + 6) / n + .001));
 sqlite.prepare('DELETE FROM tempo_episodio WHERE usuario_id=?').run(u.id);
 await listarNotificacoes(db, u); assert.ok(pontos(u.id) > teto - 1);
 await assert.rejects(compartilharAnime(db, u, { tituloId: 'nao-existe' }));
});
test('nenhuma parte da soma passa do limite de cinco blocos por UNION do D1', async () => {
 const { SQLiteAsyncDialect } = await import('drizzle-orm/sqlite-core'), { sincronizarConquistas } = await import('./conquistas.ts');
 for (const q of sincronizarConquistas('x', '[]')) {
  const partes = [1];
  for (const [t] of new SQLiteAsyncDialect().sqlToQuery(q).sql.matchAll(/\(|\)|\bunion\b/gi)) {
   if (t === '(') partes.push(1); else if (t === ')') partes.pop(); else assert.ok(++partes[partes.length - 1] <= 5);
  }
 }
});
test('tempo assistido conta no máximo um minuto por minuto', async () => {
 const u = pessoa('rapido');
 for (let i = 0; i < 6; i++) await somarCalor(db, u, { episodioId: 'e1', faixas: [[i, 60]] });
 assert.equal(sqlite.prepare('SELECT segundos FROM tempo_episodio WHERE usuario_id=?').get(u.id).segundos, 60);
});
test('marcos avisam uma vez cada, sem enxurrada na estreia, e somem quando o emblema chega', async () => {
 const antigo = pessoa('antigo', 60); sqlite.prepare('INSERT INTO pontos_categoria VALUES(?,?,120)').run(antigo.id, cats[0]);
 await listarNotificacoes(db, antigo); assert.deepEqual(await listarMarcos(db, antigo), []);
 const u = pessoa('marcos'), chave = `cat-${cats[0]}-1`, por = p => sqlite.prepare('INSERT INTO pontos_categoria VALUES(?,?,?) ON CONFLICT DO UPDATE SET pontos=excluded.pontos').run(u.id, cats[0], p);
 const meus = async () => { await listarNotificacoes(db, u); return (await listarMarcos(db, u)).filter(m => m.chave === chave).map(m => ({ ...m })); };
 await meus(); por(38); assert.deepEqual(await meus(), [{ chave, marco: 25, atual: 38 }]);
 await verMarcos(db, u, { chaves: [chave] }); assert.deepEqual(await meus(), []);
 por(120); assert.deepEqual(await meus(), [{ chave, marco: 75, atual: 120 }]);
 por(150); assert.deepEqual(await meus(), []);
 assert.ok(sqlite.prepare('SELECT 1 FROM conquistas_usuario WHERE usuario_id=? AND badge_id=?').get(u.id, chave));
 sqlite.prepare('UPDATE usuarios SET xp=155 WHERE id=?').run(u.id); u.xp = 155; await listarNotificacoes(db, u);
 assert.deepEqual((await listarMarcos(db, u)).filter(m => m.chave.startsWith('nivel:')).map(m => ({ ...m })), [{ chave: 'nivel:2', marco: 50, atual: 55 }]);
 await assert.rejects(verMarcos(db, u, { chaves: ["x' or 1=1"] }));
});
test('chat anuncia o prêmio só depois do baú, junta o mesmo momento e respeita privacidade', async () => {
 const u = pessoa('premiado', 450), leitor = pessoa('leitor');
 sqlite.prepare("INSERT OR IGNORE INTO perfis_sociais(usuario_id,handle,atualizado_em) VALUES('premiado','premiado',1)").run();
 const lista = await listarNotificacoes(db, u), dele = async () => (await listarChatGlobal(db, leitor)).anuncios.filter(a => a.autor.id === u.id);
 assert.equal((await dele()).length, 0);
 await verNotificacoes(db, u, { ids: lista.map(x => x.id), celebrar: true });
 const avisos = await dele();
 assert.equal(avisos.filter(a => a.nivel).length, 1); assert.equal(avisos.find(a => a.nivel).nivel, 5);
 assert.equal(avisos.filter(a => a.badgeId).length, 1);
 sqlite.prepare("UPDATE perfis_sociais SET mostrar_conquistas=0 WHERE usuario_id='premiado'").run();
 assert.equal((await dele()).length, 0);
});
