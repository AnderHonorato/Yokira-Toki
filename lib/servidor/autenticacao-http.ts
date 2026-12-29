import { configuracaoAutenticacao, obterAutenticacao, provedoresAtivos } from './autenticacao';
import { ehProvedor, retornoSeguro } from '../provedores';
import { lerEntrada, limitarAutenticacao, validarCredenciais } from './autenticacao-entrada';
import { conferirCaptcha } from './captcha';
import { detalharErro, registrarFalhaSite } from './falhas-site';
import { esqueciSenha, novaSenha, senhaForte } from './senha';
import { ErroApi } from './validacao';
import { getDb } from '../../db';
import { cadastroAberto, conferirCadastro } from './site';

const mensagens: Record<string, string> = {
    USER_ALREADY_EXISTS: 'Este e-mail já está cadastrado. Entre com sua senha.',
    USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Este e-mail já está cadastrado. Entre com sua senha.',
    INVALID_EMAIL_OR_PASSWORD: 'E-mail ou senha incorretos.',
    INVALID_PASSWORD: 'A senha atual não confere.',
    CREDENTIAL_ACCOUNT_NOT_FOUND: 'Sua conta entra por outro serviço e não usa senha.',
    UNAUTHORIZED: 'Entre de novo para continuar.',
    TOO_MANY_REQUESTS: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'
};
function resposta(valor: unknown, status = 200, cabecalhos?: Headers) {
    const headers = new Headers(cabecalhos);
    headers.set('Cache-Control', 'private, no-store'); headers.set('X-Content-Type-Options', 'nosniff');
    if (status === 429) headers.set('Retry-After', '900');
    return Response.json(valor, { status, headers });
}
/** Ida e volta dos logins sociais. O estado e o PKCE ficam com o better-auth. */
async function atenderSocial(request: Request, caminho: string, origem: string): Promise<Response> {
    const ativos: string[] = provedoresAtivos();
    if (caminho.startsWith('/api/auth/callback/')) {
        const provedor = caminho.split('/').pop()!;
        // Só a Apple devolve por formulário; os demais voltam por GET.
        if (!ativos.includes(provedor) || (request.method !== 'GET' && !(request.method === 'POST' && provedor === 'apple')))
            throw new ErroApi('Recurso de autenticação não encontrado.', 404);
        const retorno = await obterAutenticacao(!await cadastroAberto(getDb())).handler(request), headers = new Headers(retorno.headers);
        headers.set('Cache-Control', 'private, no-store'); headers.set('Referrer-Policy', 'no-referrer');
        return new Response(retorno.body, { status: retorno.status, headers });
    }
    if (request.headers.get('origin') !== origem || request.headers.get('sec-fetch-site') === 'cross-site') throw new ErroApi('Origem não permitida.', 403);
    const entrada = await lerEntrada(request) as Record<string, unknown> | null;
    if (!ehProvedor(entrada?.provedor) || !ativos.includes(entrada.provedor)) throw new ErroApi('Esse login ainda não está disponível.', 404);
    await limitarAutenticacao(request);
    const retorno = await obterAutenticacao().handler(new Request(request.url, { method: 'POST', headers: request.headers,
        body: JSON.stringify({ provider: entrada.provedor, disableRedirect: true, callbackURL: origem + retornoSeguro(entrada.voltar), errorCallbackURL: `${origem}/?p=perfil` }) }));
    const dados = await retorno.json().catch(() => null) as { url?: string } | null;
    if (!retorno.ok || !dados?.url?.startsWith('https://')) throw new ErroApi('Não foi possível abrir esse login. Tente novamente.', 502);
    return resposta({ url: dados.url }, 200, new Headers(retorno.headers.getSetCookie().map(c => ['Set-Cookie', c] as [string, string])));
}
export async function atenderAutenticacao(request: Request): Promise<Response> {
    try {
        const caminho = new URL(request.url).pathname.replace(/\/$/, '');
        const leitura = caminho === '/api/auth/get-session' && request.method === 'GET';
        const social = caminho === '/api/auth/sign-in/social' && request.method === 'POST' || /^\/api\/auth\/callback\/[a-z]+$/.test(caminho);
        const senha = { '/api/auth/trocar-senha': 'trocar', '/api/auth/nova-senha': 'nova', '/api/auth/esqueci-senha': 'esqueci' }[caminho];
        if (!leitura && !social && ((!senha && !['/api/auth/sign-in/email', '/api/auth/sign-up/email', '/api/auth/sign-out'].includes(caminho)) || request.method !== 'POST'))
            throw new ErroApi('Recurso de autenticação não encontrado.', 404);
        const { origem } = configuracaoAutenticacao();
        if (social) {
            if (new URL(request.url).origin !== origem) throw new ErroApi('Origem não permitida.', 403);
            return await atenderSocial(request, caminho, origem);
        }
        if (new URL(request.url).origin !== origem) throw new ErroApi('Origem não permitida.', 403);
        let encaminhada = request;
        if (!leitura) {
            if (request.headers.get('origin') !== origem || request.headers.get('sec-fetch-site') === 'cross-site')
                throw new ErroApi('Origem não permitida.', 403);
            const entrada = await lerEntrada(request);
            if (senha) {
                const p = entrada as Record<string, unknown> | null;
                if (senha === 'esqueci') {
                    await conferirCaptcha(p?.captcha, request.headers.get('cf-connecting-ip') || undefined, 'cadastro');
                    const { email } = validarCredenciais({ email: p?.email, password: 'x' }, false);
                    await limitarAutenticacao(request, email, 'esqueci');
                    return resposta(await esqueciSenha(email, origem));
                }
                await limitarAutenticacao(request);
                if (senha === 'nova') return resposta(await novaSenha(p));
                if (typeof p?.atual !== 'string' || !p.atual || p.atual.length > 128) throw new ErroApi('Digite sua senha atual.');
                encaminhada = new Request(`${origem}/api/auth/change-password`, { method: 'POST', headers: request.headers, body: JSON.stringify({ currentPassword: p.atual, newPassword: senhaForte(p.senha), revokeOtherSessions: true }) });
            } else {
            if (caminho.includes('/sign-up/')) await conferirCadastro(getDb());
            if (!caminho.endsWith('/sign-out')) await conferirCaptcha((entrada as Record<string, unknown> | null)?.captcha, request.headers.get('cf-connecting-ip') || undefined, caminho.includes('/sign-up/') ? 'cadastro' : 'entrar');
            const dados = caminho.endsWith('/sign-out') ? {} : validarCredenciais(entrada, caminho.includes('/sign-up/'));
            await limitarAutenticacao(request, 'email' in dados && typeof dados.email === 'string' ? dados.email : undefined);
            encaminhada = new Request(request.url, { method: 'POST', headers: request.headers, body: JSON.stringify(dados) });
            }
        }
        const retorno = await obterAutenticacao().handler(encaminhada);
        const valor: unknown = await retorno.json().catch(() => null);
        const dados = valor && typeof valor === 'object' ? valor as Record<string, unknown> : null;
        if (!retorno.ok) {
            const mensagem = mensagens[typeof dados?.code === 'string' ? dados.code : ''] || (retorno.status === 429 ? mensagens.TOO_MANY_REQUESTS : 'Não foi possível concluir o acesso. Confira os dados e tente novamente.');
            return resposta({ erro: mensagem, error: mensagem }, retorno.status, retorno.headers);
        }
        // O token da sessão permanece exclusivamente no cookie HttpOnly.
        if (!dados) return resposta(null, retorno.status, retorno.headers);
        const pessoa = dados.user && typeof dados.user === 'object' ? dados.user as Record<string, unknown> : null;
        const sessao = dados.session && typeof dados.session === 'object' ? dados.session as Record<string, unknown> : null;
        return resposta({
            ...(pessoa ? {user: {id: pessoa.id, name: pessoa.name, emailVerified: pessoa.emailVerified === true}} : {}),
            ...(sessao ? {session: {expiresAt: sessao.expiresAt}} : {}),
            ...(dados.success === true ? {success: true} : {}),
        }, retorno.status, retorno.headers);
    } catch (erro) {
        if (erro instanceof ErroApi) return resposta({ erro: erro.message, error: erro.message }, erro.status);
        console.error('CONTA-03', detalharErro(erro));
        await registrarFalhaSite(getDb(), { codigo: 'CONTA-03', detalhe: detalharErro(erro) }).catch(() => {});
        return resposta({ erro: 'Não foi possível concluir o acesso. Tente novamente.' }, 500);
    }
}
