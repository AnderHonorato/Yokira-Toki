import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
registerHooks({ resolve(alvo, contexto, seguir) { try { return seguir(alvo, contexto); } catch (e) { if (alvo.startsWith('.')) return seguir(alvo + '.ts', contexto); throw e; } } });
const { resumirNotificacoes } = await import('../notificacoes.ts');

let relogio = 0;
const aviso = (tipo, titulo, resto = {}) => ({ id: String(++relogio), tipo, titulo, descricao: '', destino: '/?p=perfil', criadoEm: relogio, lidaEm: 1, celebradaEm: 1, ...resto });

test('níveis seguidos viram uma linha com o nível mais alto', () => {
 const [g, ...resto] = resumirNotificacoes([aviso('nivel', 'Nível 140 alcançado'), aviso('nivel', 'Nível 142 alcançado', { lidaEm: null }), aviso('nivel', 'Nível 141 alcançado')]);
 assert.equal(resto.length, 0); assert.equal(g.itens.length, 3); assert.equal(g.nivel, 142); assert.equal(g.titulo, 'Você subiu de nível'); assert.equal(g.naoLida, true);
});
test('episódios do mesmo anime se juntam e levam ao primeiro que falta ver', () => {
 const ep = (anime, n) => aviso('aviso', `Episódio novo de ${anime}`, { origem: 'episodio', descricao: `Episódio ${n}`, destino: `/?p=player&id=1&episodio=e${n}` });
 const g = resumirNotificacoes([ep('Bleach', 5), ep('Bleach', 3), ep('Bleach', 4), ep('Naruto', 1)]);
 assert.equal(g.length, 2); const b = g.find(x => x.itens.length === 3);
 assert.equal(b.titulo, 'Episódios novos de Bleach'); assert.equal(b.descricao, 'Episódios 3, 4 e 5'); assert.match(b.destino, /episodio=e3$/);
});
test('destinos diferentes e avisos de dinheiro nunca somem dentro de um resumo', () => {
 const r = (post) => aviso('aviso', 'Responderam você no fórum', { origem: 'resposta', destino: `/?p=forum&post=${post}` });
 assert.equal(resumirNotificacoes([r('a'), r('a'), r('b')]).length, 2);
 const pagou = () => aviso('aviso', 'Alguém avisou um pagamento', { origem: 'pagou', destino: '/?p=admin' });
 assert.equal(resumirNotificacoes([pagou(), pagou()]).length, 2);
});
