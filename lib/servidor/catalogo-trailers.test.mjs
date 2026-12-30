import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync } from 'node:fs';
import { sqlite, db } from './chat-global-fixture.mjs';
const { TRAILERS } = await import('../catalogo-trailers.ts');
const { catalogo } = await import('../catalogo.ts');
const { PISTAS } = await import('../pistas.ts');
const { buscar, porDescricao, idDoTrailer } = await import('../acervo-util.ts');
const { obterAcervo } = await import('./catalogo-administrativo.ts');
const { validarAlteracaoAcervo } = await import('./validacao-acervo.ts');
test('cada ficha é válida, única e tem as imagens', () => {
 for (const k of ['id', 'slug', 'nome']) assert.equal(new Set(catalogo.map(t => t[k])).size, catalogo.length, k);
 assert.equal(new Set(TRAILERS.map(t => t.trailer)).size, TRAILERS.length);
 const generos = new Set(catalogo.slice(0, 20).flatMap(t => t.generos));
 for (const t of TRAILERS) {
  const { id, ...dados } = catalogo.find(c => c.slug === t.slug); assert.equal(validarAlteracaoAcervo({ tipo: 'titulo', alvoId: id, dados, oculto: false, motivo: 'teste' }).dados.slug, t.slug);
  assert.equal(idDoTrailer(dados.trailer), t.trailer); assert.ok(t.episodios > 0 && t.nota > 0 && t.sinopse.length > 80, t.slug); assert.ok(t.generos.every(g => generos.has(g)), t.slug);
  for (const a of [`arte/${t.slug}.webp`, `arte/partilha/${t.slug}.jpg`]) assert.ok(existsSync(new URL('../../public/' + a, import.meta.url)), a);
 }
 const slugs = new Set(catalogo.map(t => t.slug)); for (const p of PISTAS) if (p.slug) assert.ok(slugs.has(p.slug), p.slug);
 const fora = PISTAS.filter(p => !p.slug).map(p => p.nome.toLowerCase()); for (const t of TRAILERS) assert.ok(!fora.includes(t.nome.toLowerCase()), `${t.nome} já está no acervo: ponha o slug na pista`);
});
test('o selo segue os episódios, e a equipe vence um título repetido', async () => {
 const antes = (await obterAcervo(db)).catalogo, um = antes.find(t => t.id === '1'); assert.equal(um.semVideo, undefined); assert.equal(antes.find(t => t.slug === 'death-note').semVideo, true);
 assert.ok((await obterAcervo(db, true)).catalogo.every(t => t.semVideo === undefined));
 sqlite.exec("update episodios set estreia_em=99999999999999 where id='chat-ep'"); assert.equal((await obterAcervo(db)).catalogo.find(t => t.id === '1').semVideo, true); sqlite.exec("update episodios set estreia_em=null where id='chat-ep'");
 const { id, ...dados } = catalogo.find(t => t.slug === 'death-note'); sqlite.prepare("insert into sobreposicoes_conteudo(tipo,alvo_id,dados,oculto) values('titulo','da-equipe',?,0)").run(JSON.stringify({ ...dados, nome: 'Death Note da equipe' }));
 assert.deepEqual((await obterAcervo(db)).catalogo.filter(t => t.slug === 'death-note').map(t => t.id), ['da-equipe']); assert.ok(id);
});
test('busca pelos nomes e pela descrição', () => {
 const n = q => buscar(catalogo, q).map(t => t.slug); assert.equal(n('shingeki')[0], 'attack-on-titan'); assert.equal(n('boku no hero')[0], 'my-hero-academia'); assert.equal(n('kimetsu')[0], 'demon-slayer');
 assert.equal(porDescricao(catalogo, 'assassino aposentado que tem mercadinho').acervo[0].slug, 'sakamoto-days'); assert.equal(porDescricao(catalogo, 'caderno que mata').acervo[0].slug, 'death-note');
});
