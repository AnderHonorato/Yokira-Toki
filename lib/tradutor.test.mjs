import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { montarTradutor } from './tradutor.ts';
const ler = i => JSON.parse(readFileSync(new URL(`./idiomas/${i}.json`, import.meta.url), 'utf8'));
const en = montarTradutor(ler('en')), es = montarTradutor(ler('es'));
test('traduz textos exatos, com números e com palavras do site', () => {
 assert.equal(en('Minha lista'), 'My list'); assert.equal(es('Continuar assistindo'), 'Seguir viendo');
 assert.equal(en(' Faltam 3 dias '), ' 3 days left '); assert.equal(en('2 de 6 etapas'), '2 of 6 steps'); assert.equal(es('Assistir Naruto'), 'Ver Naruto');
 assert.equal(en('Ação · Drama'), 'Action · Drama'); assert.equal(en('Tirar One Piece dos favoritos'), 'Remove One Piece from favorites');
 assert.equal(en('Some 150 pontos em Ação.'), 'Earn 150 points in Action.');
});
test('não mexe em frases de gente nem em números', () => {
 for (const t of ['fim de semana: top', 'casa de praia', 'Ander', '12:30', 'Vi hoje de manhã e amei', '']) assert.equal(en(t), null, t);
});
test('traduzir de novo o que já foi traduzido não muda nada', () => {
 for (const i of ['en', 'es']) { const d = ler(i), t = montarTradutor(d); for (const v of Object.values(d)) if (!v.includes('{}')) { const de = t(v); if (de !== null) assert.equal(t(de) ?? de, de, `${v} → ${de}`); } }
});
test('os dois idiomas guardam os mesmos espaços e nenhum vazio', () => {
 for (const i of ['en', 'es']) for (const [k, v] of Object.entries(ler(i))) { assert.ok(v.trim(), k); assert.equal(k.split('{}').length, v.split('{}').length, k); }
});
