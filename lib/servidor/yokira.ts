import { exigirVoz } from './chat-regras';
import { bordaSql, comBorda, lerBorda } from './borda';
import { avisar } from './comunidade-base';
import { avisarFimDoPlano } from './apoiadores';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { AnyColumn } from 'drizzle-orm';
import { getDb } from '../../db';
import { lerConfiguracao } from './configuracoes';
import { primeiraVez } from './primeira-vez';
import * as s from '../../db/schema';
import { catalogo } from '../catalogo';
import { situacoesColecao, type ItemColecao, type SituacaoColecao } from '../colecao';
import { obterAcervo } from './catalogo-administrativo';
import { semNome } from '../jogos-visitante';
import { compararPalpite, ehArcade, PONTOS_MAXIMOS } from '../jogos-regras';
import { dadosPublicos, type DadosJogo } from './jogos-publicos';
import { ErroApi, identificador, inteiro, nomeInicial, texto } from './validacao';
import { porInstantes } from './memoria';
import { nomeLivre } from './nomes';
import { exigirAtivo, loteAtomico, promoverAdministradorConfigurado } from './permissoes';
import { denunciar, encerrarSuspensoes, moderar, titulosOcultos, exigirTituloDisponivel } from './moderacao';
import { registrarNivelAlcancado } from './notificacoes';
import { obterSessaoConta } from './autenticacao';
type Db = ReturnType<typeof getDb>;
type Usuario = typeof s.usuarios.$inferSelect;
const dia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const titulos = new Map(catalogo.map(item => [item.id, item]));
function publico(usuario: Usuario) { return { id: usuario.id, nome: usuario.nome, papel: usuario.papel, suspenso: usuario.suspenso, xp:usuario.xp, nivel:Math.floor(usuario.xp/100)+1 }; }
function itemColecao(item: typeof s.lista.$inferSelect): ItemColecao {
    return { tituloId: item.tituloId, situacao: item.situacao, episodiosVistos: item.episodiosVistos, nota: item.nota,
        criadoEm: new Date(item.criadoEm).toISOString(), atualizadoEm: new Date(item.atualizadoEm || item.criadoEm).toISOString() };
}
export async function contexto(request: Request) {
    const chatgptId = request.headers.get('oai-authenticated-user-id');
    const conta = chatgptId ? null : await obterSessaoConta(request);
    const id = chatgptId || conta?.id;
    if (!id || id.length > 160)
        throw new ErroApi('Entre com sua conta para continuar.', 401);
    if (chatgptId?.startsWith('conta:')) throw new ErroApi('Identidade inválida.', 401);
    const db = getDb();
    const ler = () => db.select().from(s.usuarios).where(eq(s.usuarios.id, id)).limit(1);
    let [usuario] = await ler();
    if (!usuario) {
        await db.insert(s.usuarios).values({ id, nome: await nomeLivre(db, conta?.nome || nomeInicial(request.headers)), criadoEm: Date.now() }).onConflictDoNothing();
        [usuario] = await ler();
    }
    // Só quem está suspenso paga esta consulta; vencido o prazo, a conta volta sozinha.
    if (usuario.suspenso && await encerrarSuspensoes(db, id)) usuario.suspenso = false;
    return { db, usuario: chatgptId ? await promoverAdministradorConfigurado(db, usuario, request.headers) : usuario };
}
async function limitar(db: Db, usuarioId: string, janela: string, max: number) {
    const [linha] = await db.insert(s.limites).values({ usuarioId, janela, quantidade: 1 }).onConflictDoUpdate({
        target: [s.limites.usuarioId, s.limites.janela], set: { quantidade: sql `${s.limites.quantidade}+1` }, setWhere: sql `${s.limites.quantidade}<${max}`
    }).returning();
    if (!linha)
        throw new ErroApi('Limite de atividades atingido. Tente novamente mais tarde.', 429);
    return max - linha.quantidade;
}
/** Os 100 com mais XP e os totais do site são iguais para todos: lidos uma vez por minuto. */
const ranking = (db: Db) => porInstantes('ranking', 60_000, async () => db.select({ id: s.usuarios.id, nome: s.usuarios.nome, xp: s.usuarios.xp, avatar: sql<string>`coalesce(${s.perfisSociais.avatar},'')`, borda: sql<string>`${bordaSql(sql`${s.usuarios.id}`)}` }).from(s.usuarios).leftJoin(s.perfisSociais,eq(s.perfisSociais.usuarioId,s.usuarios.id)).where(eq(s.usuarios.suspenso,false)).orderBy(desc(s.usuarios.xp),s.usuarios.id).limit(100).then(l => l.map(comBorda)));
const totais = (db: Db) => porInstantes('totais', 300_000, async () => {
    const [l] = await db.all<{ membros: number; atividades: number }>(sql`select (select count(*) from usuarios) membros,(select count(*) from publicacoes)+(select count(*) from respostas)+(select count(*) from jogos) atividades`);
    return { membros: Number(l?.membros) || 0, atividades: Number(l?.atividades) || 0 };
});
/**
 * Leitura pública: não consulta lista, progresso, jogos ou outras informações
 * particulares. O identificador vazio impede marcar votos de outra pessoa.
 */
