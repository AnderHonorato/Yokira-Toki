import { sql } from 'drizzle-orm';
import { categoriasDoTitulo, LIMITES_CATEGORIA as L, PONTOS_CATEGORIA as P, type Marco } from '../categorias';
import { obterAcervo } from './catalogo-administrativo';
import { preparar, tituloValido, type Escrita } from './comunidade-base';
import { loteAtomico, type Db, type Usuario } from './permissoes';
import { ErroApi } from './validacao';

/** [título, categoria, fração]: inclui títulos ocultos para ninguém perder ponto quando um anime sai do ar. */
export async function mapaCategorias(db: Db) {
 const { catalogo } = await obterAcervo(db, true);
 return JSON.stringify(catalogo.flatMap(t => { const c = categoriasDoTitulo(t.generos); return c.map(id => [t.id, id, 1 / c.length]); }));
}
/** Refaz os pontos a partir do que a pessoa realmente fez; nunca recebe pontuação do navegador nem deixa cair. */
export function somarPontosCategorias(id: string, mapa: string) {
 return sql`with mapa as (select json_extract(value,'$[0]') t,json_extract(value,'$[1]') c,json_extract(value,'$[2]') f from json_each(${mapa})),
  tempo as (select e.titulo_id t,e.id e,e.duracao*60.0 d,min(x.segundos,e.duracao*60.0*${L.reassistir + 1}) s from tempo_episodio x join episodios e on e.id=x.episodio_id where x.usuario_id=${id}),
  assistidos(t,p) as (
   select t,s/60.0*${P.minuto}+(case when s>=d*.7 then ${P.episodio} else 0 end)+${P.reassistir}*min(${L.reassistir},max(0,cast(s/(d*.9) as integer)-1)) from tempo
   union all select t,${P.externo}*n from (select e.titulo_id t,min(${L.externosPorDia},count(*)) n from episodio_vistos v join episodios e on e.id=v.episodio_id
    where v.usuario_id=${id} and not exists(select 1 from tempo where tempo.e=e.id and tempo.s>=tempo.d*.7) group by e.titulo_id,v.criado_em/86400000)),
  -- Dois blocos: o D1 aceita no máximo cinco partes por UNION.
  gestos(t,p) as (select titulo_id,${P.favorito} from favoritos where usuario_id=${id}
   union all select titulo_id,${P.nota} from lista where usuario_id=${id} and nota is not null
   union all select e.titulo_id,${P.comentario}*count(distinct c.episodio_id) from comentarios_episodio c join episodios e on e.id=c.episodio_id where c.autor_id=${id} group by e.titulo_id
   union all select titulo_id,${P.compartilhar}*min(${L.compartilhar},count(*)) from compartilhamentos where usuario_id=${id} group by titulo_id),
  acoes(t,p) as (select t,p from assistidos union all select t,p from gestos)
  insert into pontos_categoria(usuario_id,categoria,pontos)
   select ${id},m.c,cast(sum(a.p*m.f)+.001 as integer) from acoes a join mapa m on m.t=a.t where exists(select 1 from usuarios where id=${id}) group by m.c
   on conflict(usuario_id,categoria) do update set pontos=max(pontos,excluded.pontos)`;
}
/** Um ponto de compartilhamento por anime e por dia. */
export const compartilharAnime: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const { id } = await tituloValido(db, p.tituloId);
 await loteAtomico(db, [sql`insert or ignore into compartilhamentos(usuario_id,titulo_id,dia) values(${usuario.id},${id},${new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10)})`]);
 return { ok: true };
};
/** Marcos ainda não mostrados; os de emblemas já ganhos perdem o sentido e ficam de fora. */
export async function listarMarcos(db: Db, usuario: Usuario): Promise<Marco[]> {
 const [r] = await loteAtomico(db, [sql`select chave,marco,atual from marcos_usuario m where usuario_id=${usuario.id} and visto_em is null
  and not exists(select 1 from conquistas_usuario c where c.usuario_id=m.usuario_id and c.badge_id=m.chave)
  and (m.chave not like 'nivel:%' or m.chave=(select 'nivel:'||(cast(max(0,xp)/100 as integer)+1) from usuarios where id=${usuario.id}))
  order by m.criado_em,m.chave limit 12`]);
 return (r.results || []) as Marco[];
}
export const verMarcos: Escrita = async (db, usuario, p) => {
 const { chaves } = p;
 if (!Array.isArray(chaves) || !chaves.length || chaves.length > 40 || chaves.some(c => typeof c !== 'string' || !/^[a-z0-9:-]{1,60}$/.test(c))) throw new ErroApi('Marcos inválidos.');
 await loteAtomico(db, [sql`update marcos_usuario set visto_em=${Date.now()} where usuario_id=${usuario.id} and visto_em is null and chave in (select value from json_each(${JSON.stringify(chaves)}))`]);
 return { ok: true };
};
