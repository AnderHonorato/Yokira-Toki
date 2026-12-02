import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analisarResultadosBusca, buscarFontesAnime } from './busca-fontes-anime.ts';

test('aceita apenas links HTTPS dos domínios de anime configurados', () => {
    const html = `
      <div class="result results_links">
        <a class="result__a" href="https://www.superanimes.org/anime/one-piece/123">One Piece</a>
        <a class="result__snippet">Episódios dublados e legendados.</a>
      </div>
      <div class="result results_links">
        <a class="result__a" href="https://malicioso.example/embed/1">player</a>
      </div>
      <div class="result results_links">
        <a class="result__a" href="http://redecanais.now/anime/1">HTTP não permitido</a>
      </div>`;
    const itens = analisarResultadosBusca(html, ['superanimes.org', 'redecanais.now'], 'SuperAnimes');
    assert.equal(itens.length, 1);
    assert.equal(itens[0].titulo, 'One Piece');
    assert.equal(itens[0].url, 'https://www.superanimes.org/anime/one-piece/123');
    assert.match(itens[0].resumo, /Episódios/);
});

test('resolve redirecionador do mecanismo de busca e remove duplicatas', () => {
    const destino = encodeURIComponent('https://redecanais.now/anime/naruto');
    const html = `<div class="result"><a class="result__a" href="https://duckduckgo.com/l/?uddg=${destino}">Naruto</a></div>
      <div class="result"><a class="result__a" href="https://redecanais.now/anime/naruto">Naruto duplicado</a></div>`;
    const itens = analisarResultadosBusca(html, ['redecanais.now'], 'RedeCanais');
    assert.equal(itens.length, 1);
    assert.equal(itens[0].url, 'https://redecanais.now/anime/naruto');
});

test('consulta provedores em paralelo, limita o tamanho da consulta e ignora falha isolada', async () => {
    const chamadas: string[] = [];
    const fakeFetch = async (input: RequestInfo | URL) => {
        const url = String(input); chamadas.push(url);
        if (url.includes('redecanais.now')) throw new Error('indisponível');
        return new Response('<div class="result"><a class="result__a" href="https://superanimes.org/anime/bleach">Bleach</a></div>', { status: 200 });
    };
    const itens = await buscarFontesAnime('  Bleach   dublado  ', fakeFetch as typeof fetch);
    assert.equal(chamadas.length, 2);
    assert.equal(itens.length, 1);
    assert.match(chamadas[0] + chamadas[1], /Bleach\+dublado/);
});

test('recusa consultas vazias ou curtas sem acessar a rede', async () => {
    let chamadas = 0;
    await assert.rejects(() => buscarFontesAnime(' ', async () => { chamadas++; return new Response(''); }), /Digite/);
    assert.equal(chamadas, 0);
});