export async function estadoPublico() {
    const db = getDb();
    const [membros, posts, estatisticas] = await Promise.all([
        ranking(db),
        publicacoes(db, ''),
        totais(db)
    ]);
    return {
        estatisticas,
        membros: membros.map(m => ({ ...m, nivel: Math.floor(m.xp / 100) + 1 })),
        publicacoes: posts, titulosOcultos: await titulosOcultos(db)
    };
}
export async function estado(db: Db, usuario: Usuario) {
    const metadados = new Map((await obterAcervo(db)).catalogo.map(item => [item.id, item]));
    const [membros, posts, minhaLista, progresso, jogos, estatisticas] = await Promise.all([
        ranking(db),
        publicacoes(db, usuario.id),
        db.select().from(s.lista).where(eq(s.lista.usuarioId, usuario.id)).orderBy(desc(s.lista.atualizadoEm), desc(s.lista.criadoEm)).limit(5000),
        db.select({ tituloId: s.progresso.tituloId, segundos: s.progresso.segundos }).from(s.progresso).where(eq(s.progresso.usuarioId, usuario.id)).limit(5000),
        db.select().from(s.jogos).where(eq(s.jogos.usuarioId, usuario.id)).orderBy(desc(s.jogos.atualizadoEm)).limit(30),
        totais(db)
    ]);
    const plano = await avisarFimDoPlano(db, usuario.id);
    const [foto] = await db.all<{ avatar: string; borda: string }>(sql`select avatar,${bordaSql(sql`perfis_sociais.usuario_id`)} borda from perfis_sociais where usuario_id=${usuario.id}`);
    return { usuario: { ...publico(usuario), apoiador: !!plano, plano, avatar: foto?.avatar || '', ...lerBorda(foto?.borda) }, titulosOcultos: await titulosOcultos(db), estatisticas, membros: membros.map(m => ({ ...m, nivel: Math.floor(m.xp / 100) + 1 })), publicacoes: posts, minhaLista: minhaLista.map(t => t.tituloId), colecao: minhaLista.map(itemColecao), progresso, jogos: jogos.map(j => jogoPublico(j, metadados)) };
}
/** O bloqueio vale nos dois sentidos, como no chat. */
const semBloqueio = (eu: string, autor: AnyColumn) => eu ? sql`not exists(select 1 from bloqueios_sociais b where (b.autor_id=${eu} and b.alvo_id=${autor}) or (b.autor_id=${autor} and b.alvo_id=${eu}))` : undefined;
const autorTexto = { id: s.usuarios.id, nome: s.usuarios.nome, avatar: sql<string>`coalesce((select avatar from perfis_sociais where usuario_id=${s.usuarios.id}),'')`, borda: sql<string>`${bordaSql(sql`${s.usuarios.id}`)}` };
export async function publicacoes(db: Db, usuarioId: string, id?: string, pagina?: { tipo: string; antes: number; limite: number }) {
    const posts = await db.select({ id: s.publicacoes.id, tipo: s.publicacoes.tipo, titulo: s.publicacoes.titulo, corpo: s.publicacoes.corpo, spoiler: s.publicacoes.spoiler, editadoEm: s.publicacoes.editadoEm, criadoEm: s.publicacoes.criadoEm, autor: autorTexto }).from(s.publicacoes).innerJoin(s.usuarios, eq(s.usuarios.id, s.publicacoes.autorId)).where(and(eq(s.publicacoes.oculto, false), semBloqueio(usuarioId, s.publicacoes.autorId), id ? eq(s.publicacoes.id, id) : undefined, pagina ? and(eq(s.publicacoes.tipo, pagina.tipo as 'forum'), sql`${s.publicacoes.criadoEm}<${pagina.antes}`) : undefined)).orderBy(desc(s.publicacoes.criadoEm)).limit(id ? 1 : pagina?.limite || 50);
    if (!posts.length)
        return [];
    const ids = posts.map(p => p.id);
    const [opcoes, votos, contagens, respostas] = await Promise.all([
        db.select().from(s.opcoes).where(inArray(s.opcoes.publicacaoId, ids)),
        db.select({ publicacaoId: s.votos.publicacaoId, tituloId: s.votos.tituloId, total: sql<number> `count(*)`, meuVoto: sql<number> `max(case when ${s.votos.usuarioId}=${usuarioId} then 1 else 0 end)` }).from(s.votos).where(inArray(s.votos.publicacaoId, ids)).groupBy(s.votos.publicacaoId, s.votos.tituloId),
        db.select({ publicacaoId: s.respostas.publicacaoId, total: sql<number> `count(*)` }).from(s.respostas).where(and(inArray(s.respostas.publicacaoId, ids), eq(s.respostas.oculto, false))).groupBy(s.respostas.publicacaoId),
        id ? db.select({ id: s.respostas.id, publicacaoId: s.respostas.publicacaoId, corpo: s.respostas.corpo, spoiler: s.respostas.spoiler, editadoEm: s.respostas.editadoEm, criadoEm: s.respostas.criadoEm, autor: autorTexto }).from(s.respostas).innerJoin(s.usuarios, eq(s.usuarios.id, s.respostas.autorId)).where(and(eq(s.respostas.publicacaoId, id), eq(s.respostas.oculto, false), semBloqueio(usuarioId, s.respostas.autorId))).orderBy(desc(s.respostas.criadoEm)).limit(200) : Promise.resolve([])
    ]);
    return posts.map(p => ({ ...p, autor: comBorda(p.autor), criadoEm: new Date(p.criadoEm).toISOString(), respostas: contagens.find(r => r.publicacaoId === p.id)?.total || 0, votos: votos.filter(v => v.publicacaoId === p.id).reduce((total, v) => total + v.total, 0), opcoes: opcoes.filter(o => o.publicacaoId === p.id).map(o => { const voto = votos.find(v => v.publicacaoId === p.id && v.tituloId === o.tituloId); return { tituloId: o.tituloId, votos: voto?.total || 0, meuVoto: !!voto?.meuVoto }; }), ...(id ? { comentarios: respostas.map(r => ({ ...r, autor: comBorda(r.autor), criadoEm: new Date(r.criadoEm).toISOString() })) } : {}) }));
}
const XP_TEXTO = { publicacoes: { xp: 10, porDia: 3 }, respostas: { xp: 2, porDia: 10 } } as const;
/** Só os primeiros textos do dia rendem, e texto repetido não rende nunca. Publicar continua liberado. */
async function xpDoTexto(db: Db, id: string, tabela: keyof typeof XP_TEXTO, corpo: string, agora: number) {
    const { xp, porDia } = XP_TEXTO[tabela], t = sql.raw(tabela);
    const [l] = await db.all<{ hoje: number; repetido: number }>(sql`select (select count(*) from ${t} where autor_id=${id} and xp>0 and criado_em>${agora - 86400000}) hoje,
        exists(select 1 from ${t} where autor_id=${id} and lower(trim(corpo))=lower(trim(${corpo}))) repetido`);
    return l.repetido || l.hoje >= porDia ? 0 : xp;
}
export async function mutar(db: Db, usuario: Usuario, p: Record<string, unknown>) {
    exigirAtivo(usuario);
    const acao = texto(p.acao, 'Ação', 1, 30);
    const agora = Date.now();
    const acervo = ['lista', 'acompanhamento', 'progresso', 'publicar', 'votar'].includes(acao) ? await obterAcervo(db, true) : null;
    const titulos = new Map((acervo?.catalogo || catalogo).map(item => [item.id, item]));
    const titulo = (valor: unknown) => {
        const id = identificador(valor);
        if (!titulos.has(id)) throw new ErroApi('Título não encontrado.', 404);
        return id;
    };
    await limitar(db, usuario.id, `minuto:${Math.floor(agora / 60000)}`, 60);
    if (acao === 'denunciar') return denunciar(db, usuario, p);
    if (acao === 'simular-evolucao') {
        if (usuario.papel !== 'administrador') throw new ErroApi('Somente administradores podem simular a evolução.', 403);
        const guarda = `xp-real:${usuario.id}`;
        if (p.restaurar === true) {
            const real = await lerConfiguracao<{ xp: number | null }>(db, guarda, { xp: null });
            if (real.xp === null) throw new ErroApi('Você já está no seu nível de verdade.', 409);
            await loteAtomico(db, [sql`update usuarios set xp=${real.xp} where id=${usuario.id}`, sql`delete from configuracoes where chave=${guarda}`]);
            return { ok: true, xp: real.xp };
        }
        const xp = Number(p.xp);
        if (!Number.isInteger(xp) || xp < 0 || xp > 10_000_000) throw new ErroApi('XP inválido.');
        // O XP de verdade fica guardado na primeira mudança e volta com um toque.
        await loteAtomico(db, [sql`insert or ignore into configuracoes(chave,valor,atualizado_em) select ${guarda},json_object('xp',xp),${agora} from usuarios where id=${usuario.id}`,
            sql`update usuarios set xp=${xp} where id=${usuario.id}`]);
        return { ok: true, xp };
    }
    if (['suspender-usuario', 'alterar-papel', 'moderar-conteudo', 'resolver-denuncia', 'moderar-catalogo', 'editar-usuario', 'editar-conteudo'].includes(acao)) return moderar(db, usuario, p);
    if (acao === 'lista') {
        const tituloId = titulo(p.tituloId);
        await exigirTituloDisponivel(db, tituloId);
        if (p.adicionado !== undefined && typeof p.adicionado !== 'boolean')
            throw new ErroApi('Escolha se o título deve ser adicionado ou removido.');
        const cond = and(eq(s.lista.usuarioId, usuario.id), eq(s.lista.tituloId, tituloId));
        if (p.adicionado !== true) {
            const removidos = await db.delete(s.lista).where(cond).returning();
            if (removidos.length || p.adicionado === false)
                return { ok: true, adicionado: false };
        }
        await db.insert(s.lista).values({ usuarioId: usuario.id, tituloId, criadoEm: agora, atualizadoEm: agora }).onConflictDoNothing();
        return { ok: true, adicionado: true };
    }
    if (acao === 'acompanhamento') {
        const tituloId = titulo(p.tituloId), meta = titulos.get(tituloId)!;
        await exigirTituloDisponivel(db, tituloId);
        if (typeof p.situacao !== 'string' || !situacoesColecao.includes(p.situacao as SituacaoColecao))
            throw new ErroApi('Situação de acompanhamento inválida.');
        const situacao = p.situacao as SituacaoColecao;
        const informado = inteiro(p.episodiosVistos, 'Episódios vistos', 0, meta.episodios || 100000);
        const episodiosVistos = situacao === 'concluido' && meta.episodios > 0 ? meta.episodios : informado;
        const nota = p.nota === null ? null : inteiro(p.nota, 'Nota', 1, 10);
        const [item] = await db.insert(s.lista).values({ usuarioId: usuario.id, tituloId, situacao, episodiosVistos, nota, criadoEm: agora, atualizadoEm: agora })
            .onConflictDoUpdate({ target: [s.lista.usuarioId, s.lista.tituloId], set: { situacao, episodiosVistos, nota, atualizadoEm: agora } }).returning();
        if (nota !== null) await loteAtomico(db, [primeiraVez(usuario.id, 'nota', tituloId)]);
        return { ok: true, item: itemColecao(item) };
    }
    if (acao === 'progresso') {
        const tituloId = p.tituloId === 'demonstracao' ? 'demonstracao' : titulo(p.tituloId);
        await exigirTituloDisponivel(db, tituloId);
        const segundos = inteiro(p.segundos, 'Progresso', 0, 86400);
        await db.insert(s.progresso).values({ usuarioId: usuario.id, tituloId, segundos, atualizadoEm: agora }).onConflictDoUpdate({ target: [s.progresso.usuarioId, s.progresso.tituloId], set: { segundos, atualizadoEm: agora } });
        return { ok: true };
    }
    if (acao === 'perfil') {
        const nome = texto(p.nome, 'Nome', 2, 60);
        await db.update(s.usuarios).set({ nome }).where(eq(s.usuarios.id, usuario.id));
        return { ok: true, usuario: { ...publico(usuario), nome } };
    }
    if (acao === 'publicar') {
        const tipo = texto(p.tipo, 'Tipo', 1, 20);
        if (!['forum', 'editorial', 'lista'].includes(tipo))
            throw new ErroApi('Tipo inválido.');
        if (tipo === 'editorial' && !['editor', 'administrador'].includes(usuario.papel))
            throw new ErroApi('Apenas a equipe editorial pode publicar editoriais.', 403);
        const tituloTexto = texto(p.titulo, 'Título', 3, 160), corpo = texto(p.corpo, 'Conteúdo', 3, 10000);
        let tituloIds: string[] = [];
        if (tipo === 'lista') {
            if (!Array.isArray(p.tituloIds) || p.tituloIds.length < 2 || p.tituloIds.length > 20)
                throw new ErroApi('Escolha entre 2 e 20 títulos.');
            tituloIds = [...new Set(p.tituloIds.map(titulo))];
            await Promise.all(tituloIds.map(id => exigirTituloDisponivel(db, id)));
            if (tituloIds.length < 2)
                throw new ErroApi('Escolha títulos diferentes.');
        }
        await exigirVoz(db, usuario, `${tituloTexto} ${corpo}`);
        await limitar(db, usuario.id, `publicar:${dia()}`, 20);
        const id = crypto.randomUUID(), xp = await xpDoTexto(db, usuario.id, 'publicacoes', corpo, agora);
        const ins = sql`insert into publicacoes(id,autor_id,tipo,titulo,corpo,criado_em,xp,spoiler)
            select ${id},${usuario.id},${tipo},${tituloTexto},${corpo},${agora},${xp},${p.spoiler === true ? 1 : 0}
            where exists(select 1 from usuarios where id=${usuario.id} and suspenso=0
                and (${tipo}<>'editorial' or papel in ('editor','administrador'))) returning id`;
        const [salvo] = await loteAtomico(db, [ins,
            sql`update usuarios set xp=xp+${xp} where id=${usuario.id} and changes()>0`,
            registrarNivelAlcancado(usuario.id, xp, `/?p=${tipo === 'lista' ? 'listas' : 'forum'}&post=${id}`),
            ...tituloIds.map(tituloId => sql`insert into opcoes(publicacao_id,titulo_id)
                select ${id},${tituloId} where exists(select 1 from publicacoes where id=${id} and autor_id=${usuario.id})`)
        ]);
        if (!salvo.results.length) throw new ErroApi('Sua permissão de publicação não está mais ativa.', 403);
        return { ok: true, id };
    }
    if (acao === 'responder') {
        const publicacaoId = identificador(p.publicacaoId), corpo = texto(p.corpo, 'Resposta', 1, 4000);
        const [post] = await db.select({ id: s.publicacoes.id, autorId: s.publicacoes.autorId, tipo: s.publicacoes.tipo }).from(s.publicacoes).where(and(eq(s.publicacoes.id, publicacaoId), eq(s.publicacoes.oculto, false))).limit(1);
        if (!post)
            throw new ErroApi('Publicação não encontrada.', 404);
        await exigirVoz(db, usuario, corpo);
        await limitar(db, usuario.id, `responder:${dia()}`, 100);
        // Responder a si mesmo é conversa normal, só não rende.
        const id = crypto.randomUUID(), xp = post.autorId === usuario.id ? 0 : await xpDoTexto(db, usuario.id, 'respostas', corpo, agora);
        const [salvo] = await loteAtomico(db, [
            sql`insert into respostas(id,publicacao_id,autor_id,corpo,criado_em,xp,spoiler) select ${id},${publicacaoId},${usuario.id},${corpo},${agora},${xp},${p.spoiler === true ? 1 : 0}
                where exists(select 1 from publicacoes where id=${publicacaoId} and oculto=0)
                and exists(select 1 from usuarios where id=${usuario.id} and suspenso=0) returning id`,
            sql`update usuarios set xp=xp+${xp} where id=${usuario.id} and changes()>0`,
            registrarNivelAlcancado(usuario.id, xp, `/?p=forum&post=${publicacaoId}`),
            ...(post.autorId === usuario.id ? [] : [avisar(post.autorId, `resposta:${id}`, 'Responderam você no fórum', 'respondeu sua publicação.', `/?p=${post.tipo === 'lista' ? 'listas' : 'forum'}&post=${publicacaoId}`, usuario.id, sql`exists(select 1 from respostas where id=${id}) and not exists(select 1 from bloqueios_sociais where (autor_id=${usuario.id} and alvo_id=${post.autorId}) or (autor_id=${post.autorId} and alvo_id=${usuario.id}))`)])
        ]);
        if (!salvo.results.length) throw new ErroApi('Publicação indisponível.', 404);
        return { ok: true, id };
    }
    if (acao === 'votar') {
        const publicacaoId = identificador(p.publicacaoId), tituloId = titulo(p.tituloId);
        await exigirTituloDisponivel(db, tituloId);
        const [opcao] = await db.select().from(s.opcoes).innerJoin(s.publicacoes, eq(s.publicacoes.id, s.opcoes.publicacaoId)).where(and(eq(s.opcoes.publicacaoId, publicacaoId), eq(s.opcoes.tituloId, tituloId), eq(s.publicacoes.oculto, false))).limit(1);
        if (!opcao)
            throw new ErroApi('Opção de voto inválida.');
        const [salvo] = await loteAtomico(db, [sql`insert into votos(publicacao_id,usuario_id,titulo_id)
            select ${publicacaoId},${usuario.id},${tituloId} where exists(select 1 from publicacoes where id=${publicacaoId} and oculto=0)
            and exists(select 1 from usuarios where id=${usuario.id} and suspenso=0)
            on conflict(publicacao_id,usuario_id) do update set titulo_id=excluded.titulo_id returning publicacao_id`]);
        if (!salvo.results.length) throw new ErroApi('Publicação indisponível.', 404);
        return { ok: true, tituloId };
    }
    if (acao === 'jogo')
        return jogar(db, usuario, p);
    throw new ErroApi('Ação desconhecida.');
}
function jogoPublico(jogo: typeof s.jogos.$inferSelect, metadados: Map<string, {sinopse: string; nome?: string}> = titulos) { return dadosPublicos(jogo, id => { const t = metadados.get(id); return t?.nome ? semNome({ nome: t.nome, sinopse: t.sinopse }) : t?.sinopse; }); }
/** Jogos de habilidade rodam no aparelho. O servidor guarda uma linha por dia e o recorde; nada aqui vale XP direto, então pontuação inventada não rende nada. */
async function jogarArcade(db: Db, usuario: Usuario, modo: string, pontos: unknown) {
    const eu = usuario.id, recorde = async () => Number((await db.all<{ n: number | null }>(sql`select max(json_extract(dados,'$.melhor')) n from jogos where usuario_id=${eu} and modo=${modo} and json_valid(dados)`))[0]?.n) || 0;
    if (pontos === undefined) return { ok: true, jogo: { modo, recorde: await recorde() } };
    const feitos = inteiro(pontos, 'Pontos', 0, PONTOS_MAXIMOS), antes = await recorde(), agora = Date.now(), id = `${eu}:${modo}:${dia()}`;
    await limitar(db, eu, `${modo}:${dia()}`, 200);
    await db.run(sql`insert into jogos(id,usuario_id,modo,dados,criado_em,atualizado_em) values(${id},${eu},${modo},json_object('melhor',${feitos},'partidas',1,'concluido',json('true')),${agora},${agora})
     on conflict(id) do update set atualizado_em=${agora},dados=json_object('melhor',max(json_extract(jogos.dados,'$.melhor'),${feitos}),'partidas',json_extract(jogos.dados,'$.partidas')+1,'concluido',json('true'))`);
    return { ok: true, jogo: { modo, pontos: feitos, recorde: Math.max(antes, feitos), novoRecorde: feitos > antes } };
}
async function jogar(db: Db, usuario: Usuario, p: Record<string, unknown>) {
    const modo = texto(p.modo, 'Modo', 1, 20), agora = Date.now();
    if (ehArcade(modo)) return jogarArcade(db, usuario, modo, p.pontos);
    const acervo = await obterAcervo(db);
    const titulos = new Map(acervo.catalogo.map(item => [item.id, item]));
    const titulo = (valor: unknown) => { const id = identificador(valor); if (!titulos.has(id)) throw new ErroApi('Título indisponível.', 404); return id; };
    const sorteio = () => { const ids = [...titulos.keys()]; return ids[crypto.getRandomValues(new Uint32Array(1))[0] % ids.length]; };
    const minimo = modo === 'quiz' ? 4 : modo === 'torneio' ? 8 : modo === 'duelo' ? 2 : 1;
    if (titulos.size < minimo) throw new ErroApi('Ainda não há títulos publicados suficientes para este jogo.', 409);
    if (modo === 'adivinhe') {
        const id = `${usuario.id}:adivinhe:${dia()}`;
        let [jogo] = await db.select().from(s.jogos).where(and(eq(s.jogos.id, id), eq(s.jogos.usuarioId, usuario.id))).limit(1);
        if (!jogo) {
            const respostaId = sorteio(), meta = titulos.get(respostaId)!;
            const dados: DadosJogo = { respostaId, tentativas: [], concluido: false, ganhou: false, limite: 6, dica: { ano: meta.ano, generos: meta.generos, tipo: meta.tipo } };
            await db.insert(s.jogos).values({ id, usuarioId: usuario.id, modo, dados: JSON.stringify(dados), criadoEm: agora, atualizadoEm: agora }).onConflictDoNothing();
            [jogo] = await db.select().from(s.jogos).where(eq(s.jogos.id, id)).limit(1);
        }
        if (p.tituloId !== undefined) {
            const palpite = titulo(p.tituloId), dados = JSON.parse(jogo.dados) as DadosJogo;
            if (dados.concluido)
                return { ok: true, jogo: jogoPublico(jogo, titulos) };
            if (dados.tentativas!.some(t => t.tituloId === palpite))
                return { ok: true, jogo: jogoPublico(jogo, titulos) };
            const acertou = palpite === dados.respostaId;
            dados.tentativas!.push({ tituloId: palpite, acertou, pista: compararPalpite(dados.dica!, titulos.get(palpite)!) });
            dados.ganhou = acertou;
            dados.concluido = acertou || dados.tentativas!.length >= 6;
            const novo = JSON.stringify(dados);
            const alterados = await db.update(s.jogos).set({ dados: novo, atualizadoEm: agora }).where(and(eq(s.jogos.id, id), eq(s.jogos.dados, jogo.dados))).returning();
            if (!alterados.length)
                throw new ErroApi('O jogo mudou em outra aba. Atualize e tente novamente.', 409);
            jogo = alterados[0];
        }
        return { ok: true, jogo: jogoPublico(jogo, titulos) };
    }
    if (modo === 'quiz' || modo === 'torneio') {
        const id = `${usuario.id}:${modo}:${dia()}`;
        let [jogo] = await db.select().from(s.jogos).where(and(eq(s.jogos.id, id), eq(s.jogos.usuarioId, usuario.id))).limit(1);
        if (!jogo) {
            const embaralhar = (ids: string[]) => { const copia = [...ids]; for (let i = copia.length - 1; i > 0; i--) {
                const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
                [copia[i], copia[j]] = [copia[j], copia[i]];
            } return copia; };
            const ids = embaralhar([...titulos.keys()]);
            let dados: DadosJogo;
            if (modo === 'quiz')
                dados = { indice: 0, pontos: 0, versao: 0, concluido: false, questoes: ids.slice(0, 5).map(respostaId => ({ respostaId, opcoes: embaralhar([respostaId, ...embaralhar(ids.filter(id => id !== respostaId)).slice(0, 3)]) })) };
            else
                dados = { fila: ids.slice(0, 8), proxima: [], rodada: 1, versao: 0, concluido: false };
            await db.insert(s.jogos).values({ id, usuarioId: usuario.id, modo, dados: JSON.stringify(dados), criadoEm: agora, atualizadoEm: agora }).onConflictDoNothing();
            [jogo] = await db.select().from(s.jogos).where(eq(s.jogos.id, id)).limit(1);
        }
        if (p.tituloId !== undefined) {
            const escolhido = titulo(p.tituloId), dados = JSON.parse(jogo.dados) as DadosJogo;
            if (dados.concluido)
                return { ok: true, jogo: jogoPublico(jogo, titulos) };
            if (p.versao !== undefined && inteiro(p.versao, 'Versão', 0, 100) !== dados.versao)
                throw new ErroApi('O jogo mudou. Atualize e tente novamente.', 409);
            if (modo === 'quiz') {
                const questao = dados.questoes![dados.indice!];
                if (!questao.opcoes.includes(escolhido))
                    throw new ErroApi('Escolha uma opção desta pergunta.');
                const acertou = escolhido === questao.respostaId;
                dados.ultima = { acertou, respostaId: questao.respostaId };
                dados.pontos! += Number(acertou);
                dados.indice!++;
                dados.concluido = dados.indice! >= dados.questoes!.length;
            }
            else {
                if (!dados.fila!.slice(0, 2).includes(escolhido))
                    throw new ErroApi('Escolha um título do confronto atual.');
                dados.fila = dados.fila!.slice(2);
                dados.proxima!.push(escolhido);
                if (!dados.fila.length) {
                    if (dados.proxima!.length === 1) {
                        dados.campeaoId = dados.proxima![0];
                        dados.concluido = true;
                    }
                    else {
                        dados.fila = dados.proxima;
                        dados.proxima = [];
                        dados.rodada!++;
                    }
                }
            }
            dados.versao!++;
            const alterados = await db.update(s.jogos).set({ dados: JSON.stringify(dados), atualizadoEm: agora }).where(and(eq(s.jogos.id, id), eq(s.jogos.dados, jogo.dados))).returning();
            if (!alterados.length)
                throw new ErroApi('O jogo mudou em outra aba. Atualize e tente novamente.', 409);
            jogo = alterados[0];
        }
        return { ok: true, jogo: jogoPublico(jogo, titulos) };
    }
    if (modo === 'gacha') {
        const restantes = await limitar(db, usuario.id, `gacha:${dia()}`, 3), tituloId = sorteio(), id = crypto.randomUUID();
        const dados = { tituloId, restantes };
        await db.insert(s.jogos).values({ id, usuarioId: usuario.id, modo, dados: JSON.stringify(dados), criadoEm: agora, atualizadoEm: agora });
        return { ok: true, jogo: { id, modo, ...dados } };
    }
    if (modo === 'duelo') {
        const vencedorId = titulo(p.tituloId), perdedorId = titulo(p.adversarioId);
        if (vencedorId === perdedorId)
            throw new ErroApi('Escolha dois títulos diferentes.');
        const restantes = await limitar(db, usuario.id, `duelo:${dia()}`, 20), id = crypto.randomUUID(), dados = { vencedorId, perdedorId, restantes };
        await db.insert(s.jogos).values({ id, usuarioId: usuario.id, modo, dados: JSON.stringify(dados), criadoEm: agora, atualizadoEm: agora });
        return { ok: true, jogo: { id, modo, ...dados } };
    }
    if (modo === 'tier') {
        if (!p.tiers || typeof p.tiers !== 'object' || Array.isArray(p.tiers))
            throw new ErroApi('Ranking inválido.');
        const entrada = p.tiers as Record<string, unknown>, tiers: Record<string, string[]> = {}, vistos = new Set<string>();
        if (Object.keys(entrada).some(k => !['S', 'A', 'B', 'C', 'D'].includes(k)))
            throw new ErroApi('Faixa inválida.');
        for (const faixa of ['S', 'A', 'B', 'C', 'D']) {
            const itens = entrada[faixa] ?? [];
            if (!Array.isArray(itens) || itens.length > 100)
                throw new ErroApi('Ranking inválido.');
            tiers[faixa] = itens.map(titulo);
            for (const item of tiers[faixa]) {
                if (vistos.has(item))
                    throw new ErroApi('Título repetido no ranking.');
                vistos.add(item);
            }
        }
        if (vistos.size > 100)
            throw new ErroApi('Use até 100 títulos.');
        const id = crypto.randomUUID(), dados = JSON.stringify({ tiers });
        await limitar(db, usuario.id, `tier:${dia()}`, 30);
        await db.insert(s.jogos).values({ id, usuarioId: usuario.id, modo, dados, criadoEm: agora, atualizadoEm: agora });
        return { ok: true, jogo: { id, modo, tiers } };
    }
    throw new ErroApi('Modo de jogo indisponível.');
}
export async function obterTier(db: Db, id: string) { const [jogo] = await db.select().from(s.jogos).where(and(eq(s.jogos.id, id), eq(s.jogos.modo, 'tier'))).limit(1); if (!jogo)
    throw new ErroApi('Tier list não encontrada.', 404); return { id: jogo.id, tiers: (JSON.parse(jogo.dados) as DadosJogo).tiers }; }
