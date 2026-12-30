import { getDb } from '../../../db';
import { ACOES_DUAS_ETAPAS, atenderDuasEtapas, duasEtapasLigada, exigirDuasEtapas } from '../../../lib/servidor/duas-etapas';
import { comReserva } from '../../../lib/servidor/guardado';
import { avisarAparelhos } from '../../../lib/servidor/aparelho';
import { listarMarcos } from '../../../lib/servidor/categorias';
import { contexto, estado, estadoPublico, mutar, obterTier, publicacoes } from '../../../lib/servidor/yokira';
import { env } from 'cloudflare:workers';
import { escritas, leituras } from '../../../lib/servidor/comunidade-api';
import { provedoresAtivos } from '../../../lib/servidor/autenticacao';
import { PROVEDORES } from '../../../lib/provedores';
import { temCorreio } from '../../../lib/servidor/senha';
import { listarModeracao } from '../../../lib/servidor/moderacao';
import { obterResumoAdmin } from '../../../lib/servidor/resumo-admin';
import { lerSite } from '../../../lib/servidor/site';
import { emailContato, obterPublicidade } from '../../../lib/servidor/publicidade';
import { obterAcervo, salvarAcervo } from '../../../lib/servidor/catalogo-administrativo';
import { paginaNotificacoes, verNotificacoes } from '../../../lib/servidor/notificacoes';
import { obterTemporadasAdmin, obterEpisodiosPublicos, salvarTemporada, salvarEpisodio } from '../../../lib/servidor/temporadas';
import { salvarProgressoEpisodio, obterProgressoEpisodio } from '../../../lib/servidor/progresso-episodios';
import { exigirAtivo, loteAtomico } from '../../../lib/servidor/permissoes';
import { avisarAdministradores, lerAreas } from '../../../lib/servidor/equipe';
import { salvarComVersao } from '../../../lib/servidor/versoes';
import { acaoDaEquipe, escritasAbertas, escritasEquipe, exigirEquipe, exigirEscrita, leiturasAbertas, leiturasEquipe } from '../../../lib/servidor/acesso-equipe';
import { obterAparencia, salvarAparencia } from '../../../lib/servidor/aparencia';
import { areaDaAcao, codigoErro, erroCompleto, textoErro } from '../../../lib/erros';
import { redeDoIp } from '../../../lib/servidor/autenticacao-entrada';
import { novoCaptcha, turnstileLigado } from '../../../lib/servidor/captcha';
import { conferirLeitura, conferirSite } from '../../../lib/servidor/site';
import { excluirConta } from '../../../lib/servidor/excluir-conta';
import { detalharErro, limparErro, listarFalhasSite, registrarFalhaSite } from '../../../lib/servidor/falhas-site';
import { corpoJson, ErroApi, identificador } from '../../../lib/servidor/validacao';
import { listarConquistas, equiparConquistas } from '../../../lib/servidor/conquistas';
import { obterPerfilPublico, obterPerfilSocial, listarAmizades, salvarPerfilSocial, alterarAmizade, consultarHandle } from '../../../lib/servidor/social';
import { obterSalas, obterSala, mutarSala } from '../../../lib/servidor/salas';
import { obterBanners, obterBannersAdmin, salvarBanner, arquivarBanner, configurarBanners } from '../../../lib/servidor/banners';
import { listarMensagensSalasAdmin, moderarMensagemSala } from '../../../lib/servidor/salas-moderacao';
import { listarChatGlobal, sinalizarDigitacao } from '../../../lib/servidor/chat-global';
import { enviarChatGlobal } from '../../../lib/servidor/chat-global-escrita';
import { listarChatModeracao, moderarChatGlobal } from '../../../lib/servidor/chat-global-moderacao';
import { obterCartaoPerfil } from '../../../lib/servidor/perfis-ricos';
import { registrarAtividadeVideo } from '../../../lib/servidor/atividade-video';
const recusa = (erro: unknown) => erro instanceof ErroApi;
async function usuarioOpcional(request: Request) {
    try { return (await contexto(request)).usuario; }
    catch (erro) { if (erro instanceof ErroApi && erro.status === 401) return null; throw erro; }
}
function resposta(valor: unknown, status = 200) {
    return Response.json(valor, { status, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
}
async function falha(erro: unknown, acao = '') {
    if (erro instanceof ErroApi)
        return resposta({ erro: erro.message, error: erro.message }, erro.status);
    const area = areaDaAcao(acao), mensagem = erroCompleto(area, 3);
    const detalhe = detalharErro(erro);
    console.error(codigoErro(area, 3), acao, detalhe, erro instanceof Error ? limparErro(erro.stack || '') : '');
    // Fica no painel da equipe; a pessoa só vê o texto amigável.
    await registrarFalhaSite(getDb(), { codigo: codigoErro(area, 3), detalhe: `${acao}: ${detalhe}`.slice(0, 200) }).then(() => loteAtomico(getDb(), [avisarAdministradores(`falha:${codigoErro(area, 3)}:${new Date(Date.now() - 10_800_000).toISOString().slice(0, 10)}`, 'Falha no site', `${codigoErro(area, 3)}: ${textoErro(area, 3)}`, '/?p=admin')])).catch(() => {});
    return resposta({ erro: mensagem, error: mensagem, codigo: codigoErro(area, 3) }, 500);
}
export async function GET(request: Request) {
    try {
        const url = new URL(request.url), acao = url.searchParams.get('acao') || 'estado';
        if (acaoDaEquipe(acao)) {
            const { db, usuario } = await contexto(request);
            exigirEquipe(usuario, acao, await lerAreas(db, usuario));
            if (ACOES_DUAS_ETAPAS.has(acao)) return resposta(await atenderDuasEtapas(request, db, usuario, acao, null));
            await exigirDuasEtapas(request, db, usuario);
            if (acao in leiturasEquipe) return resposta(await leiturasEquipe[acao](db, usuario, url.searchParams));
        }
        // Públicos e iguais para todos: continuam respondendo mesmo com o banco fora do ar.
        if (acao === 'episodios') { const id = identificador(url.searchParams.get('tituloId')); return resposta(await comReserva(`episodios-${id}`, async () => { await conferirLeitura(getDb(), () => usuarioOpcional(request), acao); return obterEpisodiosPublicos(getDb(), id, url.origin); }, recusa)); }
        if (acao === 'agenda') return resposta(await comReserva('agenda', async () => { await conferirLeitura(getDb(), () => usuarioOpcional(request), acao); return leituras.agenda(getDb(), null, url.searchParams); }, recusa));
        if (acao === 'banners') return resposta(await comReserva('banners', async () => { await conferirLeitura(getDb(), () => usuarioOpcional(request), acao); return { banners: await obterBanners(getDb()) }; }, recusa));
        await conferirLeitura(getDb(), () => usuarioOpcional(request), acao);
        if (acao in leiturasAbertas) return resposta(await leiturasAbertas[acao](getDb(), await usuarioOpcional(request), url.searchParams));
        if (acao === 'chat-global') return resposta(await listarChatGlobal(getDb(), await usuarioOpcional(request), chaves => { const b = env.BUCKET as R2Bucket | undefined; if (b) void Promise.allSettled(chaves.map(c => b.delete(c))); }, url.searchParams.get('marca') || '', Math.max(0, Number(url.searchParams.get('antes')) || 0)));
        if (acao === 'cartao-perfil') return resposta(await obterCartaoPerfil(getDb(), url.searchParams.get('usuarioId'), await usuarioOpcional(request)));
        if (acao === 'aparencia') return resposta({aparencia: await obterAparencia(getDb())});
        if (Object.hasOwn(leituras, acao)) return resposta(await leituras[acao](getDb(), await usuarioOpcional(request), url.searchParams));
        if (acao === 'captcha') return resposta(await novoCaptcha(url.searchParams.get('uso') === 'cadastro' ? 'cadastro' : 'entrar'));
        if (acao === 'provedores') return resposta({provedores: provedoresAtivos(), correio: temCorreio()});
        if (acao === 'perfil-publico') return resposta(await obterPerfilPublico(getDb(), url.searchParams.get('handle') || '', await usuarioOpcional(request)));
        // A lista inteira, sem depender da conta: na queda do banco, vale a cópia guardada.
        if (acao === 'acervo') return resposta(await comReserva('acervo', () => obterAcervo(getDb())));
        const semAcervo = url.searchParams.get('acervo') === '0';
        // Somente informações públicas: nenhuma lista, nota, progresso ou jogo pessoal.
        if (acao === 'publico') {
            const [comunidade, acervo, aparencia] = await Promise.all([estadoPublico(), semAcervo ? null : obterAcervo(getDb()), obterAparencia(getDb())]);
            return resposta({...comunidade, ...acervo, aparencia});
        }
        if (acao === 'tier')
            return resposta({ tier: await obterTier(getDb(), identificador(url.searchParams.get('id'))) });
        if (acao === 'publicacao') {
            const id = identificador(url.searchParams.get('id'));
            const usuarioId = (await usuarioOpcional(request))?.id || '';
            const [publicacao] = await publicacoes(getDb(), usuarioId, id);
            if (!publicacao)
                throw new ErroApi('Publicação não encontrada.', 404);
            return resposta({ publicacao });
        }
        const { db, usuario } = await contexto(request);
        if (acao === 'chat-global-moderacao') return resposta(await listarChatModeracao(db, usuario, url.searchParams.get('busca') || ''));
        if (acao === 'banners-admin') return resposta(await obterBannersAdmin(db, usuario));
        if (acao === 'salas-moderacao') return resposta(await listarMensagensSalasAdmin(db, usuario, url.searchParams.get('busca') || ''));
        if (acao === 'conquistas') return resposta(await listarConquistas(db, usuario));
        if (acao === 'perfil-social') return resposta(await obterPerfilSocial(db, usuario, url.searchParams.get('completo') === '1'));
        if (acao === 'handle-disponivel') return resposta(await consultarHandle(db, usuario, url.searchParams.get('handle')));
        if (acao === 'amizades') return resposta(await listarAmizades(db, usuario, url.searchParams.get('busca') || ''));
        if (acao === 'salas') return resposta(await obterSalas(db, usuario));
        if (acao === 'sala') return resposta(await obterSala(db, usuario, identificador(url.searchParams.get('salaId')), url.origin, url.searchParams.get('leve') === '1'));
        if (acao === 'progresso-episodio') return resposta({segundos: await obterProgressoEpisodio(db, usuario, identificador(url.searchParams.get('episodioId')))});
        if (acao === 'notificacoes') return resposta({...await paginaNotificacoes(db, usuario, url.searchParams.get('leve') === '1', Number(url.searchParams.get('antes')) || 0), marcos: await listarMarcos(db, usuario)});
        if (acao === 'temporadas-admin') return resposta(await obterTemporadasAdmin(db, usuario, identificador(url.searchParams.get('tituloId'))));
        if (acao === 'acervo-admin') {
            exigirAtivo(usuario);
            return resposta(await obterAcervo(db, true));
        }
        if (acao === 'resumo-admin') {
            const resumo = await obterResumoAdmin(db, usuario);
            const { catalogo } = await obterAcervo(db, true);
            const ativos = provedoresAtivos();
            return resposta({ ...resumo, falhas: await listarFalhasSite(db), origem: url.origin, provedores: PROVEDORES.map(p => ({ ...p, pronto: ativos.includes(p.id) })),
                nomes: Object.fromEntries(resumo.destaques.map(d => [d.tituloId, catalogo.find(t => t.id === d.tituloId)?.nome || d.tituloId])),
                preparo: [
                    { id: 'imagens', nome: 'Espaço grande para imagens', pronto: !!(env as unknown as { BUCKET?: unknown }).BUCKET, ajuda: 'As fotos já funcionam pelo banco. Ative o R2 na Cloudflare para ter mais espaço.' },
                    { id: 'captcha', nome: 'Captcha da Cloudflare', pronto: turnstileLigado(), ajuda: 'O nosso já protege o cadastro. Para trocar, informe TURNSTILE_SITE_KEY e TURNSTILE_SECRET_KEY.' },
                    { id: 'anuncios', nome: 'Anúncios', pronto: !!obterPublicidade(await lerSite(db)), ajuda: 'Cole os códigos do AdSense em Site, Geral, Propaganda.' },
                    { id: 'duas-etapas', nome: 'Verificação em duas etapas', pronto: await duasEtapasLigada(db), ajuda: temCorreio() ? 'Ligue mais acima, nesta mesma tela.' : 'Precisa do envio por e-mail: salve RESEND_API_KEY e EMAIL_REMETENTE na Cloudflare.' },
                    { id: 'contato', nome: 'E-mail de contato', pronto: !!((await lerSite(db)).buscadores.contato || emailContato()), ajuda: 'Preencha em Site, Geral. Aparece na página de contato e o AdSense confere.' },
                    { id: 'denuncias', nome: 'Denúncias em dia', pronto: resumo.denuncias === 0, ajuda: `${resumo.denuncias} aguardando análise.` },
                ] });
        }
        if (acao === 'moderacao') return resposta(await listarModeracao(db, usuario, url.searchParams.get('busca') || ''));
        if (acao === 'estado') {
            const [pessoal, acervo, aparencia, areas] = await Promise.all([estado(db, usuario), semAcervo ? null : obterAcervo(db), obterAparencia(db), lerAreas(db, usuario)]);
            return resposta({...pessoal, ...(areas ? { usuario: { ...pessoal.usuario, areas } } : {}), ...acervo, aparencia});
        }
        throw new ErroApi('Ação desconhecida.');
    }
    catch (erro) {
        return await falha(erro, new URL(request.url).searchParams.get('acao') || 'estado');
    }
}
/** Toca o aparelho de quem foi avisado, sem segurar a resposta. */
export async function POST(request: Request) {
    const inicio = Date.now(), feita = { acao: '', autor: '' }, r = await escrever(request, feita);
    if (r.ok && feita.autor) avisarAparelhos(getDb(), feita.autor, feita.acao, inicio);
    return r;
}
async function escrever(request: Request, feita: { acao: string; autor: string }) {
    let acao = '';
    try {
        const payload = await corpoJson(request);
        acao = String(payload.acao || '');
        if (acao === 'registrar-falha') {
            const limite = (env as unknown as { LIMITE_FALHA?: RateLimit }).LIMITE_FALHA, rede = redeDoIp(request.headers.get('cf-connecting-ip') || 'sem-ip');
            if (limite && !(await limite.limit({ key: rede })).success) return resposta({ ok: true });
            return resposta(await registrarFalhaSite(getDb(), payload));
        }
        const { db, usuario } = await contexto(request);
        feita.acao = acao; feita.autor = usuario.id;
        exigirEscrita(usuario, acao, acaoDaEquipe(acao) ? await lerAreas(db, usuario) : null);
        if (ACOES_DUAS_ETAPAS.has(acao)) return resposta(await atenderDuasEtapas(request, db, usuario, acao, payload));
        if (acaoDaEquipe(acao)) await exigirDuasEtapas(request, db, usuario);
        await conferirSite(db, usuario, acao, payload);
        const escrita = escritasEquipe[acao] || escritasAbertas[acao];
        if (escrita) return resposta(await escrita(db, usuario, payload));
        if (typeof payload.acao === 'string' && Object.hasOwn(escritas, payload.acao)) return resposta(await escritas[payload.acao](db, usuario, payload));
        if (payload.acao === 'excluir-conta') return resposta(await excluirConta(db, usuario, payload, env.BUCKET as R2Bucket | undefined));
        if (payload.acao === 'chat-digitando') return resposta(await sinalizarDigitacao(db, usuario, payload));
        if (payload.acao === 'chat-global-enviar') return resposta(await enviarChatGlobal(db, usuario, payload));
        if (payload.acao === 'chat-global-moderar') return resposta(await moderarChatGlobal(db, usuario, payload));
        if (payload.acao === 'atividade-video') return resposta(await registrarAtividadeVideo(db, usuario, payload));
        if (payload.acao === 'salvar-banner') return resposta(await salvarBanner(db, usuario, payload));
        if (payload.acao === 'arquivar-banner') return resposta(await arquivarBanner(db, usuario, payload));
        if (payload.acao === 'configurar-banners') return resposta(await configurarBanners(db, usuario, payload));
        if (payload.acao === 'moderar-mensagem-sala') return resposta(await moderarMensagemSala(db, usuario, payload));
        if (payload.acao === 'equipar-conquistas') return resposta(await equiparConquistas(db, usuario, payload));
        if (payload.acao === 'salvar-perfil-social') return resposta(await salvarPerfilSocial(db, usuario, payload));
        if (payload.acao === 'amizade') return resposta(await alterarAmizade(db, usuario, payload));
        if (typeof payload.acao === 'string' && payload.acao.startsWith('sala-')) return resposta(await mutarSala(db, usuario, payload, new URL(request.url).origin));
        if (payload.acao === 'salvar-aparencia') return resposta(await salvarAparencia(db, usuario, payload));
        if (payload.acao === 'notificacoes-ver') return resposta(await verNotificacoes(db, usuario, payload));
        if (payload.acao === 'salvar-acervo') return resposta(await salvarComVersao(db, usuario, payload.tipo === 'editorial' ? 'editorial' : 'titulo', payload, p => salvarAcervo(db, usuario, p)));
        if (payload.acao === 'salvar-temporada') return resposta(await salvarTemporada(db, usuario, payload));
        if (payload.acao === 'salvar-episodio') return resposta(await salvarComVersao(db, usuario, 'episodio', payload, p => salvarEpisodio(db, usuario, p, new URL(request.url).origin)));
        if (payload.acao === 'progresso-episodio') return resposta(await salvarProgressoEpisodio(db, usuario, payload));
        return resposta(await mutar(db, usuario, payload));
    }
    catch (erro) {
        return await falha(erro, acao);
    }
}
