import { sql } from 'drizzle-orm';
import { entrar, preparar, type Escrita, type Leitura } from './comunidade-base';
import { obterAcervo } from './catalogo-administrativo';
import { loteAtomico } from './permissoes';
import { identificador } from './validacao';

type Linha = { id: string; tituloId: string; temporadaId: string | null; numero: number; titulo: string; duracao: number; poster: string; segundos: number; visto: number };
export type ItemContinuar = { tituloId: string; episodioId: string; numero: number; episodio: string; poster: string; nome: string; segundos: number; parte: number; novo: boolean };
const noAr = (a: string) => sql.raw(`${a}.publicado=1 and ${a}.arquivado=0 and (${a}.estreia_em is null or ${a}.estreia_em<=${Date.now()})`);
/** Um item por anime: o episódio parado no meio ou, se terminou, o seguinte. */
export const lerContinuar: Leitura = async (db, visitante, q) => {
 const eu = entrar(visitante).id, so = q.get('tituloId') ? identificador(q.get('tituloId')) : '';
 const [linhas, { catalogo }] = await Promise.all([db.all<Linha>(sql`select e.id,e.titulo_id tituloId,e.temporada_id temporadaId,e.numero,e.titulo,e.duracao,e.poster,p.segundos,exists(select 1 from episodio_vistos v where v.usuario_id=${eu} and v.episodio_id=e.id) visto
  from progresso p join episodios e on 'episodio:'||e.id=p.titulo_id where p.usuario_id=${eu} and p.segundos>=20 and ${noAr('e')} ${so ? sql`and e.titulo_id=${so}` : sql``} order by p.atualizado_em desc limit 60`), obterAcervo(db)]);
 const primeiros = new Map<string, Linha>(); for (const l of linhas) if (!primeiros.has(l.tituloId)) primeiros.set(l.tituloId, l);
 const itens: ItemContinuar[] = [];
 for (const l of [...primeiros.values()].slice(0, 16)) {
  const anime = catalogo.find(t => t.id === l.tituloId && !t.oculto); if (!anime) continue;
  const parte = Math.min(1, l.segundos / Math.max(1, l.duracao * 60)); let e = l, novo = false;
  if (l.visto || parte > .93) {
   const [seguinte] = await db.all<Linha>(sql`select e.id,e.titulo_id tituloId,e.temporada_id temporadaId,e.numero,e.titulo,e.duracao,e.poster,0 segundos,0 visto from episodios e left join temporadas t on t.id=e.temporada_id left join temporadas a on a.id=${l.temporadaId}
    where e.titulo_id=${l.tituloId} and ${noAr('e')} and ((e.temporada_id is ${l.temporadaId} and e.numero>${l.numero}) or t.ordem>a.ordem) and not exists(select 1 from episodio_vistos v where v.usuario_id=${eu} and v.episodio_id=e.id) order by coalesce(t.ordem,0),e.numero limit 1`);
   if (!seguinte) continue; e = seguinte; novo = true;
  }
  itens.push({ tituloId: l.tituloId, episodioId: e.id, numero: e.numero, episodio: e.titulo, poster: e.poster || anime.capa || anime.poster, nome: anime.nome, segundos: novo ? 0 : l.segundos, parte: novo ? 0 : parte, novo });
 }
 if (!so) return { itens };
 const [vistos, parados] = await Promise.all([db.all<{ id: string }>(sql`select v.episodio_id id from episodio_vistos v join episodios e on e.id=v.episodio_id where v.usuario_id=${eu} and e.titulo_id=${so}`),
  db.all<{ id: string; parte: number }>(sql`select e.id,min(1.0,p.segundos/max(1.0,e.duracao*60.0)) parte from progresso p join episodios e on 'episodio:'||e.id=p.titulo_id where p.usuario_id=${eu} and p.segundos>=20 and e.titulo_id=${so}`)]);
 return { itens, vistos: vistos.map(v => v.id), parados: Object.fromEntries(parados.map(p => [p.id, p.parte])) };
};
export const tirarContinuar: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario); const id = identificador(p.tituloId);
 await loteAtomico(db, [sql`delete from progresso where usuario_id=${usuario.id} and titulo_id in (select 'episodio:'||id from episodios where titulo_id=${id})`]);
 return { ok: true };
};
