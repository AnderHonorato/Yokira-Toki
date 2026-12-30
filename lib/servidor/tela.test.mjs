import test from 'node:test';
import assert from 'node:assert/strict';
import { TELA_PADRAO, festaDe, normalizarTela } from '../tela.ts';

test('ajuste de tela estragado volta ao padrão, e o válido é mantido', () => {
 for (const v of [null, 'x', 3, [], { largura: 'zzz', tamanho: 900, contraste: 'sim' }]) assert.deepEqual(normalizarTela(v), TELA_PADRAO);
 const meu = { estilo: 'cinema', festa: 'natal', largura: 'cheia', tamanho: 125, contraste: true, calma: true, luz: false, vidro: true, pet: true };
 assert.deepEqual(normalizarTela(meu), meu);
});
test('a festa automática segue a data, e a escolha da pessoa vale mais', () => {
 const em = (a, m, d) => festaDe('auto', new Date(a, m - 1, d));
 assert.deepEqual([em(2026, 11, 30), em(2026, 12, 1), em(2026, 12, 26), em(2026, 12, 27), em(2026, 12, 31), em(2027, 1, 6), em(2027, 1, 7), em(2027, 1, 31), em(2027, 2, 1)], ['', 'natal', 'natal', 'anonovo', 'anonovo', 'anonovo', 'verao', 'verao', '']);
 assert.equal(festaDe('nenhuma', new Date(2026, 11, 31)), ''); assert.equal(festaDe('natal', new Date(2026, 5, 1)), 'natal'); assert.equal(normalizarTela({ festa: 'verao' }).festa, 'verao');
});
