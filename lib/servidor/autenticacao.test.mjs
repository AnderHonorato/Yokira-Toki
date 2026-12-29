import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const sqlite = new DatabaseSync(':memory:');
sqlite.exec('PRAGMA foreign_keys=ON');
const pasta = new URL('../../drizzle/', import.meta.url);
for (const arquivo of readdirSync(pasta).filter(f => f.endsWith('.sql')).sort()) sqlite.exec(readFileSync(new URL(arquivo, pasta), 'utf8'));
class Prepared {
    constructor(query, params = []) { this.query = query; this.params = params; }
    bind(...params) { return new Prepared(this.query, params); }
    async raw() { const stmt = sqlite.prepare(this.query); stmt.setReturnArrays(true); return stmt.all(...this.params); }
    async all() { return { success: true, results: sqlite.prepare(this.query).all(...this.params), meta: {} }; }
    async run() { const r = sqlite.prepare(this.query).run(...this.params); return { success: true, results: [], meta: { changes: Number(r.changes) } }; }
}
globalThis.__contasEnv = { BETTER_AUTH_SECRET: 'segredo-de-testes-apenas-com-mais-de-32-caracteres', BETTER_AUTH_URL: 'https://yokira.test', YOKIRA_ADMIN_EMAILS: 'admin@exemplo.test',
    DB: { prepare(query) { return new Prepared(query); }, async batch(stmts) {
        sqlite.exec('BEGIN');
        try { const r = []; for (const stmt of stmts) r.push(await stmt.all()); sqlite.exec('COMMIT'); return r; }
        catch (erro) { sqlite.exec('ROLLBACK'); throw erro; }
    } } };
