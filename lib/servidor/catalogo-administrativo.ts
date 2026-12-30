import { sql } from 'drizzle-orm';
import { catalogo, editoriais, type Anime, type Editorial } from '../catalogo';
import { completarFicha } from '../pistas';
import { porInstantes } from './memoria';
import { podeVideos, talvezVideos, loteAtomico, type Db, type Usuario } from './permissoes';
import { ErroApi } from './validacao';
import { validarAlteracaoAcervo } from './validacao-acervo';

export type TituloAdministrativo = Anime & { oculto: boolean };
export type EditorialAdministrativo = Editorial & { oculto: boolean };
type Sobreposicao = { tipo: 'titulo' | 'editorial'; alvo_id: string; dados: string; oculto: number };
type Acervo = { catalogo: TituloAdministrativo[]; editoriais: EditorialAdministrativo[] };
let montado: { marca: string; tudo: Acervo; publico: Acervo } | null = null;
/** O banco troca a marca a cada mudança no acervo. Enquanto ela for a mesma, vale o que já foi conferido. */
async function marcaDoAcervo(db: Db) {
    try { return (await db.all<{ valor: string }>(sql`select valor from configuracoes where chave='acervo-marca'`))[0]?.valor || ''; }
    catch { return ''; }
}
export async function obterAcervo(db: Db, incluirOcultos = false): Promise<Acervo> {
    const marca = await marcaDoAcervo(db);
    if (!marca || montado?.marca !== marca) {
        const tudo = await montarAcervo(db);
        montado = { marca, tudo, publico: { catalogo: tudo.catalogo.filter(t => !t.oculto), editoriais: tudo.editoriais.filter(e => !e.oculto) } };
    }
    const { catalogo: titulos, editoriais: textos } = incluirOcultos ? montado!.tudo : montado!.publico;
    if (incluirOcultos) return { catalogo: [...titulos], editoriais: [...textos] };
    const cheios = await comEpisodio(db);
    return { catalogo: cheios ? titulos.map(t => cheios.has(t.id) ? t : { ...t, semVideo: true }) : [...titulos], editoriais: [...textos] };
}
/** Títulos com episódio que já dá para assistir. Se a leitura falhar, ninguém ganha selo, mas o acervo abre. */
async function comEpisodio(db: Db): Promise<Set<string> | null> {
    try {
        return await porInstantes('acervo-com-video', 300_000, async () => new Set((await db.all<{ id: string }>(sql`select distinct e.titulo_id id from episodios e left join temporadas t on t.id=e.temporada_id
            where e.publicado=1 and e.arquivado=0 and coalesce(t.arquivado,0)=0 and (e.estreia_em is null or e.estreia_em<=${Date.now()})`)).map(x => x.id)));
    } catch { return null; }
}
const doCodigo = new Set(catalogo.map(t => t.id));
async function montarAcervo(db: Db): Promise<Acervo> {
    const [sobreposicoes, disponibilidade] = await Promise.all([
        db.all<Sobreposicao>(sql`select tipo,alvo_id,dados,oculto from sobreposicoes_conteudo`),
        db.all<{ titulo_id: string; oculto: number }>(sql`select titulo_id,oculto from catalogo_disponibilidade`)
    ]);
    const titulosOcultos = new Map(disponibilidade.map(item => [item.titulo_id, !!item.oculto]));
    const titulos = new Map<string, TituloAdministrativo>(catalogo.map(item => [item.id, { ...item, oculto: titulosOcultos.get(item.id) ?? false }]));
    const textos = new Map<string, EditorialAdministrativo>(editoriais.map(item => [item.id, { ...item, oculto: false }]));
    for (const item of sobreposicoes) {
        // A mesma validação da escrita mantém os dados persistidos dentro do contrato.
        // Um registro estragado fica de fora sozinho, em vez de derrubar o acervo inteiro.
        let validado: ReturnType<typeof validarAlteracaoAcervo>;
        try { validado = validarAlteracaoAcervo({ tipo: item.tipo, alvoId: item.alvo_id, dados: JSON.parse(item.dados), oculto: !!item.oculto, motivo: 'Leitura do acervo' }); }
        catch { console.error('ACERVO-03', item.alvo_id); continue; }
        if (validado.tipo === 'titulo') titulos.set(item.alvo_id, { ...validado.dados, id: item.alvo_id, oculto: titulosOcultos.get(item.alvo_id) ?? false });
        else if (textos.has(item.alvo_id)) textos.set(item.alvo_id, { ...validado.dados, id: item.alvo_id, oculto: !!item.oculto });
    }
    // A equipe criou um título que depois também chegou pelo código: vale o dela, sem repetir.
    const daEquipe = new Set([...titulos.values()].filter(t => !doCodigo.has(t.id)).map(t => t.slug));
    for (const [id, t] of titulos) if (doCodigo.has(id) && daEquipe.has(t.slug)) titulos.delete(id);
    return { catalogo: [...titulos.values()].map(completarFicha), editoriais: [...textos.values()] };
}
export async function salvarAcervo(db: Db, usuario: Usuario, payload: Record<string, unknown>) {
    if (!talvezVideos(usuario)) throw new ErroApi('Sua conta não pode editar o acervo.', 403);
    const p = validarAlteracaoAcervo(payload);
    const atual = await obterAcervo(db, true);
    const base = p.tipo === 'titulo' ? atual.catalogo : atual.editoriais;
    if (p.alvoId && !base.some(item => item.id === p.alvoId)) throw new ErroApi('Conteúdo não encontrado.', 404);
    if (p.tipo === 'titulo' && atual.catalogo.some(item => item.id !== p.alvoId && item.slug === p.dados.slug))
        throw new ErroApi('Este slug já pertence a outro título.', 409);
    const id = p.alvoId ?? crypto.randomUUID();
    // A data de entrada é do servidor: vale a da criação, e editar não faz o anime voltar a ser novo.
    if (p.tipo === 'titulo') { const antes = atual.catalogo.find(item => item.id === p.alvoId)?.adicionadoEm; delete p.dados.adicionadoEm; if (!p.alvoId) p.dados.adicionadoEm = Date.now(); else if (antes) p.dados.adicionadoEm = antes; }
    const alterar = sql`insert into sobreposicoes_conteudo(tipo,alvo_id,dados,oculto)
        select ${p.tipo},${id},${JSON.stringify(p.dados)},${p.oculto ? 1 : 0} where ${podeVideos(usuario.id)}
        on conflict(tipo,alvo_id) do update set dados=excluded.dados,oculto=excluded.oculto returning alvo_id as id`;
    const auditar = sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em)
        select ${crypto.randomUUID()},${usuario.id},'salvar-acervo',${p.tipo},${id},${p.motivo},${Date.now()} where changes()>0`;
    const disponibilidade = sql`insert into catalogo_disponibilidade(titulo_id,oculto)
        select ${id},${p.oculto ? 1 : 0} where ${podeVideos(usuario.id)}
        on conflict(titulo_id) do update set oculto=excluded.oculto`;
    try {
        const [alterados] = await loteAtomico(db, p.tipo === 'titulo' ? [alterar, auditar, disponibilidade] : [alterar, auditar]);
        if (!alterados.results.length) throw new ErroApi('Sua permissão não está mais ativa.', 403);
        return { ok: true, id };
    } catch (erro) {
        let causa: unknown = erro;
        for (let i = 0; causa instanceof Error && i < 5; i++, causa = causa.cause) {
            if (causa.message.includes('sobreposicoes_slug_unico')) throw new ErroApi('Este slug já pertence a outro título.', 409);
        }
        throw erro;
    }
}
