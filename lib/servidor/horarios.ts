import { sql } from 'drizzle-orm';
import type { Horario } from '../agenda';
import { obterAcervo } from './catalogo-administrativo';
import { preparar, tituloValido, type Escrita, type Leitura } from './comunidade-base';
import { equipeAtiva, loteAtomico, type Db, type Usuario } from './permissoes';
import { ErroApi, identificador, inteiro } from './validacao';

const ANO = 366 * 86_400_000;
/** Horários da equipe e episódios já marcados para estrear. */
const agenda: Leitura = async db => {
 const agora = Date.now(), visiveis = new Set((await obterAcervo(db)).catalogo.filter(t => !t.oculto).map(t => t.id));
 const linhas = await db.all<Omit<Horario, 'semanal'> & { semanal: number }>(sql`select titulo_id tituloId,proximo_em quando,episodio,1 semanal,ultimo from horarios
  union all select e.titulo_id,e.estreia_em,e.numero,0,null from episodios e left join temporadas t on t.id=e.temporada_id where e.publicado=1 and e.arquivado=0 and e.estreia_em>${agora} and (e.temporada_id is null or t.arquivado=0) limit 400`);
 return { horarios: linhas.filter(l => visiveis.has(l.tituloId)).map(l => ({ ...l, semanal: !!l.semanal })) };
};
async function administrador(db: Db, usuario: Usuario) {
 const [ok] = await db.all(sql`select 1 where ${equipeAtiva(usuario.id, true)}`);
 if (!ok) throw new ErroApi('Só administradores mudam a agenda.', 403);
 await preparar(db, usuario);
}
const salvar: Escrita = async (db, usuario, p) => {
 await administrador(db, usuario);
 const titulo = await tituloValido(db, p.tituloId), agora = Date.now(), quando = inteiro(p.quando, 'Data', agora - ANO, agora + 2 * ANO), episodio = inteiro(p.episodio, 'Episódio', 1, 100000);
 const ultimo = p.ultimo === null || p.ultimo === undefined ? null : inteiro(p.ultimo, 'Último episódio', 1, 100000);
 if (ultimo !== null && ultimo < episodio) throw new ErroApi('O último episódio não pode vir antes do próximo.');
 await loteAtomico(db, [sql`insert into horarios(titulo_id,proximo_em,episodio,ultimo,atualizado_em) values(${titulo.id},${quando},${episodio},${ultimo},${agora})
  on conflict(titulo_id) do update set proximo_em=excluded.proximo_em,episodio=excluded.episodio,ultimo=excluded.ultimo,atualizado_em=excluded.atualizado_em`]);
 return { ok: true };
};
const remover: Escrita = async (db, usuario, p) => {
 await administrador(db, usuario);
 await loteAtomico(db, [sql`delete from horarios where titulo_id=${identificador(p.tituloId)}`]);
 return { ok: true };
};
export const leiturasEquipe: Record<string, Leitura> = {};
export const escritasEquipe: Record<string, Escrita> = { 'horario-salvar': salvar, 'horario-remover': remover };
export const leituras: Record<string, Leitura> = { agenda };
export const escritas: Record<string, Escrita> = {};
