import { sql } from 'drizzle-orm';
import { situacoesColecao, type SituacaoColecao } from '../colecao';
import { LIMITE_ITENS, type ItemImportado } from '../importar-lista';
import { obterAcervo } from './catalogo-administrativo';
import { preparar, type Escrita } from './comunidade-base';
import { loteAtomico } from './permissoes';
import { ErroApi, identificador, inteiro } from './validacao';

/** Recebe só o que já foi reconhecido no acervo. Sem `substituir`, o que a pessoa já tinha fica como está. */
export const importarLista: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario, 10);
 if (!Array.isArray(p.itens) || !p.itens.length || p.itens.length > LIMITE_ITENS) throw new ErroApi(`Envie de 1 a ${LIMITE_ITENS} animes por vez.`);
 const acervo = new Map((await obterAcervo(db)).catalogo.filter(t => !t.oculto).map(t => [t.id, t])), itens = new Map<string, ItemImportado>();
 for (const bruto of p.itens as Record<string, unknown>[]) {
  const id = identificador(bruto?.tituloId), titulo = acervo.get(id), situacao = bruto.situacao as SituacaoColecao;
  if (!titulo) continue;
  if (!situacoesColecao.includes(situacao)) throw new ErroApi('Situação de acompanhamento inválida.');
  const vistos = inteiro(bruto.episodiosVistos, 'Episódios vistos', 0, 100000), total = titulo.episodios || 100000;
  itens.set(id, { tituloId: id, situacao, episodiosVistos: situacao === 'concluido' && titulo.episodios > 0 ? titulo.episodios : Math.min(vistos, total), nota: bruto.nota === null ? null : inteiro(bruto.nota, 'Nota', 1, 10) });
 }
 if (!itens.size) throw new ErroApi('Nenhum desses animes está no acervo.', 404);
 const agora = Date.now(), json = JSON.stringify([...itens.values()]);
 const [r] = await loteAtomico(db, [sql`insert into lista(usuario_id,titulo_id,criado_em,situacao,episodios_vistos,nota,atualizado_em)
  select ${usuario.id},json_extract(value,'$.tituloId'),${agora},json_extract(value,'$.situacao'),json_extract(value,'$.episodiosVistos'),json_extract(value,'$.nota'),${agora} from json_each(${json}) where 1=1
  on conflict(usuario_id,titulo_id) do ${p.substituir === true ? sql`update set situacao=excluded.situacao,episodios_vistos=excluded.episodios_vistos,nota=coalesce(excluded.nota,lista.nota),atualizado_em=excluded.atualizado_em` : sql`nothing`} returning titulo_id`,
  // Nota trazida de fora já conta como dada: avaliar de novo não vale para as missões.
  sql`insert or ignore into primeira_vez(usuario_id,tipo,alvo_id,criado_em) select ${usuario.id},'nota',json_extract(value,'$.tituloId'),0 from json_each(${json}) where json_extract(value,'$.nota') is not null`]);
 const salvos = r.results?.length || 0;
 return { ok: true, salvos, mantidos: itens.size - salvos };
};
