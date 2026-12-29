import { sql } from 'drizzle-orm';
import { CORES_TIER, LIMITES_TIER, type FaixaTier, type TierList } from '../tier';
import { obterAcervo } from './catalogo-administrativo';
import { preparar, textoPublico, visivelPara, type Escrita, type Leitura } from './comunidade-base';
import { acessoPerfil } from './perfis-ricos';
import { loteAtomico } from './permissoes';
import { ErroApi, identificador, texto } from './validacao';

type Linha = { id: string; nome: string; faixas: string; publica: number; destaque: number; atualizadoEm: number };
const ler = (l: Linha): TierList => ({ ...l, faixas: JSON.parse(l.faixas) as FaixaTier[], publica: !!l.publica, destaque: !!l.destaque });
const colunas = sql`t.id,t.nome,t.faixas,t.publica,t.destaque,t.atualizado_em atualizadoEm`;
/** Listas de uma pessoa: as privadas só aparecem para ela. */
export const lerTierLists: Leitura = async (db, visitante, busca) => {
 const eu = visitante?.id || '', handle = busca.get('handle') ? texto(busca.get('handle'), 'Perfil', 1, 40).replace(/^@/, '') : '';
 if (!handle && !eu) throw new ErroApi('Entre para montar sua tier list.', 401);
 const linhas = await db.all<Linha>(sql`select ${colunas} from tier_lists t join usuarios u on u.id=t.usuario_id left join perfis_sociais p on p.usuario_id=u.id
  where ${handle ? sql`p.handle=${handle} and (u.id=${eu} or (t.publica=1 and ${acessoPerfil(eu, sql`u.id`)}))` : sql`u.id=${eu}`} and ${visivelPara(eu)} order by t.destaque desc,t.atualizado_em desc limit ${LIMITES_TIER.listas}`);
 return { listas: linhas.map(ler) };
};
export const lerTierList: Leitura = async (db, visitante, busca) => {
 const eu = visitante?.id || '', id = identificador(busca.get('id'));
 const [linha] = await db.all<Linha & { dono: string; handle: string }>(sql`select ${colunas},u.nome dono,p.handle from tier_lists t join usuarios u on u.id=t.usuario_id join perfis_sociais p on p.usuario_id=u.id
  where t.id=${id} and (u.id=${eu} or (t.publica=1 and ${acessoPerfil(eu, sql`u.id`)})) and ${visivelPara(eu)}`);
 if (!linha) throw new ErroApi('Essa tier list não está disponível.', 404);
 return { lista: ler(linha), dono: linha.dono.includes('@') ? 'Membro Yokira' : linha.dono, handle: linha.handle };
};
export const mudarTierList: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 if (p.op === 'excluir') {
  const [r] = await loteAtomico(db, [sql`delete from tier_lists where id=${identificador(p.id)} and usuario_id=${usuario.id} returning id`]);
  if (!r.results.length) throw new ErroApi('Essa tier list já não existe.', 404);
  return { ok: true };
 }
 if (p.op !== 'salvar') throw new ErroApi('Ação desconhecida.');
 if (!Array.isArray(p.faixas) || p.faixas.length < 2 || p.faixas.length > LIMITES_TIER.faixas) throw new ErroApi(`Use de 2 a ${LIMITES_TIER.faixas} faixas.`);
 const validos = new Set((await obterAcervo(db)).catalogo.map(t => t.id)), usados = new Set<string>();
 const faixas = (p.faixas as Record<string, unknown>[]).map((f, i): FaixaTier => {
  if (!f || !Array.isArray(f.itens)) throw new ErroApi('Faixa inválida.');
  // Título que saiu do acervo ou se repetiu é só deixado de lado.
  return { nome: textoPublico(f.nome, 'Nome da faixa', 20), cor: CORES_TIER.find(c => c === f.cor) || CORES_TIER[i],
   itens: f.itens.filter((id): id is string => typeof id === 'string' && validos.has(id) && !usados.has(id) && !!usados.add(id)) };
 });
 if (!usados.size) throw new ErroApi('Coloque pelo menos um anime antes de salvar.');
 if (usados.size > LIMITES_TIER.itens) throw new ErroApi(`Cabem até ${LIMITES_TIER.itens} animes por lista.`);
 const nome = textoPublico(p.nome, 'Nome', 60), agora = Date.now(), publica = p.publica === false ? 0 : 1, destaque = p.destaque ? 1 : 0;
 const id = p.id ? identificador(p.id) : crypto.randomUUID();
 const [r] = await loteAtomico(db, [
  p.id ? sql`update tier_lists set nome=${nome},faixas=${JSON.stringify(faixas)},publica=${publica},destaque=${destaque},atualizado_em=${agora} where id=${id} and usuario_id=${usuario.id} returning id`
   : sql`insert into tier_lists(id,usuario_id,nome,faixas,publica,destaque,criado_em,atualizado_em) select ${id},${usuario.id},${nome},${JSON.stringify(faixas)},${publica},${destaque},${agora},${agora}
      where (select count(*) from tier_lists where usuario_id=${usuario.id})<${LIMITES_TIER.listas} returning id`,
  ...(p.id ? [] : [sql`insert into jogos(id,usuario_id,modo,dados,criado_em,atualizado_em) select ${id},${usuario.id},'tier',${JSON.stringify({ tiers: Object.fromEntries(faixas.map(f => [f.nome, f.itens])) })},${agora},${agora} where changes()>0
   and (select count(*) from jogos where usuario_id=${usuario.id} and modo='tier')<200`]),
  sql`update tier_lists set destaque=0 where ${destaque}=1 and usuario_id=${usuario.id} and id<>${id} and exists(select 1 from tier_lists where id=${id} and usuario_id=${usuario.id})`,
 ]);
 if (!r.results.length) throw new ErroApi(p.id ? 'Essa tier list já não existe.' : `Você já tem ${LIMITES_TIER.listas} tier lists. Exclua uma para criar outra.`, 409);
 return { ok: true, id };
};
