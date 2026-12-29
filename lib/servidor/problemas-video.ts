import { sql } from 'drizzle-orm';
import { avisar, preparar, type Escrita, type Leitura } from './comunidade-base';
import { obterAcervo } from './catalogo-administrativo';
import { PROBLEMAS_VIDEO } from '../problemas-video';
import { equipeAtiva, exigirModeracao, loteAtomico } from './permissoes';
import { ErroApi, identificador, inteiro } from './validacao';

/** Avisar de novo o mesmo episódio só atualiza o aviso da pessoa. */
const avisarProblema: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario, 12);
 const id = identificador(p.episodioId), tipo = String(p.tipo), servidor = inteiro(p.servidor ?? 1, 'Servidor', 1, 50), agora = Date.now();
 if (!Object.hasOwn(PROBLEMAS_VIDEO, tipo)) throw new ErroApi('Escolha o problema.');
 const [r] = await loteAtomico(db, [sql`insert into problemas_video(episodio_id,usuario_id,tipo,servidor,criado_em) select id,${usuario.id},${tipo},${servidor},${agora} from episodios where id=${id} and publicado=1 and arquivado=0
  on conflict(episodio_id,usuario_id) do update set tipo=excluded.tipo,servidor=excluded.servidor,criado_em=excluded.criado_em,resolvido_em=null returning episodio_id`]);
 if (!r.results?.length) throw new ErroApi('Episódio indisponível.', 404);
 return { ok: true };
};
const lerProblemas: Leitura = async (db, usuario) => {
 exigirModeracao(usuario!);
 const [linhas, { catalogo }] = await Promise.all([db.all<{ episodioId: string; tituloId: string; numero: number; episodio: string; total: number; tipos: string; servidores: string; ultimo: number }>(sql`select p.episodio_id episodioId,e.titulo_id tituloId,e.numero,e.titulo episodio,count(*) total,group_concat(distinct p.tipo) tipos,group_concat(distinct p.servidor) servidores,max(p.criado_em) ultimo
  from problemas_video p join episodios e on e.id=p.episodio_id where p.resolvido_em is null group by p.episodio_id order by total desc,ultimo desc limit 60`), obterAcervo(db)]);
 return { problemas: linhas.map(l => ({ ...l, anime: catalogo.find(t => t.id === l.tituloId)?.nome || 'Anime', tipos: l.tipos.split(','), servidores: l.servidores.split(',').map(Number) })) };
};
const resolver: Escrita = async (db, usuario, p) => {
 exigirModeracao(usuario);
 const id = identificador(p.episodioId), agora = Date.now();
 const [r] = await loteAtomico(db, [sql`update problemas_video set resolvido_em=${agora} where episodio_id=${id} and resolvido_em is null and ${equipeAtiva(usuario.id)} returning usuario_id id,(select titulo_id from episodios where id=${id}) tituloId`]);
 const pessoas = (r.results || []) as { id: string; tituloId: string }[];
 if (!pessoas.length) throw new ErroApi('Esse aviso já foi resolvido.', 409);
 if (p.consertado === true) await loteAtomico(db, pessoas.slice(0, 40).map(u => avisar(u.id, `video-ok:${id}:${agora}`, 'Vídeo consertado!', 'O episódio que você avisou já está funcionando.', `/?p=player&id=${u.tituloId}&episodio=${id}`, null)));
 return { ok: true };
};
export const leiturasEquipe: Record<string, Leitura> = { 'videos-problemas': lerProblemas };
export const escritasEquipe: Record<string, Escrita> = { 'video-problema-resolver': resolver };
export const leituras: Record<string, Leitura> = {};
export const escritas: Record<string, Escrita> = { 'video-problema': avisarProblema };
