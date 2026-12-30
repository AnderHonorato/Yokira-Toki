import { sql } from 'drizzle-orm';
import { loteAtomico, type Db, type Usuario } from './permissoes';
import { ErroApi } from './validacao';
import { sincronizarConquistas } from './conquistas';
import { mapaCategorias } from './categorias';
import { contarSociais, listarNotificacoesSociais, lerNotificacoesSociais } from './notificacoes-sociais';
import { contarAvisos, gerarAvisosEpisodio, lerAvisos, listarAvisos, nomearAvisos } from './avisos';
import { origemNotificacao, type Notificacao } from '../notificacoes';

export type { Notificacao } from '../notificacoes';
/** Executar logo após conceder XP no mesmo lote: registra a atividade que cruzou o nível. */
export function registrarNivelAlcancado(usuarioId: string, pontos: number, destino: string) {
    const origem = origemNotificacao(destino).caminho;
    return sql`insert or ignore into notificacoes(id,usuario_id,evento,tipo,titulo,descricao,destino,criado_em)
        select lower(hex(randomblob(16))),id,'nivel:'||(cast(xp/100 as integer)+1),'nivel',
            'Nível '||(cast(xp/100 as integer)+1)||' alcançado',
            'Esta participação abriu um novo capítulo da sua jornada.',${origem},${Date.now()}
        from usuarios where id=${usuarioId} and changes()>0 and xp>=100 and xp%100<${pontos}`;
}
/** Só os níveis mais recentes viram aviso: um salto de milhares de níveis não pode criar (nem reler) milhares de linhas. */
const NIVEIS_NO_SINO = 12;
/** Os avisos que contam para a pessoa: conquistas e os últimos níveis. Cada metade tem o seu índice, então o custo não cresce com o acúmulo antigo. */
const meus = (id: string) => sql`(select *,rowid ordem from notificacoes where usuario_id=${id} and tipo='conquista' union all
    select *,rowid ordem from notificacoes where usuario_id=${id} and evento in (select 'nivel:'||(cast(max(0,u.xp)/100 as integer)+1-k.value) from usuarios u,json_each(${JSON.stringify(Array.from({ length: NIVEIS_NO_SINO }, (_, i) => i))}) k where u.id=${id}))`;
