import assert from 'node:assert/strict';
import test from 'node:test';
import './chat-global-fixture.mjs';
const { buscar, distancia, ehNovo, encaixe, guiaDeEstacoes, idDoTrailer, ordemParaAssistir, relacionados, vitrine } = await import('../acervo-util.ts');
const { jogar, novaPartida, verPartida } = await import('../jogos-visitante.ts');
const { catalogo } = await import('../catalogo.ts');
const { validarAlteracaoAcervo } = await import('./validacao-acervo.ts');
const t = (id, o = {}) => ({ id, nome: id, sinopse: 'Uma história qualquer.', ano: 2020, nota: 5, generos: ['Ação'], status: 'Completo', tipo: 'Série', ...o });
test('busca aceita erro de digitação e outros nomes, e não acha o que não tem a ver', () => {
 const dados = [t('1', { nome: 'Attack on Titan', nomes: 'Shingeki no Kyojin, SNK, Ataque dos Titãs' }), t('2', { nome: 'Frieren' }), t('3', { nome: 'Fullmetal Alchemist: Brotherhood' }), t('4', { nome: 'One Piece' })];
 const ids = q => buscar(dados, q).map(x => x.id);
 assert.deepEqual(ids('shingeki'), ['1']); assert.deepEqual(ids('titas'), ['1']); assert.deepEqual(ids('snk'), ['1']);
 assert.deepEqual(ids('frieran'), ['2']); assert.deepEqual(ids('firere'), ['2']); assert.deepEqual(ids('full metal'), ['3']); assert.deepEqual(ids('fulmetal alquemist'), ['3']);
 assert.deepEqual(ids('onepiece'), ['4']); assert.deepEqual(ids('zzzzz'), []); assert.deepEqual(ids('xyz'), []);
 assert.equal(distancia('ab', 'ba', 1), 1); assert.ok(encaixe(dados[1], 'frieren') > encaixe(dados[1], 'friern'));
});
test('novo vale por duas semanas e a vitrine põe o recém-criado na frente', () => {
 const agora = 1e12, dados = [...Array.from({ length: 20 }, (_, i) => t('v' + i)), t('novo', { adicionadoEm: agora - 1000 })];
 assert.equal(vitrine(dados, 12)[0].id, 'novo'); assert.equal(vitrine(dados, 12).length, 12);
 assert.ok(ehNovo({ adicionadoEm: agora - 1000 }, agora)); assert.ok(!ehNovo({ adicionadoEm: agora - 15 * 864e5 }, agora)); assert.ok(!ehNovo({}, agora));
});
test('relacionados variam e não repetem a própria franquia', () => {
 const eu = t('eu', { generos: ['Ação', 'Drama'], franquia: 'X' }), dados = [eu, t('irmao', { generos: ['Ação', 'Drama'], franquia: 'x' }), ...['a', 'b', 'c', 'd'].map(i => t(i, { generos: ['Ação', 'Drama'], nota: 9 })), t('e', { generos: ['Drama'] }), t('f', { generos: ['Comédia', 'Drama'] }), t('g', { generos: ['Esporte'] })];
 const r = relacionados(eu, dados, [], 4).map(x => x.id);
 assert.equal(r.length, 4); assert.ok(r.includes('e') && r.includes('f')); assert.ok(!r.includes('irmao') && !r.includes('g') && !r.includes('eu'));
});
test('ordem para assistir e guia por estação', () => {
 const a = t('a', { franquia: 'Saga', ordem: 2 }), b = t('b', { franquia: 'saga ', ordem: 1 }), c = t('c', { franquia: 'Saga', ano: 2019 });
 assert.deepEqual(ordemParaAssistir(a, [a, b, c, t('z')]).map(x => x.id), ['b', 'a', 'c']); assert.deepEqual(ordemParaAssistir(t('z'), [t('z')]), []);
 assert.deepEqual(guiaDeEstacoes([t('1', { ano: 2026, estacao: 'Outono' }), t('2', { ano: 2026, estacao: 'Inverno' }), t('3', { ano: 2025 })]).map(g => g.nome), ['Outono 2026', 'Inverno 2026', '2025']);
});
test('trailer só do YouTube', () => {
 assert.equal(idDoTrailer('https://www.youtube.com/watch?v=abcdefghijk&t=3'), 'abcdefghijk'); assert.equal(idDoTrailer('https://youtu.be/abcdefghijk'), 'abcdefghijk');
 assert.equal(idDoTrailer('https://exemplo.com/watch?v=abcdefghijk'), ''); assert.equal(idDoTrailer('javascript:alert(1)'), ''); assert.equal(idDoTrailer(undefined), '');
});
test('jogos do visitante terminam e nunca entregam a resposta antes', () => {
 let p = novaPartida('adivinhe', catalogo); assert.equal(verPartida(p).respostaId, undefined);
 const errado = catalogo.find(x => x.id !== p.alvo.id).id; for (let i = 0; i < 6; i++) p = jogar(p, errado).partida;
 assert.equal(verPartida(p).concluido, true); assert.equal(verPartida(p).ganhou, false); assert.equal(verPartida(p).respostaId, p.alvo.id);
 p = novaPartida('quiz', catalogo); for (let i = 0; i < 5; i++) { const o = verPartida(p).pergunta.opcoes; assert.equal(new Set(o).size, 4); const r = jogar(p, p.perguntas[i].alvo.id); assert.equal(r.jogo.ultima.acertou, true); p = r.partida; }
 assert.deepEqual([verPartida(p).concluido, verPartida(p).pontos], [true, 5]);
 p = novaPartida('torneio', catalogo); let n = 0; while (!verPartida(p).campeaoId && n < 20) { p = jogar(p, verPartida(p).par[0]).partida; n++; } assert.equal(n, 7);
});
test('ficha aceita os campos novos e recusa valores errados', () => {
 const { id: _, ...dados } = catalogo[0], v = extra => validarAlteracaoAcervo({ tipo: 'titulo', alvoId: '1', oculto: false, motivo: 'teste', dados: { ...dados, ...extra } }).dados;
 const ok = v({ nomes: 'Bleach TYBW', trailer: 'https://youtu.be/abcdefghijk', classificacao: '16', franquia: 'Bleach', ordem: 2, estacao: 'Outono', adicionadoEm: 5 });
 assert.deepEqual([ok.classificacao, ok.ordem, ok.estacao, ok.adicionadoEm], ['16', 2, 'Outono', 5]); assert.equal(v({}).trailer, undefined);
 for (const ruim of [{ trailer: 'https://exemplo.com/x' }, { classificacao: '17' }, { estacao: 'Chuva' }, { ordem: 0 }, { nada: 1 }]) assert.throws(() => v(ruim));
});

