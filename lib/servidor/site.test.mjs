import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { sqlite, db, usuario, limpar } from './chat-global-fixture.mjs';

const site = await import('./site.ts');
const { SITE_PADRAO, CORES, normalizarSite, sitePublico, situacaoDaPagina, doMenu, estiloDoSite, lerDestino, linkSeguro, problemasDoSite } = await import('../site-config.ts');
const { obterAcervo } = await import('./catalogo-administrativo.ts');
const { leiturasAbertas } = await import('./acesso-equipe.ts');
const admin = usuario(0), moderador = usuario(1), membro = usuario(5);
const salvar = (quem, mudar = {}, extra = {}) => site.escritasEquipe['site-salvar'](db, quem, { site: { ...structuredClone(SITE_PADRAO), ...mudar }, base: 0, ...extra });
const status = n => e => e.status === n;
beforeEach(() => { limpar(); sqlite.exec("delete from configuracoes; delete from registros_moderacao; delete from novidades_vistas; update usuarios set papel='administrador',suspenso=0 where id='chat-u0'"); });

test('sem nada salvo vale o site original, e normalizar o padrão não muda nada', async () => {
 assert.deepEqual(await site.lerSite(db), SITE_PADRAO);
 assert.deepEqual(normalizarSite(structuredClone(SITE_PADRAO)), SITE_PADRAO);
 assert.deepEqual(normalizarSite({}), SITE_PADRAO); assert.deepEqual(normalizarSite('lixo'), SITE_PADRAO);
 assert.equal(estiloDoSite(SITE_PADRAO), ''); assert.deepEqual(problemasDoSite(SITE_PADRAO), []);
 sqlite.exec("insert into configuracoes values('site','{quebrado',1)"); assert.deepEqual(await site.lerSite(db), SITE_PADRAO);
 assert.deepEqual(await site.lerSite({ all: async () => { throw new Error('sem banco'); } }), SITE_PADRAO);
});
test('só administrador ativo salva; o papel é reconferido no banco e a mudança fica registrada', async () => {
 await assert.rejects(salvar(moderador), status(403)); await assert.rejects(salvar(membro), status(403));
 await assert.rejects(site.leiturasEquipe['site-editor'](db, moderador, new URLSearchParams()), status(403));
 sqlite.exec("update usuarios set papel='membro' where id='chat-u0'"); await assert.rejects(salvar(admin), status(403));
 assert.equal(sqlite.prepare('select count(*) n from configuracoes').get().n, 0);
 sqlite.exec("update usuarios set papel='administrador' where id='chat-u0'");
 const r = await salvar(admin, { nome: 'Outro nome', recursos: { ...SITE_PADRAO.recursos, chat: false } });
 assert.equal((await site.lerSite(db)).nome, 'Outro nome');
 assert.match(sqlite.prepare("select motivo from registros_moderacao where acao='editar-site'").get().motivo, /Geral, Acesso, Chat global desligado/);
 await assert.rejects(salvar(admin, { nome: 'Atrasado' }), status(409));
 await salvar(admin, { nome: 'Em dia' }, { base: r.site.atualizadoEm }); assert.equal((await site.lerSite(db)).nome, 'Em dia');
});
test('recusa link inseguro, imagem de fora e texto grande; início, acervo e perfil nunca somem', async () => {
 for (const url of ['http://a.com', 'javascript:alert(1)', 'https://u:s@a.com', '//a.com', 'https://a b.com']) { assert.equal(linkSeguro(url), false, url); await assert.rejects(salvar(admin, { rodape: { texto: '', links: [{ rotulo: 'x', url }] } }), status(400)); }
 const aba = SITE_PADRAO.novidades.abas[0];
 await assert.rejects(salvar(admin, { novidades: { ...SITE_PADRAO.novidades, abas: [{ ...aba, imagem: 'https://fora.test/a.png' }] } }), status(400));
 await assert.rejects(salvar(admin, { nome: 'x'.repeat(25) }), status(400));
 const capa = (await obterAcervo(db)).catalogo[0].capa; await salvar(admin, { novidades: { ...SITE_PADRAO.novidades, abas: [{ ...aba, imagem: capa }] } });
 const s = normalizarSite({ menus: { principal: ['salas', 'salas', 'admin', 'inicio'], mais: [] }, ocultas: ['inicio', 'perfil', 'catalogo', 'agenda', 'admin'] });
 assert.deepEqual(s.menus.principal, ['catalogo', 'salas', 'inicio']); assert.deepEqual(s.menus.mais, ['perfil']); assert.deepEqual(s.ocultas, ['agenda']);
 assert.equal(lerDestino('/?p=admin'), null); assert.equal(lerDestino('https://x.com'), null); assert.deepEqual(lerDestino('/?p=titulo&id=2'), { pagina: 'titulo', params: { id: '2' } });
});
test('página criada depois do último salvamento entra no lugar de fábrica', () => {
 const s = normalizarSite({ menus: { mais: ['perfil'] }, conhecidas: Object.keys(SITE_PADRAO.recursos) });
 assert.ok(s.menus.mais.includes('agenda')); assert.ok(!s.menus.mais.includes('jogos'));
});
test('página escondida ou recurso desligado sai dos menus, e o servidor recusa quem não é da equipe', async () => {
 await salvar(admin, { ocultas: ['tier'], recursos: { chat: false, comentarios: false, clubes: false, salas: false, mural: false, jogos: false } });
 const s = await site.lerSite(db);
 assert.equal(situacaoDaPagina(s, 'tier'), 'oculta'); assert.equal(situacaoDaPagina(s, 'sala'), 'desligada'); assert.ok(!doMenu(s, 'mais').some(p => ['tier', 'chat', 'jogos'].includes(p)));
 for (const acao of ['chat-global-enviar', 'comentar-episodio', 'clube', 'sala-criar', 'recado', 'reagir', 'jogo', 'tierlist']) { await assert.rejects(site.conferirSite(db, membro, acao), status(403), acao); await site.conferirSite(db, moderador, acao); }
 for (const acao of ['lista', 'perfil', 'sala-sair', 'chat-apagar-minha', 'excluir-conta', 'publicar', 'constructor']) await site.conferirSite(db, membro, acao);
 await assert.rejects(site.conferirLeitura(db, async () => null, 'chat-global'), status(403)); await site.conferirLeitura(db, async () => moderador, 'chat-global');
 assert.match(estiloDoSite(s), /comentarios-ep/); assert.equal(estiloDoSite(s, true), '');
});
test('manutenção: equipe escreve, os outros recebem a mensagem e o cadastro fecha', async () => {
 await site.conferirCadastro(db);
 await salvar(admin, { manutencao: { ligada: true, mensagem: 'Volto às 20h' } });
 await assert.rejects(site.conferirSite(db, membro, 'lista'), e => e.status === 503 && e.message === 'Volto às 20h');
 await assert.rejects(site.conferirSite(db, { ...moderador, suspenso: true }, 'lista'), status(503));
 await site.conferirSite(db, moderador, 'lista'); await site.conferirSite(db, membro, 'excluir-conta'); await assert.rejects(site.conferirCadastro(db), status(403));
});
test('visitante só recebe o que precisa, e a versão evita repetir a configuração', async () => {
 const n = { ...SITE_PADRAO.novidades, ligada: false };
 const { site: salvo } = await salvar(admin, { novidades: n, manutencao: { ligada: false, mensagem: 'rascunho secreto' } });
 assert.equal(salvo.novidades.abas.length, 3); assert.deepEqual(sitePublico(salvo).novidades.abas, []);
 const v = await leiturasAbertas.vivo(db, null, new URLSearchParams()); assert.ok(!JSON.stringify(v).includes('rascunho secreto')); assert.ok(!('conhecidas' in v.site)); assert.ok(v.aparencia && Array.isArray(v.comunicados));
 assert.ok(!('site' in await leiturasAbertas.vivo(db, null, new URLSearchParams({ v: String(salvo.atualizadoEm) }))));
});
test('novidades: vista fica na conta e "mostrar de novo" vale para todos', async () => {
 const ler = () => site.leituras.novidades(db, membro, new URLSearchParams());
 await site.escritas['novidades-ver'](db, membro, {}); assert.equal((await ler()).vista, true); assert.equal((await site.leituras.novidades(db, null)).vista, false);
 const a = await salvar(admin, { nome: 'Novo' }); assert.equal((await ler()).vista, true);
 await salvar(admin, {}, { base: a.site.atualizadoEm, repetirNovidades: true }); assert.equal((await ler()).vista, false);
});
test('toda cor da paleta é legível nos dois temas', () => {
 const luz = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
 const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
 for (const [id, c] of Object.entries(CORES)) { for (const f of ['#050709', '#0a0d12', '#11151c']) assert.ok(contraste(c.escuro, f) >= 4.5, id + f); for (const f of ['#ffffff', '#f6f7fa']) assert.ok(contraste(c.claro, f) >= 4.5, id + f); assert.ok(contraste(c.escuro, '#ffffff') >= 3, id + ' botão'); }
});
test('cadastro fechado recusa conta nova no próprio servidor, antes de qualquer gravação', async () => {
 Object.assign(globalThis.__chatGlobalEnv, { BETTER_AUTH_SECRET: 'segredo-de-testes-apenas-com-mais-de-32-caracteres', BETTER_AUTH_URL: 'https://yokira.test' });
 const { POST } = await import('../../app/api/auth/[...all]/route.ts');
 const enviar = (rota, corpo) => POST(new Request('https://yokira.test/api/auth/' + rota, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://yokira.test' }, body: JSON.stringify(corpo) }));
 await salvar(admin, { cadastro: { aberto: false } });
 const r = await enviar('sign-up/email', { name: 'Nova', email: 'nova@exemplo.test', password: 'UmaSenha!Segura123' }); assert.equal(r.status, 403); assert.match((await r.json()).erro, /cadastros estão fechados/);
 assert.equal(sqlite.prepare('select count(*) n from auth_usuarios').get().n, 0);
 const entrar = await enviar('sign-in/email', { email: 'nova@exemplo.test', password: 'x' }); assert.ok(!/cadastros/.test((await entrar.json()).erro));
});