const colunas = sql`id,tipo,titulo,descricao,destino,criado_em as criadoEm,lida_em as lidaEm,celebrada_em as celebradaEm,badge_id as badgeId`;
function eventos(resultado: { results?: unknown[] }): Notificacao[] {
    return ((resultado.results || []) as Notificacao[]).map(item => ({
        ...item, destino: origemNotificacao(item.destino).caminho,
    }));
}
/** As condições e o XP vêm do banco; a identidade vem exclusivamente da sessão. */
export async function listarNotificacoes(db: Db, usuario: Usuario, leve = false): Promise<Notificacao[]> { return (await paginaNotificacoes(db, usuario, leve)).notificacoes; }
const PAGINA = 60;
/** Uma página por vez. Os baús que ainda não foram abertos vêm sempre, mesmo que sejam antigos. */
export async function paginaNotificacoes(db: Db, usuario: Usuario, leve = false, antes = 0): Promise<{ notificacoes: Notificacao[]; mais: boolean; naoLidas: number }> {
    if (antes) leve = true;
    const agora = Date.now(), id = usuario.id;
    const resultado = await loteAtomico(db, [
        // A checagem automática só lê; a apuração completa roda ao entrar, ao ganhar pontos e de tempos em tempos.
        ...(leve ? [] : sincronizarConquistas(id, await mapaCategorias(db))),
        ...(leve ? [] : [sql`with recursive niveis(n,limite) as (
                select max(2,cast(max(0,xp)/100 as integer)+2-${sql.raw(String(NIVEIS_NO_SINO))}),cast(max(0,xp)/100 as integer)+1 from usuarios where id=${id} and xp>=100
                union all select n+1,limite from niveis where n<limite
            ) insert or ignore into notificacoes(id,usuario_id,evento,tipo,titulo,descricao,destino,criado_em)
            select lower(hex(randomblob(16))),${id},'nivel:'||n,'nivel','Nível '||n||' alcançado',
                'Sua participação abriu um novo capítulo da sua jornada.','/?p=perfil',${agora} from niveis`]),
        sql`select coalesce(sum(tipo<>'nivel'),0)+coalesce(max(tipo='nivel'),0) n from ${meus(id)} where apagada=0 and lida_em is null`, contarSociais(id), contarAvisos(id),
        antes ? sql`select 1 where 0` : sql`select ${colunas} from ${meus(id)} where celebrada_em is null order by 0+criado_em desc limit 500`,
        sql`select ${colunas} from ${meus(id)} where apagada=0 and celebrada_em is not null ${antes ? sql`and criado_em<${antes}` : sql``} order by 0+criado_em desc,ordem desc limit ${PAGINA + 1}`,
        listarNotificacoesSociais(id, antes),
        ...(leve ? [] : [gerarAvisosEpisodio(id)]),
        listarAvisos(id, antes),
    ]);
    // Do fim para o começo: avisos, (geração), sociais, já abertas, por abrir e as três contagens.
    const fim = resultado.length - (leve ? 0 : 1), avisos = await nomearAvisos(db, eventos(resultado[resultado.length - 1]));
    const ordem = (a: Notificacao, b: Notificacao) => b.criadoEm - a.criadoEm || b.id.localeCompare(a.id);
    const historico = [...eventos(resultado[fim - 3]), ...eventos(resultado[fim - 2]), ...avisos].sort(ordem);
    const naoLidas = [7, 6, 5].reduce((n, i) => n + Number((resultado[fim - i].results?.[0] as { n?: number })?.n || 0), 0);
    return { notificacoes: [...eventos(resultado[fim - 4]), ...historico.slice(0, PAGINA)].sort(ordem), mais: historico.length > PAGINA, naoLidas };
}
/** Tira do histórico sem esquecer que aconteceu: o mesmo aviso não volta, e baú fechado continua esperando. */
export async function apagarNotificacoes(db: Db, usuario: Usuario, p: Record<string, unknown>) {
    const eu = usuario.id, ids = p.ids === undefined ? p.id === undefined ? null : [p.id] : p.ids;
    if (ids !== null && (!Array.isArray(ids) || !ids.length || ids.length > 200 || ids.some(id => typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)))) throw new ErroApi('Notificação inválida.');
    if (!ids && p.lidas !== true && p.todas !== true && p.niveis !== true) throw new ErroApi('Escolha o que apagar.');
    const grupos = ids ? Array.from({ length: Math.ceil(ids.length / 80) }, (_, i) => sql`id in (${sql.join(ids.slice(i * 80, i * 80 + 80).map(id => sql`${id}`), sql`,`)})`) : [p.todas === true ? sql`1=1` : sql`lida_em is not null`];
    // Apagar também lê: o que sai da lista não pode continuar contando no sino.
    const agora = Date.now(), some = sql`apagada=1,lida_em=coalesce(lida_em,${agora})`;
    if (!ids && p.niveis === true) { await loteAtomico(db, [sql`update notificacoes set ${some} where id in (select id from ${meus(eu)} where tipo='nivel' and celebrada_em is not null)`]); return { ok: true }; }
    await loteAtomico(db, grupos.flatMap(qual => [sql`update notificacoes set ${some} where +usuario_id=${eu} and ${ids ? qual : sql`id in (select id from ${meus(eu)} where ${qual})`} and celebrada_em is not null`,
        sql`update notificacoes_sociais set ${some} where usuario_id=${eu} and ${qual}`, sql`update avisos set ${some} where usuario_id=${eu} and ${qual}`]));
    return { ok: true };
}
/** UPDATE RETURNING é a reivindicação: duas abas nunca recebem o mesmo evento. */
export async function verNotificacoes(db: Db, usuario: Usuario, dados: Record<string, unknown>): Promise<{ eventos: Notificacao[] }> {
    if (dados.ler !== undefined && typeof dados.ler !== 'boolean') throw new ErroApi('Leitura inválida.');
    if (dados.celebrar !== undefined && typeof dados.celebrar !== 'boolean') throw new ErroApi('Celebração inválida.');
    if (dados.ler !== true && dados.celebrar !== true) throw new ErroApi('Escolha uma ação para as notificações.');
    const ids = dados.ids;
    if (ids !== undefined && (!Array.isArray(ids) || ids.length > 200 || ids.some(id => typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)))) {
        throw new ErroApi('Notificações inválidas.');
    }
    if (Array.isArray(ids) && ids.length === 0) return { eventos: [] };
    // Cada statement fica abaixo das 100 variáveis do D1, inclusive marcar 200 itens.
    const grupos=ids===undefined?[undefined]:Array.from({length:Math.ceil(ids.length/80)},(_,i)=>ids.slice(i*80,i*80+80) as string[]);
    const filtros=grupos.map(grupo=>grupo===undefined?sql`1=1`:sql`id in (${sql.join(grupo.map(id=>sql`${id}`),sql`,`)})`);
    const agora = Date.now();
    const resultados = await loteAtomico(db, filtros.flatMap(filtro=>[sql`update notificacoes set
        lida_em=case when ${dados.ler === true ? 1 : 0}=1 then coalesce(lida_em,${agora}) else lida_em end,
        celebrada_em=case when ${dados.celebrar === true ? 1 : 0}=1 then ${agora} else celebrada_em end
        where +usuario_id=${usuario.id} and ${ids === undefined ? sql`id in (select id from ${meus(usuario.id)})` : filtro}
        and (${dados.celebrar === true ? 1 : 0}=0 or celebrada_em is null) returning ${colunas}`,
        ...(dados.ler === true && dados.celebrar !== true ? [lerNotificacoesSociais(usuario.id, filtro), lerAvisos(usuario.id, filtro)] : [])]));
    return { eventos: resultados.flatMap(eventos) };
}