registerHooks({ resolve(specifier, context, next) {
    if (specifier === 'cloudflare:workers') return { url: 'data:text/javascript,export const env=globalThis.__contasEnv', shortCircuit: true };
    try { return next(specifier, context); } catch (erro) {
        if (specifier.startsWith('.')) for (const suffix of ['.ts', '/index.ts']) {
            const url = new URL(specifier + suffix, context.parentURL); if (existsSync(url)) return next(url.href, context);
        }
        throw erro;
    }
} });
const { POST, GET } = await import('../../app/api/auth/[...all]/route.ts');
const { contexto } = await import('./yokira.ts');
const { obterSessaoConta } = await import('./autenticacao.ts');
const api = await import('../../app/api/yokira/route.ts');
const { novoCaptcha, DIFICULDADE } = await import('./captcha.ts');
const { createHash } = await import('node:crypto');
async function resolver() {
    const { desafio } = await novoCaptcha();
    for (let i = 0; ; i++) if (!(createHash('sha256').update(`${desafio}:${i}`).digest().readUInt32BE(0) >>> (32 - DIFICULDADE))) return `${desafio}:${i}`;
}
let ip = 1;
async function enviar(endpoint, dados, extras = {}) {
    if (/sign-(in|up)\/email/.test(endpoint) && dados && !('captcha' in dados)) dados = { ...dados, captcha: await resolver() };
    return POST(new Request('https://yokira.test/api/auth/' + endpoint, { method: 'POST', headers: {
        'content-type': 'application/json', origin: 'https://yokira.test', 'cf-connecting-ip': `192.0.2.${ip++}`, ...extras
    }, body: JSON.stringify(dados) }));
}
const senha = 'UmaSenha!Segura123';
let cookie, id;
test('cadastro real guarda hash e sessão segura, nunca concede papel pelo e-mail', async () => {
    const r = await enviar('sign-up/email', { name: 'Pessoa Um', email: 'admin@exemplo.test', password: senha, emailVerified: true, papel: 'administrador' });
    assert.equal(r.status, 200, await r.clone().text());
    const setCookie = r.headers.get('set-cookie');
    assert.match(setCookie, /HttpOnly/i); assert.match(setCookie, /Secure/i); assert.match(setCookie, /SameSite=Lax/i);
    cookie = setCookie.split(';')[0];
    const dados = await r.json(); assert.equal(dados.user.emailVerified, false); assert.equal(dados.token, undefined);
    const credencial = sqlite.prepare('select senha_hash from auth_credenciais').get();
    assert.ok(credencial.senha_hash.length > 64); assert.notEqual(credencial.senha_hash, senha);
    const ctx = await contexto(new Request('https://yokira.test/api/yokira', { headers: { cookie, 'oai-authenticated-user-email': 'admin@exemplo.test' } }));
    id = ctx.usuario.id; assert.match(id, /^conta:/); assert.equal(ctx.usuario.papel, 'membro'); assert.equal(ctx.usuario.nome, 'Pessoa Um');
});
test('cadastro valida força, tamanho e duplicidade de e-mail normalizado', async () => {
    for (const password of ['abcdefghijklmnop', '123456789012', 'Curta!1', 'A!1a'.repeat(33)]) {
        assert.equal((await enviar('sign-up/email', { name: 'Pessoa', email: 'novo@exemplo.test', password })).status, 400);
    }
    const repetido = await enviar('sign-up/email', { name: 'Outra Pessoa', email: 'ADMIN@EXEMPLO.TEST', password: senha });
    assert.equal(repetido.status, 422); assert.match((await repetido.json()).erro, /já está cadastrado/);
    assert.equal((await enviar('sign-up/email', { name: 'admin@exemplo.test', email: 'outro@exemplo.test', password: senha })).status, 400);
});
test('login, sessão persistente, isolamento e saída revogam a sessão no servidor', async () => {
    const errado = await enviar('sign-in/email', { email: 'admin@exemplo.test', password: 'Errada!123456' });
    assert.equal(errado.status, 401);
    const login = await enviar('sign-in/email', { email: 'ADMIN@EXEMPLO.TEST', password: senha });
    assert.equal(login.status, 200, await login.clone().text());
    const cookieLogin = login.headers.get('set-cookie').split(';')[0];
    const request = new Request('https://yokira.test/api/yokira', { headers: { cookie: cookieLogin } });
    assert.equal((await obterSessaoConta(request)).id, id);
    const sessao = await GET(new Request('https://yokira.test/api/auth/get-session', { headers: { cookie: cookieLogin } }));
    assert.equal(sessao.status, 200);
    const dtoSessao=await sessao.json();
    assert.equal(dtoSessao.session?.token, undefined); assert.equal(dtoSessao.token, undefined);
    assert.deepEqual(Object.keys(dtoSessao.session||{}), ['expiresAt']);
    assert.deepEqual(Object.keys(dtoSessao.user||{}).sort(), ['emailVerified','id','name']);
    const outro = await enviar('sign-up/email', { name: 'Pessoa Dois', email: 'dois@exemplo.test', password: senha });
    assert.equal(outro.status, 200);
    const outroCtx = await contexto(new Request('https://yokira.test/api/yokira', { headers: { cookie: outro.headers.get('set-cookie').split(';')[0] } }));
    assert.notEqual(outroCtx.usuario.id, id);
    const cookieOutro = outro.headers.get('set-cookie').split(';')[0];
    async function progresso(selo, segundos, extras = {}) {
        return api.POST(new Request('https://yokira.test/api/yokira', { method: 'POST', headers: { cookie: selo, origin: 'https://yokira.test', 'content-type': 'application/json' },
            body: JSON.stringify({ acao: 'progresso', tituloId: 'demonstracao', segundos, ...extras }) }));
    }
    assert.equal((await progresso(cookieLogin, 37)).status, 200);
    assert.equal((await progresso(cookieOutro, 5, { usuarioId: id })).status, 200);
    assert.equal(sqlite.prepare('select segundos from progresso where usuario_id=?').get(id).segundos, 37);
    assert.equal(sqlite.prepare('select segundos from progresso where usuario_id=?').get(outroCtx.usuario.id).segundos, 5);
    const leitura = await api.GET(new Request('https://yokira.test/api/yokira', { headers: { cookie: cookieLogin } }));
    assert.equal(leitura.status, 200); assert.equal((await leitura.json()).usuario.id, id);
    assert.equal((await enviar('sign-out', {}, { cookie: cookieLogin })).status, 200);
    assert.equal(await obterSessaoConta(request), null);
    assert.equal((await obterSessaoConta(new Request('https://yokira.test', { headers: { cookie } }))).id, id);
});
test('rotas bloqueiam CSRF, endpoints não configurados e sessões forjadas ou expiradas', async () => {
    assert.equal((await enviar('sign-in/email', { email: 'admin@exemplo.test', password: senha }, { origin: 'https://malicioso.test' })).status, 403);
    assert.equal((await enviar('sign-in/email', { email: 'admin@exemplo.test', password: senha }, { origin: '' })).status, 403);
    assert.equal((await enviar('request-password-reset', { email: 'admin@exemplo.test' })).status, 404);
    const falso = new Request('https://yokira.test', { headers: { cookie: '__Secure-yokira_conta.session_token=inventado' } });
    assert.equal(await obterSessaoConta(falso), null);
    sqlite.exec('update auth_sessoes set expira_em=1');
    assert.equal(await obterSessaoConta(new Request('https://yokira.test', { headers: { cookie } })), null);
});
test('limite por e-mail segura quem insiste da mesma rede sem travar as outras', async () => {
    const dados = { email: 'tentativas@exemplo.test', password: senha }, rede = { 'cf-connecting-ip': '198.51.100.5' };
    for (let i = 0; i < 8; i++) assert.equal((await enviar('sign-in/email', dados, rede)).status, 401);
    assert.equal((await enviar('sign-in/email', dados)).status, 401);
    const bloqueio = await enviar('sign-in/email', dados, rede); assert.equal(bloqueio.status, 429); assert.ok(bloqueio.headers.get('retry-after'));
});
test('ChatGPT continua funcionando e visitante sem cookie não exige secret de contas', async () => {
    delete globalThis.__contasEnv.BETTER_AUTH_SECRET;
    assert.equal(await obterSessaoConta(new Request('https://yokira.test')), null);
    const ctx = await contexto(new Request('https://yokira.test', { headers: { 'oai-authenticated-user-id': 'chatgpt-pessoa', 'oai-authenticated-user-full-name': 'Pessoa ChatGPT' } }));
    assert.equal(ctx.usuario.id, 'chatgpt-pessoa'); assert.equal(ctx.usuario.nome, 'Pessoa ChatGPT');
    await assert.rejects(contexto(new Request('https://yokira.test')), /Entre com sua conta/);
    const indisponivel = await enviar('sign-in/email', { email: 'teste@exemplo.test', password: senha }); assert.equal(indisponivel.status, 503);
    assert.deepEqual(sqlite.prepare('PRAGMA foreign_key_check').all(), []);
});
test('logins sociais só existem com as duas chaves e nunca levam para fora do site', async () => {
    Object.assign(globalThis.__contasEnv, { BETTER_AUTH_SECRET: 'segredo-de-testes-apenas-com-mais-de-32-caracteres', BETTER_AUTH_URL: 'https://yokira.test' });
    assert.equal((await enviar('sign-in/social', { provedor: 'github' })).status, 404);
    Object.assign(globalThis.__contasEnv, { GITHUB_CLIENT_ID: 'id-teste', GITHUB_CLIENT_SECRET: 'segredo-teste', X_CLIENT_ID: 'so-um-lado' });
    const ativos = await (await api.GET(new Request('https://yokira.test/api/yokira?acao=provedores'))).json();
    assert.deepEqual(ativos.provedores, ['github']);
    const r = await enviar('sign-in/social', { provedor: 'github', voltar: 'https://mal.test/' });
    assert.equal(r.status, 200, await r.clone().text());
    const url = new URL((await r.json()).url);
    assert.equal(url.host, 'github.com'); assert.equal(url.searchParams.get('client_id'), 'id-teste');
    assert.equal(url.searchParams.get('redirect_uri'), 'https://yokira.test/api/auth/callback/github');
    assert.ok(r.headers.getSetCookie().length > 0);
    assert.ok(!sqlite.prepare('select group_concat(valor) v from auth_verificacoes').get().v.includes('mal.test'));
    assert.equal((await enviar('sign-in/social', { provedor: 'github' }, { origin: 'https://mal.test' })).status, 403);
    const volta = await GET(new Request('https://yokira.test/api/auth/callback/github?code=x&state=falso'));
    assert.equal(volta.status, 302); assert.equal(new URL(volta.headers.get('location')).origin, 'https://yokira.test');
    assert.equal((await GET(new Request('https://yokira.test/api/auth/callback/google?code=x'))).status, 404);
});

