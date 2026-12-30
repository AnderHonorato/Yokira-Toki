import assert from 'node:assert/strict';
import test from 'node:test';
import './chat-global-fixture.mjs';
const { buscar, porDescricao } = await import('../acervo-util.ts');
const { catalogo } = await import('../catalogo.ts');
const { completarFicha, FICHAS, PISTAS } = await import('../pistas.ts');
const { idYoutube } = await import('../youtube.ts');
const { combina, CANAIS } = await import('../canais-oficiais.ts');
const { comReserva } = await import('./guardado.ts');
const { normalizarSite, SITE_PADRAO } = await import('../site-config.ts');
const { NOTAS } = await import('../notas.ts');
const dados = catalogo.map(completarFicha), nomes = q => buscar(dados, q).map(t => t.slug);
test('busca com erro, por outro nome e pela descrição', () => {
 assert.equal(nomes('frirem')[0], 'frieren'); assert.equal(nomes('Sousou no Frieren')[0], 'frieren'); assert.equal(nomes('kimi no na wa')[0], 'your-name');
 assert.equal(nomes('anime onde tem o personagem de cabelo amarelo')[0], 'naruto'); assert.equal(nomes('homem de olho vendado cabelo branco')[0], 'jujutsu-kaisen');
 assert.equal(porDescricao(dados, 'caderno que mata').acervo[0].slug, 'death-note'); assert.deepEqual(porDescricao(dados, 'futebol basquete jogador invisivel de cabelo azul').fora.slice(0, 1), ['Kuroko no Basket']); assert.deepEqual(nomes('xyzabc'), []); assert.deepEqual(porDescricao(dados, 'anime que tem').acervo, []);
});
test('fichas e pistas apontam para títulos que existem e trailers válidos', () => {
 const slugs = new Set(catalogo.map(t => t.slug));
 for (const [slug, f] of Object.entries(FICHAS)) { assert.ok(slugs.has(slug), slug); if (f.trailer) assert.match(f.trailer, /^[\w-]{11}$/); }
 for (const p of PISTAS) if (p.slug) assert.ok(slugs.has(p.slug), p.slug);
 assert.equal(completarFicha({ slug: 'frieren', trailer: 'meu', nomes: 'x' }).trailer, 'meu'); assert.equal(idYoutube(dados.find(t => t.slug === 'frieren').trailer), 'tR8YH0G67Rk');
});
test('a reserva responde na queda, mas não esconde uma recusa', async () => {
 const cair = async () => { throw new Error('D1'); }, calar = console.error; console.error = () => {};
 try {
  await assert.rejects(comReserva('nunca-lido', cair)); assert.equal(await comReserva('x', async () => 7), 7); assert.equal(await comReserva('x', cair), 7);
  await assert.rejects(comReserva('x', async () => { throw new TypeError('não pode'); }, e => e instanceof TypeError), /não pode/);
 } finally { console.error = calar; }
});
test('canais oficiais: todas as palavras de peso precisam bater', () => {
 assert.ok(combina('Frieren: Beyond Journey’s End | Episode 12', 'frieren 12')); assert.ok(!combina('Frieren Episode 120', 'frieren 12')); assert.ok(!combina('Naruto', 'frieren'));
 assert.equal(new Set(CANAIS.map(c => c.id)).size, CANAIS.length);
});
test('notas de atualização: em ordem e sem palavra técnica', () => {
 assert.deepEqual(NOTAS.map(n => n.data), [...NOTAS.map(n => n.data)].sort().reverse());
 assert.doesNotMatch(JSON.stringify(NOTAS), /banco|servidor|api\b|cloudflare|admin|deploy|token|cache|D1|código/i);
});
test('quem nunca mexeu na arrumação recebe a nova; o que a equipe mudou fica', () => {
 const velha = { inicio: { ordem: ['capa', 'banner', 'semana', 'jogos', 'catalogo', 'colunas'] }, menus: { comunidade: ['comunidade', 'clubes', 'forum', 'amizades', 'salas', 'jogos'] } };
 assert.deepEqual(normalizarSite(velha).inicio.ordem, SITE_PADRAO.inicio.ordem); assert.deepEqual(normalizarSite(velha).menus.comunidade, SITE_PADRAO.menus.comunidade);
 const minha = ['jogos', 'capa', 'banner', 'semana', 'catalogo', 'colunas']; assert.deepEqual(normalizarSite({ inicio: { ordem: minha } }).inicio.ordem, minha);
});
