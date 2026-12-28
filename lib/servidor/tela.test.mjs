import test from 'node:test';
import assert from 'node:assert/strict';
import { TELA_PADRAO, normalizarTela } from '../tela.ts';

test('ajuste de tela estragado volta ao padrão, e o válido é mantido', () => {
 for (const v of [null, 'x', 3, [], { largura: 'zzz', tamanho: 900, contraste: 'sim' }]) assert.deepEqual(normalizarTela(v), TELA_PADRAO);
 const meu = { largura: 'cheia', tamanho: 125, contraste: true, calma: true, luz: false };
 assert.deepEqual(normalizarTela(meu), meu);
});
