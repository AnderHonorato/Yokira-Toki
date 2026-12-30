import { EPISODIOS_POR_DIA, XP_EPISODIO } from '../jornada';
import { registrarNivelAlcancado } from './notificacoes';
import { sql } from 'drizzle-orm';
import { exigirAtivo, loteAtomico, type Db, type Usuario, podeVideos, talvezVideos } from './permissoes';
import { episodioSalaPublico } from './salas-base';
import { ErroApi, identificador, inteiro } from './validacao';
import { exigirVoz } from './chat-regras';
import { comReacoes, reacoesSql } from './reacoes';
import { apagar, autorSql, comAutor, preparar, textoPublico, visivelPara, type Dados, type Escrita, type Leitura } from './comunidade-base';

const publico = (id: string) => sql`exists(select 1 from (select titulo_id,id episodio_id from episodios where id=${id}) s where ${episodioSalaPublico()})`;
export const JANELA_CALOR = 30;
/** Curva do episódio (0 a 1), número de pessoas que viram e marcas de abertura e créditos. */
export const lerExtras: Leitura = async (db, usuario, busca) => {
 const id = identificador(busca.get('episodioId'));
 const [faixas, marcas, vistos, meus, legendas] = await loteAtomico(db, [
  sql`select faixa,segundos from calor_episodio where episodio_id=${id} and ${publico(id)}`,
  sql`select abertura_inicio aberturaInicio,abertura_fim aberturaFim,creditos from marcas_episodio where episodio_id=${id}`,
  sql`select count(*) total from episodio_vistos where episodio_id=${id}`,
  sql`select v.episodio_id id from episodio_vistos v join episodios e on e.id=v.episodio_id
   where v.usuario_id=${usuario?.id || ''} and e.titulo_id=(select titulo_id from episodios where id=${id})`,
  sql`select id,nome from legendas_episodio where episodio_id=${id} and ${publico(id)} order by criado_em`,
 ]);
 const calor = Array<number>(100).fill(0), linhas = (faixas.results || []) as { faixa: number; segundos: number }[];
 const pico = Math.max(1, ...linhas.map(l => l.segundos));
 for (const l of linhas) calor[l.faixa] = Math.round(l.segundos / pico * 1000) / 1000;
 return { calor, legendas: legendas.results || [], assistido: linhas.reduce((s, l) => s + l.segundos, 0), marcas: marcas.results?.[0] || null,
  vistos: Number((vistos.results?.[0] as { total?: number })?.total || 0), meus: ((meus.results || []) as { id: string }[]).map(m => m.id) };
};
/** O envio cabe no tempo real: 4 por minuto, no máximo o que dá para assistir em 2x nesse intervalo. */
export const somarCalor: Escrita = async (db, usuario, p) => {
 exigirAtivo(usuario);
 const id = identificador(p.episodioId);
 if (!Array.isArray(p.faixas) || !p.faixas.length || p.faixas.length > 100) throw new ErroApi('Trechos inválidos.');
 const soma = new Map<number, number>(); let total = 0;
 for (const par of p.faixas as unknown[]) {
  if (!Array.isArray(par) || par.length !== 2) throw new ErroApi('Trechos inválidos.');
  const faixa = inteiro(par[0], 'Trecho', 0, 99), segundos = inteiro(par[1], 'Tempo', 1, JANELA_CALOR * 2 + 5);
  soma.set(faixa, (soma.get(faixa) || 0) + segundos); total += segundos;
 }
 if (total > JANELA_CALOR * 2 + 5) throw new ErroApi('Tempo assistido inválido.');
 const janela = `calor:${Math.floor(Date.now() / 60000)}`;
 const [limite] = await loteAtomico(db, [
  sql`insert into limites(usuario_id,janela,quantidade) values(${usuario.id},${janela},1)
   on conflict(usuario_id,janela) do update set quantidade=quantidade+1 where quantidade<4 returning quantidade`,
  sql`insert into calor_episodio(episodio_id,faixa,segundos) select ${id},json_extract(value,'$[0]'),json_extract(value,'$[1]')
   from json_each(${JSON.stringify([...soma])}) where changes()>0 and ${publico(id)}
   on conflict(episodio_id,faixa) do update set segundos=segundos+excluded.segundos`,
  // Pontos de categoria: só os dois primeiros envios do minuto contam, então acelerar o vídeo não rende mais.
  sql`insert into tempo_episodio(usuario_id,episodio_id,segundos) select ${usuario.id},${id},${Math.min(total, JANELA_CALOR)} where ${publico(id)}
   and (select quantidade from limites where usuario_id=${usuario.id} and janela=${janela})<=2
   on conflict(usuario_id,episodio_id) do update set segundos=min(segundos+excluded.segundos,1000000)`,
 ]);
 return { ok: !!limite.results?.length };
};
/** Meia-noite de Brasília. */
const inicioDoDia = (agora: number) => Math.floor((agora - 10_800_000) / 86_400_000) * 86_400_000 + 10_800_000;
export const marcarVisto: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const id = identificador(p.episodioId);
 // "Vi até aqui": o que a pessoa marca à mão organiza a lista, mas não vale XP, missão nem emblema.
 if (p.ate === true) {
  const [r] = await loteAtomico(db, [sql`insert or ignore into episodio_vistos(usuario_id,episodio_id,criado_em) select ${usuario.id},e.id,${Date.now()} from episodios e
   left join temporadas t on t.id=e.temporada_id join episodios a on a.id=${id} left join temporadas ta on ta.id=a.temporada_id
   where e.titulo_id=a.titulo_id and e.publicado=1 and e.arquivado=0 and ${publico(id)}
   and (coalesce(t.ordem,0)<coalesce(ta.ordem,0) or (e.temporada_id is a.temporada_id and e.numero<=a.numero)) returning episodio_id`]);
  return { ok: true, marcados: r.results?.length || 0 };
 }
 if (typeof p.visto !== 'boolean') throw new ErroApi('Informe se o episódio foi visto.');
 await loteAtomico(db, [p.visto ? sql`insert or ignore into episodio_vistos(usuario_id,episodio_id,criado_em) select ${usuario.id},${id},${Date.now()} where ${publico(id)}`
  : sql`delete from episodio_vistos where usuario_id=${usuario.id} and episodio_id=${id}`,
  ...(p.visto && p.manual !== true ? [sql`insert or ignore into primeira_vez(usuario_id,tipo,alvo_id,criado_em) select usuario_id,'visto',episodio_id,criado_em from episodio_vistos where usuario_id=${usuario.id} and episodio_id=${id}`,
   sql`update usuarios set xp=xp+${XP_EPISODIO} where id=${usuario.id} and changes()>0 and (select count(*) from primeira_vez where usuario_id=${usuario.id} and tipo='visto' and criado_em>=${inicioDoDia(Date.now())})<=${EPISODIOS_POR_DIA}`,
   registrarNivelAlcancado(usuario.id, XP_EPISODIO, '/?p=perfil')] : [])]);
 return { ok: true };
};
export const salvarMarcas: Escrita = async (db, usuario, p) => {
 exigirAtivo(usuario);
 if (!talvezVideos(usuario)) throw new ErroApi('Sua conta não pode marcar a abertura.', 403);
 const id = identificador(p.episodioId), ler = (v: unknown) => v === null ? null : inteiro(v, 'Tempo', 0, 86400);
 const inicio = ler(p.aberturaInicio), fim = ler(p.aberturaFim), creditos = ler(p.creditos);
 if ((inicio === null) !== (fim === null) || (inicio !== null && fim! <= inicio)) throw new ErroApi('O fim da abertura precisa vir depois do início.');
 const [r] = await loteAtomico(db, [sql`insert into marcas_episodio(episodio_id,abertura_inicio,abertura_fim,creditos)
  select id,${inicio},${fim},${creditos} from episodios where ${podeVideos(usuario.id)} and ${p.temporada === true ? sql`arquivado=0 and titulo_id=(select titulo_id from episodios where id=${id}) and temporada_id is (select temporada_id from episodios where id=${id})` : sql`id=${id}`}
  on conflict(episodio_id) do update set abertura_inicio=excluded.abertura_inicio,abertura_fim=excluded.abertura_fim,creditos=excluded.creditos returning episodio_id`]);
 return { ok: true, episodios: r.results?.length || 0 };
};
export const salvarFiller: Escrita = async (db, usuario, p) => {
 exigirAtivo(usuario);
 if (!talvezVideos(usuario)) throw new ErroApi('Sua conta não pode marcar fillers.', 403);
 const id = identificador(p.episodioId), filler = p.filler === true;
 const [r] = await loteAtomico(db, [sql`insert into marcas_episodio(episodio_id,filler) select id,${filler ? 1 : 0} from episodios where id=${id} and ${podeVideos(usuario.id)} on conflict(episodio_id) do update set filler=excluded.filler returning episodio_id`]);
 if (!r.results?.length) throw new ErroApi('Episódio não encontrado ou permissão encerrada.', 404);
 return { ok: true, filler };
};
type Comentario = { respostaId: string | null; reacoes: string; id: string; corpo: string; spoiler: number; segundo: number | null; criadoEm: number; autor: string };
/** O texto com spoiler nem sai do servidor antes de a pessoa ver o episódio ou pedir para revelar. */
export const lerComentarios: Leitura = async (db, usuario, busca) => {
 const id = identificador(busca.get('episodioId')), eu = usuario?.id || '', revelar = busca.get('revelar') || '', antes = Number(busca.get('antes')) || 0;
 // Revelar um só não depende da página em que ele está.
 const raizes = revelar ? sql`select ${revelar}` : sql`select c.id from comentarios_episodio c join usuarios u on u.id=c.autor_id where c.episodio_id=${id} and c.resposta_id is null and ${visivelPara(eu)} ${antes ? sql`and c.criado_em<${antes}` : sql``} order by c.criado_em desc limit ${PAGINA_COMENTARIOS}`;
 const [lista, total, seguinte, visto] = await loteAtomico(db, [
  sql`select c.id,c.corpo,c.spoiler,c.segundo,c.resposta_id respostaId,${reacoesSql('episodio', sql`c.id`, eu)},c.criado_em criadoEm,${autorSql} from comentarios_episodio c join usuarios u on u.id=c.autor_id
   where c.episodio_id=${id} and ${publico(id)} and ${visivelPara(eu)} and (c.id in (${raizes}) or c.resposta_id in (${raizes})) order by c.criado_em desc limit 300`,
  sql`select count(*) n from comentarios_episodio c join usuarios u on u.id=c.autor_id where c.episodio_id=${id} and ${visivelPara(eu)}`,
  sql`select 1 n from comentarios_episodio c join usuarios u on u.id=c.autor_id where c.episodio_id=${id} and c.resposta_id is null and ${visivelPara(eu)} ${antes ? sql`and c.criado_em<${antes}` : sql``} limit 1 offset ${PAGINA_COMENTARIOS}`,
  sql`select 1 from episodio_vistos where usuario_id=${eu} and episodio_id=${id}`,
 ]);
 const viu = !!visto.results?.length;
 return { viu, total: Number((total.results?.[0] as { n: number })?.n || 0), mais: !!seguinte.results?.length, comentarios: ((lista.results || []) as Comentario[]).map(comAutor).map(c => {
  const oculto = !!c.spoiler && !viu && c.autor.id !== eu && c.id !== revelar;
  return { ...comReacoes(c), spoiler: !!c.spoiler, oculto, corpo: oculto ? '' : c.corpo };
 }) };
};
const PAGINA_COMENTARIOS = 20;
export async function comentar(db: Db, usuario: Usuario, p: Dados) {
 await preparar(db, usuario, 20);
 const id = identificador(p.episodioId), corpo = textoPublico(p.corpo, 'Comentário', 600);
 if (typeof p.spoiler !== 'boolean') throw new ErroApi('Informe se há spoiler.');
 const segundo = p.segundo === null || p.segundo === undefined ? null : inteiro(p.segundo, 'Momento', 0, 86400);
 await exigirVoz(db, usuario, corpo);
 const novo = crypto.randomUUID(), alvo = p.respostaId ? identificador(p.respostaId) : null;
 // Responder uma resposta entra na mesma conversa: só há um nível.
 const [pai] = alvo ? await db.all<{ raiz: string; autor: string }>(sql`select coalesce(c.resposta_id,c.id) raiz,c.autor_id autor from comentarios_episodio c join usuarios u on u.id=c.autor_id where c.id=${alvo} and c.episodio_id=${id} and ${visivelPara(usuario.id)}`) : [];
 if (alvo && !pai) throw new ErroApi('Esse comentário já não existe.', 404);
 const [r] = await loteAtomico(db, [sql`insert into comentarios_episodio(id,episodio_id,autor_id,corpo,spoiler,segundo,resposta_id,criado_em)
  select ${novo},${id},${usuario.id},${corpo},${p.spoiler ? 1 : 0},${segundo},${pai?.raiz || null},${Date.now()} where ${publico(id)} returning id`,
  ...(pai && pai.autor !== usuario.id ? [sql`insert or ignore into avisos(id,usuario_id,evento,titulo,descricao,destino,autor_id,criado_em) select lower(hex(randomblob(16))),${pai.autor},${`comentario:${novo}`},'Responderam seu comentário','respondeu seu comentário no episódio.','/?p=player&id='||titulo_id||'&episodio='||id,${usuario.id},${Date.now()} from episodios where id=${id} and changes()>0`] : [])]);
 if (!r.results?.length) throw new ErroApi('Episódio indisponível.', 404);
 return { ok: true };
}
export const apagarComentario: Escrita = (db, usuario, p) => apagar(db, usuario, 'comentarios_episodio', p.id);
