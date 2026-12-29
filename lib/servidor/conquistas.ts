import { planoSql } from './apoiadores';
import { comoGanhar, FRASES, fraseLiberada, fraseVisivel } from '../frases';
import { sql } from 'drizzle-orm';
import { conquistas, melhoresEmblemas, VAGAS_DESTAQUE, type ConquistaProgresso, type HallConquistas, type ModoVitrine } from '../conquistas';
import { exigirAtivo, loteAtomico, type Db, type Usuario } from './permissoes';
import { ErroApi } from './validacao';
import { fatosConquistas } from './conquistas-fatos';
import { obterAcervo } from './catalogo-administrativo';
import { mapaCategorias, somarPontosCategorias } from './categorias';

/** JSON concentra definições: D1 aceita no máximo 100 variáveis por consulta. */
function regrasConquistas(id: string) {
 const definicoes=JSON.stringify(conquistas.map(({badgeId,titulo,descricao,meta,feito,familia,estagio,secreta})=>({badgeId,titulo,descricao,meta,feito,
  anterior:conquistas.find(c=>c.familia===familia&&c.estagio===estagio-1)?.meta||0,avisa:!secreta&&meta>=8?1:0})));
 // Os nomes vêm das definições do código; entram no SQL sem consumir variáveis.
 const colunas=[...new Set(conquistas.filter(c=>!c.categoria).map(c=>c.feito))].map(f=>sql.raw(`when '${f}' then ${f}`));
 return sql`select json_extract(regra.value,'$.badgeId') badgeId,json_extract(regra.value,'$.titulo') titulo,
  json_extract(regra.value,'$.descricao') descricao,json_extract(regra.value,'$.meta') meta,
  json_extract(regra.value,'$.anterior') anterior,json_extract(regra.value,'$.avisa') avisa,
  case json_extract(regra.value,'$.feito') ${sql.join(colunas,sql` `)}
   else coalesce((select pontos from pontos_categoria where usuario_id=${id} and 'cat:'||categoria=json_extract(regra.value,'$.feito')),0) end progresso from fatos cross join json_each(${definicoes}) regra`;
}
/** Registra o dia (horário de Brasília) em que a pessoa usou o site. */
function registrarPresenca(id: string, agora: number) {
 const local = new Date(agora - 3 * 3600000);
 return sql`insert into presencas(usuario_id,dia,madrugada) select ${id},${local.toISOString().slice(0,10)},${local.getUTCHours() < 5 ? 1 : 0}
  where exists(select 1 from usuarios where id=${id})
  on conflict(usuario_id,dia) do update set madrugada=max(madrugada,excluded.madrugada)`;
}
function destinoConquista(id: string) {
 return sql`case badge_id
 when 'primeira-publicacao' then coalesce((select '/?p='||(case when tipo='lista' then 'listas' else 'forum' end)||'&post='||id
  from publicacoes where autor_id=${id} and oculto=0 order by criado_em,id limit 1),'/?p=perfil')
 when 'primeiro-jogo' then '/?p=jogos&modo='||(select modo from jogos where usuario_id=${id} order by criado_em,id limit 1)
 when 'primeira-colecao' then '/?p=listas&editar='||(select titulo_id from lista where usuario_id=${id} order by criado_em,titulo_id limit 1)
 when 'primeiro-vinculo' then '/?p=amizades'
 when 'anfitriao' then coalesce((select '/?p=sala&salaId='||id from salas where dono_id=${id} order by criado_em,id limit 1),'/?p=salas')
 when 'companhia' then coalesce((select '/?p=sala&salaId='||s.id from sala_membros m join salas s on s.id=m.sala_id
  where m.usuario_id=${id} and s.dono_id<>${id} and m.expulso=0 order by m.entrou_em,s.id limit 1),'/?p=salas')
 else '/?p=perfil' end`;
}
/** Chamado dentro do mesmo lote das notificações; UNIQUE(user,badge) impede desbloqueios duplicados. */
export function sincronizarConquistas(id: string, mapa: string) {
 const agora = Date.now();
 return [
  registrarPresenca(id, agora),
  somarPontosCategorias(id, mapa),
  sql`with fatos as (${fatosConquistas(id)}), regras as (${regrasConquistas(id)})
   insert or ignore into conquistas_usuario(usuario_id,badge_id,obtida_em)
   select ${id},badgeId,${agora} from regras where progresso>=meta`,
  sql`with fatos as (${fatosConquistas(id)}), regras as (${regrasConquistas(id)})
   insert or ignore into notificacoes(id,usuario_id,evento,tipo,titulo,descricao,destino,criado_em,badge_id)
   select lower(hex(randomblob(16))),${id},c.badge_id,'conquista',r.titulo,r.descricao,
    ${destinoConquista(id)},c.obtida_em,c.badge_id
   from conquistas_usuario c join regras r on r.badgeId=c.badge_id where c.usuario_id=${id}`,
  // Na primeira vez os marcos entram como vistos: ninguém recebe dezenas de avisos do que já tinha feito.
  sql`with fatos as (${fatosConquistas(id)}), regras as (${regrasConquistas(id)}), partes as (
    select badgeId chave,progresso atual,(progresso-anterior)*100/(meta-anterior) pct from regras where avisa=1 and progresso>anterior and progresso<meta
    union all select 'nivel:'||(cast(xp/100 as integer)+1),xp%100,xp%100 from fatos where xp>0)
   insert into marcos_usuario(usuario_id,chave,marco,atual,criado_em,visto_em)
   select ${id},chave,min(75,pct/25*25),atual,${agora},case when exists(select 1 from marcos_usuario where usuario_id=${id} and chave='_inicio') then null else ${agora} end
   from partes where pct>=25 and exists(select 1 from usuarios where id=${id})
   on conflict(usuario_id,chave) do update set marco=excluded.marco,atual=excluded.atual,criado_em=excluded.criado_em,visto_em=excluded.visto_em where excluded.marco>marcos_usuario.marco`,
  sql`insert or ignore into marcos_usuario(usuario_id,chave,marco,criado_em,visto_em) select id,'_inicio',0,${agora},${agora} from usuarios where id=${id}`,
 ];
}
type Obtida = { badgeId: string; obtidaEm: number };
type Vitrine = { modo: ModoVitrine; frase: string };
function escolhidos(modo: ModoVitrine, obtidas: Obtida[], manuais: string[]) {
 return modo === 'manual' ? manuais : melhoresEmblemas(obtidas, modo);
}
const ATIVIDADES = ['colecao','concluidos','avaliados','publicacoes','respostas','votos','jogos','amizades','chat'];
/** Frase de perfil: liberada para quem volta sempre e usa quase tudo. */
async function frasesDaRotina(db: Db, id: string, fatos: Record<string, number>): Promise<string[]> {
 if ((fatos.dias || 0) < 7 || ATIVIDADES.filter(a => (fatos[a] || 0) > 0).length < 5) return [];
 const { catalogo } = await obterAcervo(db, true);
 const [favoritos] = await loteAtomico(db, [sql`select titulo_id tituloId from lista where usuario_id=${id}
  and situacao in ('assistindo','concluido') order by coalesce(nota,0) desc,episodios_vistos desc limit 6`]);
 const nomes = ((favoritos.results || []) as { tituloId: string }[])
  .flatMap(f => catalogo.find(t => t.id === f.tituloId)?.nome ?? []);
 return [...nomes.map(nome => `Eu amo assistir ${nome}!`), 'Sempre cabe mais um episódio.', 'Vivo de maratona!', 'Bora conversar sobre anime!'];
}
/** As da rotina saem do que a pessoa assiste; as de efeito, do catálogo. */
async function listarFrases(db: Db, id: string, fatos: Record<string, number>, obtidas: Set<string>, salva: string) {
 const [l] = await db.all<{ nivel: number; plano: string | null }>(sql`select cast(max(0,xp)/100 as integer)+1 nivel,${planoSql(id)} plano from usuarios where id=${id}`);
 const estado = { nivel: Number(l?.nivel || 1), yokira: l?.plano === 'yokira', obtidas };
 return { frase: fraseVisivel(salva, estado.yokira), frases: [...FRASES.filter(f => fraseLiberada(f, estado)).map(f => f.texto), ...await frasesDaRotina(db, id, fatos)],
  trancadas: FRASES.filter(f => !fraseLiberada(f, estado)).map(f => ({ texto: f.texto, efeito: f.efeito, como: comoGanhar(f) })) };
}
export async function listarConquistas(db: Db, usuario: Usuario): Promise<HallConquistas> {
 const antes = sincronizarConquistas(usuario.id, await mapaCategorias(db));
 const resultados = (await loteAtomico(db, [
  ...antes, fatosConquistas(usuario.id),
  sql`select badge_id badgeId,obtida_em obtidaEm from conquistas_usuario where usuario_id=${usuario.id}`,
  sql`select badge_id badgeId from conquistas_destaques where usuario_id=${usuario.id} order by posicao`,
  sql`select modo,frase from vitrine_perfil where usuario_id=${usuario.id}`,
  sql`select 'cat:'||categoria feito,pontos from pontos_categoria where usuario_id=${usuario.id}`,
 ])).slice(antes.length);
 const fatos = { ...(resultados[0].results?.[0] as Record<string, number>), ...Object.fromEntries(((resultados[4].results || []) as { feito: string; pontos: number }[]).map(p => [p.feito, p.pontos])) } as Record<string, number>;
 const lista = (resultados[1].results || []) as Obtida[];
 const obtidas = new Map(lista.map(c => [c.badgeId, c.obtidaEm]));
 const vitrine = (resultados[3].results?.[0] || { modo: 'manual', frase: '' }) as Vitrine;
 return {
  conquistas: conquistas.map(({ feito, ...item }) => {
   const obtidaEm = obtidas.get(item.badgeId) ?? null, oculta = item.secreta && obtidaEm === null;
   return { ...item, ...(oculta ? { titulo: 'Segredo', descricao: 'Emblema secreto.' } : {}),
    progresso: oculta ? 0 : Math.min(item.meta, fatos[feito] || 0), obtidaEm };
  }),
  destaques: escolhidos(vitrine.modo, lista, ((resultados[2].results || []) as { badgeId: string }[]).map(c => c.badgeId)),
  modo: vitrine.modo, ...await listarFrases(db, usuario.id, fatos, new Set(obtidas.keys()), vitrine.frase),
 };
}
export async function equiparConquistas(db: Db, usuario: Usuario, dados: Record<string, unknown>): Promise<HallConquistas> {
 exigirAtivo(usuario);
 const ids = dados.destaques;
 if (!Array.isArray(ids) || ids.length > VAGAS_DESTAQUE || ids.some(id => typeof id !== 'string') || new Set(ids).size !== ids.length)
  throw new ErroApi('Escolha até cinco conquistas diferentes.');
 const painel = await listarConquistas(db, usuario);
 const modo = (dados.modo ?? painel.modo) as ModoVitrine, frase = dados.frase ?? painel.frase;
 if (!['manual', 'raridade', 'estagio'].includes(modo)) throw new ErroApi('Ordem inválida.');
 if (typeof frase !== 'string' || (frase && frase !== painel.frase && !painel.frases.includes(frase)))
  throw new ErroApi('Essa frase ainda não foi liberada.');
 if (ids.some(id => !painel.conquistas.some(c => c.badgeId === id && c.obtidaEm !== null)))
  throw new ErroApi('Somente conquistas obtidas podem ocupar o hall.');
 const ativo = sql`exists(select 1 from usuarios where id=${usuario.id} and suspenso=0)`;
 const [autorizacao] = await loteAtomico(db, [
  sql`select id from usuarios where id=${usuario.id} and suspenso=0`,
  sql`insert into vitrine_perfil(usuario_id,modo,frase) select ${usuario.id},${modo},${frase} where ${ativo}
   on conflict(usuario_id) do update set modo=excluded.modo,frase=excluded.frase`,
  ...(modo === 'manual' ? [
   sql`delete from conquistas_destaques where usuario_id=${usuario.id} and ${ativo}`,
   ...ids.map((id, posicao) => sql`insert into conquistas_destaques(usuario_id,badge_id,posicao)
    select usuario_id,badge_id,${posicao} from conquistas_usuario
    where usuario_id=${usuario.id} and badge_id=${id} and ${ativo}`),
  ] : []),
 ]);
 if (!autorizacao.results?.length) throw new ErroApi('Sua conta não pode editar o hall.', 403);
 return listarConquistas(db, usuario);
}
/** Perfil público recebe exclusivamente emblemas escolhidos e obtidos, nunca contagens ou histórico. */
export async function listarDestaquesConquistas(db: Db, usuarioId: string): Promise<ConquistaProgresso[]> {
 const [obtidas, manuais, vitrine] = await loteAtomico(db, [
  sql`select badge_id badgeId,obtida_em obtidaEm from conquistas_usuario where usuario_id=${usuarioId}`,
  sql`select badge_id badgeId from conquistas_destaques where usuario_id=${usuarioId} order by posicao`,
  sql`select modo,frase from vitrine_perfil where usuario_id=${usuarioId}`,
 ]);
 const lista = (obtidas.results || []) as Obtida[];
 const modo = ((vitrine.results?.[0] as Vitrine | undefined)?.modo) || 'manual';
 return escolhidos(modo, lista, ((manuais.results || []) as { badgeId: string }[]).map(c => c.badgeId)).flatMap(badgeId => {
  const definicao = conquistas.find(c => c.badgeId === badgeId), obtida = lista.find(c => c.badgeId === badgeId);
  if (!definicao || !obtida) return [];
  const { feito: _feito, ...def } = definicao;
  void _feito;
  return [{ ...def, progresso: def.meta, obtidaEm: obtida.obtidaEm }];
 });
}
export async function obterFrasePerfil(db: Db, usuarioId: string): Promise<string> {
 const [resultado] = await loteAtomico(db, [sql`select frase from vitrine_perfil where usuario_id=${usuarioId}`]);
 return ((resultado.results?.[0] as { frase?: string } | undefined)?.frase) || '';
}
