import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

registerHooks({ resolve(alvo, contexto, seguir) { return seguir(/^\.\/[a-z-]+$/.test(alvo) ? alvo + '.ts' : alvo, contexto); } });
const { conquistas, RARIDADES } = await import('../conquistas.ts');
const { fraseEmblema, lancamentoEmblema } = await import('../emblemas.ts');

const arquivo = nome => existsSync(new URL(`../../public/emblemas/${nome}.webp`, import.meta.url));
test('todo emblema tem arte em camadas, frase própria e data de lançamento', () => {
 const comAsas = { lua: 3, dragao: 3, oni: 3, fenix: 1, objeto: 2 }, frases = new Set();
 for (const c of conquistas) {
  assert.ok(arquivo(`${c.badgeId}-c`) && arquivo(`${c.badgeId}-p`), c.badgeId);
  const unico = c.familia !== 'boas-vindas' && conquistas.filter(o => o.familia === c.familia).length === 1;
  const n = unico ? RARIDADES.indexOf(c.raridade) + 1 : c.estagio;
  assert.equal(arquivo(`${c.badgeId}-a`), n >= comAsas[c.forma], `asas de ${c.badgeId}`);
  assert.notEqual(fraseEmblema(c.familia), fraseEmblema('inexistente'), c.familia); frases.add(fraseEmblema(c.familia));
  assert.match(lancamentoEmblema(c.badgeId), /^2026-12-(02|28|29)$/);
 }
 assert.equal(frases.size, new Set(conquistas.map(c => c.familia)).size);
});
test('níveis, molduras e baú têm todos os arquivos', () => {
 for (let i = 0; i < 9; i++) for (const camada of ['a', 'c', 'p']) assert.ok(arquivo(`nivel-${i}-${camada}`), `nivel-${i}-${camada}`);
 for (const m of ['essencial', 'cristal', 'prisma', 'vinculo', 'ametista', 'soberana', 'dragao', 'eterna', 'jade', 'infinita']) assert.ok(arquivo(`moldura-${m}-c`) && arquivo(`moldura-${m}-p`), m);
 for (const m of ['prisma', 'ametista', 'dragao', 'eterna', 'jade', 'infinita']) assert.ok(arquivo(`moldura-${m}-a`), m);
 assert.ok(arquivo('bau-abre') && arquivo('bau-frente'));
});