test('captcha próprio: sem resposta, adulterado, fácil demais ou repetido não entra', async () => {
    const base = { email: 'admin@exemplo.test', password: senha };
    assert.equal((await enviar('sign-in/email', { ...base, captcha: undefined })).status, 403);
    const { desafio } = await novoCaptcha();
    assert.equal((await enviar('sign-in/email', { ...base, captcha: `${desafio}x:1` })).status, 403);
    assert.equal((await enviar('sign-in/email', { ...base, captcha: '1.a.b:1' })).status, 403);
    const { conferirCaptcha } = await import('./captcha.ts'), certo = await resolver();
    await conferirCaptcha(certo); await assert.rejects(conferirCaptcha(certo));
});

test('com o Turnstile ligado, entrar continua no captcha próprio', async () => {
    Object.assign(globalThis.__contasEnv, { TURNSTILE_SITE_KEY: 'site', TURNSTILE_SECRET_KEY: 'segredo' });
    try { assert.equal((await novoCaptcha('entrar')).tipo, 'proprio'); assert.deepEqual(await novoCaptcha('cadastro'), { tipo: 'turnstile', chave: 'site' }); }
    finally { delete globalThis.__contasEnv.TURNSTILE_SITE_KEY; delete globalThis.__contasEnv.TURNSTILE_SECRET_KEY; }
});
