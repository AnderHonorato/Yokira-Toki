import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { usuario } from './chat-global-fixture.mjs';

const { SO_VIDEOS, acaoDaEquipe, exigirEquipe, exigirEscrita, leiturasEquipe, escritasEquipe, leiturasAbertas, escritasAbertas } = await import('./acesso-equipe.ts');
const { leituras, escritas } = await import('./comunidade-api.ts');
const membro = { ...usuario(5), papel: 'membro', suspenso: false }, equipe = { ...membro, papel: 'moderador' };

test('para quem não é da equipe, ação da administração responde como ação que não existe', () => {
 for (const acao of ['moderacao', 'resumo-admin', 'salvar-acervo', 'alterar-papel', 'chat-comando', ...Object.keys(leiturasEquipe), ...Object.keys(escritasEquipe)]) {
  assert.ok(acaoDaEquipe(acao), acao);
  for (const quem of [null, membro, { ...membro, papel: 'editor' }, { ...equipe, suspenso: true }])
   assert.throws(() => exigirEquipe(quem, acao), e => e.status === 400 && e.message === 'Ação desconhecida.');
  assert.doesNotThrow(() => exigirEquipe({ ...equipe, papel: 'administrador' }, acao));
  if (SO_VIDEOS.has(acao)) assert.throws(() => exigirEquipe(equipe, acao)); else assert.doesNotThrow(() => exigirEquipe(equipe, acao));
 }
 assert.doesNotThrow(() => exigirEquipe(null, 'estado'));
});
test('nenhuma ação da equipe também está aberta, nem duas usam o mesmo nome', () => {
 for (const a of [...Object.keys(leiturasEquipe), ...Object.keys(escritasEquipe)]) assert.ok(!(a in leiturasAbertas) && !(a in escritasAbertas) && !(a in leituras) && !(a in escritas), a);
 for (const a of [...Object.keys(leiturasAbertas), ...Object.keys(escritasAbertas)]) assert.ok(!acaoDaEquipe(a) && !(a in leituras) && !(a in escritas), a);
});
test('o portão vem antes de qualquer leitura ou escrita na rota', () => {
 const rota = readFileSync(new URL('../../app/api/yokira/route.ts', import.meta.url), 'utf8'), [get, post] = rota.split('export async function POST');
 assert.ok(get.indexOf('acaoDaEquipe(acao)') > 0 && get.indexOf('acaoDaEquipe(acao)') < get.indexOf("acao === 'chat-global'"));
 assert.ok(post.indexOf('exigirEscrita(usuario, acao, ') > 0 && post.indexOf('exigirEscrita(usuario, acao, ') < post.indexOf('Object.hasOwn(escritas'));
});
test('nome com espaço, inventado ou herdado do objeto não passa do portão de escrita', () => {
 for (const acao of [' suspender-usuario', 'simular-evolucao ', ' jogo', 'inventada', 'constructor', 'toString', ''])
  for (const quem of [membro, { ...membro, suspenso: true }]) assert.throws(() => exigirEscrita(quem, acao), e => e.status === 400 && e.message === 'Ação desconhecida.', acao);
 for (const acao of ['jogo', 'publicar', 'sala-sincronizar', 'sala-expulsar', 'semana-votar', 'favoritar']) assert.doesNotThrow(() => exigirEscrita(membro, acao), acao);
});
