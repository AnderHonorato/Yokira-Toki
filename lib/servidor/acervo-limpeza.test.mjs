import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const sqlite = new DatabaseSync(':memory:');
sqlite.exec('PRAGMA foreign_keys=ON');
const pasta = new URL('../../drizzle/', import.meta.url);
for (const file of readdirSync(pasta).filter(f => f.endsWith('.sql')).sort()) sqlite.exec(readFileSync(new URL(file, pasta), 'utf8'));
class Prepared {
    constructor(query, params = []) { this.query = query; this.params = params; }
    bind(...params) { return new Prepared(this.query, params); }
    async raw() { const stmt = sqlite.prepare(this.query); stmt.setReturnArrays(true); return stmt.all(...this.params); }
    async all() { return { success: true, results: sqlite.prepare(this.query).all(...this.params), meta: {} }; }
    async run() { const result = sqlite.prepare(this.query).run(...this.params); return { success: true, results: [], meta: { changes: Number(result.changes) } }; }
}
globalThis.__acervoEnv = { DB: { prepare(query) { return new Prepared(query); }, async batch(stmts) {
    sqlite.exec('BEGIN');
    try { const result = []; for (const stmt of stmts) result.push(await stmt.all()); sqlite.exec('COMMIT'); return result; }
    catch (error) { sqlite.exec('ROLLBACK'); throw error; }
} } };
registerHooks({ resolve(specifier, context, next) {
    if (specifier === 'cloudflare:workers') return { url: 'data:text/javascript,export const env=globalThis.__acervoEnv', shortCircuit: true };
    try { return next(specifier, context); }
    catch (error) { if (specifier.startsWith('.')) for (const suffix of ['.ts', '/index.ts']) { const url = new URL(specifier + suffix, context.parentURL); if (existsSync(url)) return next(url.href, context); } throw error; }
} });
const { getDb } = await import('../../db/index.ts');
const { obterAcervo } = await import('./catalogo-administrativo.ts');
const { leiturasEquipe, escritasEquipe } = await import('./acervo-limpeza.ts');
const db = getDb(), agora = Date.now();
for (const [id, papel] of [['admin', 'administrador'], ['mod', 'moderador'], ['membro', 'membro']]) sqlite.prepare('insert into usuarios(id,nome,papel,criado_em) values (?,?,?,?)').run(id, id, papel, agora);
const admin = { id: 'admin', papel: 'administrador', suspenso: false };
const visiveis = async () => (await obterAcervo(db)).catalogo.map(t => t.id);
const episodio = (id, titulo, publicado, arquivado = 0) => sqlite.prepare("insert into episodios(id,titulo_id,numero,titulo,duracao,video_url,publicado,arquivado,criado_em,atualizado_em) values (?,?,1,'Ep',24,'/v.mp4',?,?,?,?)").run(id, titulo, publicado, arquivado, agora, agora);

test('só administrador ativo limpa o acervo', async () => {
 for (const u of [null, { id: 'membro', papel: 'membro' }, { id: 'mod', papel: 'moderador' }, { ...admin, suspenso: true }]) for (const f of [() => leiturasEquipe['acervo-vazios'](db, u, new URL('https://a.b')), () => escritasEquipe['acervo-limpar'](db, u, {}), () => escritasEquipe['acervo-voltar'](db, u, {})]) await assert.rejects(async () => f(), e => e.status === 403);
});
test('limpa só os sem vídeo nem trailer, registra e traz de volta', async () => {
 const antes = await visiveis(), semTrailer = (await obterAcervo(db)).catalogo.filter(t => !t.trailer).map(t => t.id); assert.ok(semTrailer.length >= 2);
 episodio('a', antes[0], 1); episodio('b', semTrailer[0], 0); episodio('c', semTrailer[1], 1, 1);
 assert.equal((await escritasEquipe['acervo-limpar'](db, admin, {})).total, semTrailer.length);
 assert.deepEqual(await visiveis(), antes.filter(id => !semTrailer.includes(id)));
 await assert.rejects(async () => escritasEquipe['acervo-limpar'](db, admin, {}));
 sqlite.exec("update episodios set publicado=1 where id='b'");
 assert.equal((await escritasEquipe['acervo-voltar'](db, admin, { apenasComVideo: true })).total, 1);
 assert.equal((await escritasEquipe['acervo-voltar'](db, admin, {})).total, semTrailer.length - 1);
 assert.deepEqual((await visiveis()).sort(), [...antes].sort());
 assert.equal(sqlite.prepare("select count(*) n from registros_moderacao").get().n, 3);
});