test('arquivo do calendário segue o formato e escapa o nome', async () => {
 const { montarIcs } = await import('../calendario-ics.ts');
 const ics = montarIcs([{ tituloId: '1', episodio: 3, quando: Date.UTC(2027, 0, 2, 21, 30), nome: 'Um nome, bem; comprido ' + 'ção '.repeat(30), minutos: 24, link: 'https://exemplo.com/anime/a' }], 0);
 assert.match(ics, /DTSTART:20270102T213000Z\r\nDTEND:20270102T215400Z/); assert.ok(ics.includes('Um nome\\, bem\\;'));
 for (const l of ics.split('\r\n')) assert.ok(new TextEncoder().encode(l).length <= 75);
});
test('nota da comunidade ignora suspensos; situação do anime diz o que já foi visto', async () => {
 const { sqlite, db, usuario, limpar } = await import('./chat-global-fixture.mjs'), { leituras } = await import('./comunidade-api.ts'), { esquecerNotas } = await import('./notas-comunidade.ts');
 limpar(); esquecerNotas(); const [a, b, c] = [2, 3, 4].map(usuario);
 for (const [u, nota] of [[a, 9], [b, 6], [c, 1]]) sqlite.prepare('insert or replace into lista(usuario_id,titulo_id,criado_em,nota) values(?,?,1,?)').run(u.id, '1', nota);
 sqlite.prepare('update usuarios set suspenso=1 where id=?').run(c.id);
 assert.deepEqual((await leituras.notas(db, null, new URLSearchParams())).notas['1'], [7.5, 2]);
 const r = await leituras.continuar(db, a, new URLSearchParams({ tituloId: '1' })); assert.deepEqual([r.vistos, r.parados], [[], {}]);
});
