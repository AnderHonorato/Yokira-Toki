import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ resolve(e, c, n) { try { return n(e, c); } catch (erro) { if (e.startsWith('.')) { const u = new URL(e + '.ts', c.parentURL); if (existsSync(u)) return n(u.href, c); } throw erro; } } });
const { recorteDoAcervo, filtrarAcervo, POR_VEZ } = await import('./acervo-partes.ts');
const { recentes, relacionados, ordemParaAssistir, vitrine } = await import('./acervo-util.ts');
const G = ['Ação', 'Drama', 'Comédia', 'Romance', 'Esporte', 'Terror'];
const dados = Array.from({ length: 900 }, (_, i) => ({ id: 'i' + i, slug: 'anime-' + i, nome: 'Anime ' + (i * 7919 % 900), sinopse: 'Uma história.', ano: 1990 + i % 37, nota: (i * 31 % 100) / 10, generos: [G[i % 6], G[(i * 5 + 1) % 6]].filter((g, k, l) => l.indexOf(g) === k), tipo: i % 9 ? 'Série' : 'Filme', status: i % 11 ? 'Completo' : i % 2 ? 'Em breve' : 'Em exibição', ...(i % 4 ? { adicionadoEm: 1e12 + (i * 37 % 900) * 1e6 } : {}), ...(i > 40 && i < 46 ? { franquia: 'Saga', ordem: i } : {}) }));
const acervo = { catalogo: dados, editoriais: [] }, parte = q => recorteDoAcervo(acervo, new URLSearchParams(q)), ids = l => l.map(t => t.id);
test('a página inicial leva pouco e mostra o mesmo que mostraria com a lista inteira', () => {
 const r = parte(''); assert.equal(r.total, 900); assert.ok(r.catalogo.length <= 65, String(r.catalogo.length));
 for (const conta of [l => [...l].sort((a, b) => b.nota - a.nota).slice(0, 4), l => l.filter(t => t.status === 'Em exibição').slice(0, 6), l => l.filter(t => t.status === 'Em breve').slice(0, 3), l => recentes(l), l => l.filter(t => !recentes(l).includes(t)).slice(0, 12), l => vitrine(l, 12), l => l.slice(0, 5)]) assert.deepEqual(ids(conta(r.catalogo)), ids(conta(dados)));
});
test('o acervo abre com a primeira leva certa em qualquer filtro', () => {
 for (const f of [{}, { genero: 'Drama' }, { ordem: 'nome' }, { ordem: 'ano', tipo: 'Filme' }, { q: 'anime 12' }, { genero: 'Drama', status: 'Em breve' }]) {
  const r = parte({ p: 'catalogo', ...f }), todos = filtrarAcervo(dados, f); assert.equal(r.total, todos.length); assert.deepEqual(ids(filtrarAcervo(r.catalogo, f)), ids(todos.slice(0, POR_VEZ)));
 }
 assert.deepEqual([parte({ p: 'catalogo', q: 'xyzwk qqq' }).total, parte({ p: 'catalogo', q: 'xyzwk qqq' }).catalogo.length], [0, 0]);
});
test('a página do anime leva o título, a franquia e os parecidos', () => {
 const t = dados[43], r = parte({ p: 'titulo', id: t.slug }); assert.ok(r.catalogo.length < 15);
 assert.deepEqual(ids(relacionados(t, r.catalogo, [])), ids(relacionados(t, dados, []))); assert.deepEqual(ids(ordemParaAssistir(t, r.catalogo)), ids(ordemParaAssistir(t, dados)));
 assert.ok(parte({ p: 'player', id: 'i700' }).catalogo.some(x => x.id === 'i700')); assert.equal(parte({ p: 'top100' }).catalogo.length, 100);
});
test('catálogo pequeno vai inteiro, sem segunda leitura', () => { const poucos = { catalogo: dados.slice(0, 8), editoriais: [] }; assert.equal(recorteDoAcervo(poucos, new URLSearchParams()).total, undefined); });
