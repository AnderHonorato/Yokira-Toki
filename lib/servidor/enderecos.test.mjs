import test from 'node:test';
import assert from 'node:assert/strict';
import { lerEndereco, montarEndereco } from '../enderecos.ts';

const lista = [{ id: '1', slug: 'attack-on-titan', generos: ['Ação', 'Ficção científica'] }];
const montar = q => montarEndereco(new URLSearchParams(q), lista);
test('cada página pública tem um endereço limpo que volta ao mesmo lugar', () => {
 for (const [q, url] of [[{}, '/'], [{ p: 'titulo', id: '1' }, '/anime/attack-on-titan'], [{ p: 'catalogo' }, '/acervo'], [{ p: 'catalogo', genero: 'Ficção científica' }, '/genero/ficcao-cientifica'], [{ p: 'top100' }, '/top-100'], [{ p: 'catalogo', busca: 'x', genero: 'Ação' }, null]]) {
  const feito = montar(q); if (url) assert.equal(feito, url);
  const u = new URL(feito, 'https://a.b'), lido = lerEndereco(u.pathname, u.search, lista);
  for (const [k, v] of Object.entries(q)) assert.equal(k === 'id' ? 'attack-on-titan' : v, lido.get(k), feito + ' ' + k);
 }
});
test('o que é particular ou desconhecido não ganha endereço próprio', () => {
 assert.equal(montar({ p: 'perfil' }), '/?p=perfil');
 assert.equal(montar({ p: 'admin', s: 'usuarios' }), '/?p=admin&s=usuarios');
 assert.equal(montar({ p: 'titulo', id: 'zzz' }), '/?p=titulo&id=zzz');
});

test('matérias têm endereço próprio e vários gêneros não viram página de gênero', () => {
 assert.equal(montarEndereco(new URLSearchParams({ p: 'editorial', artigo: 'por-onde-comecar' }), []), '/editorial/por-onde-comecar');
 assert.equal(lerEndereco('/editorial/por-onde-comecar', '', []).get('artigo'), 'por-onde-comecar');
 assert.equal(montarEndereco(new URLSearchParams({ p: 'catalogo', genero: 'Ação,Drama' }), []), '/acervo?genero=A%C3%A7%C3%A3o%2CDrama');
 assert.equal(montarEndereco(new URLSearchParams({ p: 'catalogo', genero: 'Ação' }), []), '/genero/acao');
});
