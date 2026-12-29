import { sql } from 'drizzle-orm';
import type { Escrita, Leitura } from './comunidade-base';
import { equipeAtiva, loteAtomico, type Usuario } from './permissoes';
import { episodioSalaPublico } from './salas-base';
import { ErroApi, identificador, texto } from './validacao';

const MAXIMO = 400_000, POR_EPISODIO = 8, PEDACO = 30_000;
function exigirAdministrador(u: Usuario | null) { if (!u || u.suspenso || u.papel !== 'administrador') throw new ErroApi('Somente administradores ativos podem mexer nas legendas.', 403); }
const listar: Leitura = async (db, usuario, busca) => {
 exigirAdministrador(usuario);
 return { legendas: await db.all(sql`select id,nome,length(corpo) tamanho from legendas_episodio where episodio_id=${identificador(busca.get('episodioId'))} order by criado_em`) };
};
/** O arquivo chega em pedaços, porque cada pedido tem tamanho máximo: o primeiro cria, os outros continuam. */
const salvar: Escrita = async (db, usuario, p) => {
 exigirAdministrador(usuario);
 const corpo = p.corpo;
 if (typeof corpo !== 'string' || !corpo || corpo.length > PEDACO) throw new ErroApi('Legenda inválida.');
 if (p.id !== undefined) {
  const [r] = await loteAtomico(db, [sql`update legendas_episodio set corpo=corpo||${corpo} where id=${identificador(p.id)} and length(corpo)+${corpo.length}<=${MAXIMO} and ${equipeAtiva(usuario.id, true)} returning id`]);
  if (!r.results?.length) throw new ErroApi('Esta legenda é grande demais.', 413);
  return { ok: true, id: p.id };
 }
 const episodioId = identificador(p.episodioId), nome = texto(p.nome, 'Idioma', 1, 40);
 if (!corpo.startsWith('WEBVTT') || !/\d{2}:\d{2}\.\d{3}\s*-->\s*(\d{2}:)?\d{2}:\d{2}/.test(corpo)) throw new ErroApi('Este arquivo não parece uma legenda .srt ou .vtt.');
 const [r] = await loteAtomico(db, [sql`insert into legendas_episodio(id,episodio_id,nome,corpo,criado_em) select ${crypto.randomUUID()},id,${nome},${corpo},${Date.now()} from episodios
  where id=${episodioId} and ${equipeAtiva(usuario.id, true)} and (select count(*) from legendas_episodio where episodio_id=${episodioId})<${POR_EPISODIO} returning id`]);
 if (!r.results?.length) throw new ErroApi(`Não deu para guardar. Cada episódio aceita até ${POR_EPISODIO} legendas.`, 409);
 return { ok: true, id: (r.results[0] as { id: string }).id };
};
const excluir: Escrita = async (db, usuario, p) => {
 exigirAdministrador(usuario);
 await loteAtomico(db, [sql`delete from legendas_episodio where id=${identificador(p.id)} and ${equipeAtiva(usuario.id, true)}`]);
 return { ok: true };
};
/** O texto só sai para quem pode ver o episódio. */
const ler: Leitura = async (db, _usuario, busca) => {
 const [l] = await db.all<{ corpo: string }>(sql`select l.corpo from legendas_episodio l join episodios s0 on s0.id=l.episodio_id where l.id=${identificador(busca.get('id'))}
  and exists(select 1 from (select s0.titulo_id titulo_id,s0.id episodio_id) s where ${episodioSalaPublico()})`);
 if (!l) throw new ErroApi('Legenda indisponível.', 404);
 return { corpo: l.corpo };
};
export const leiturasEquipe: Record<string, Leitura> = { 'legendas-admin': listar };
export const escritasEquipe: Record<string, Escrita> = { 'legenda-salvar': salvar, 'legenda-excluir': excluir };
export const leituras: Record<string, Leitura> = { legenda: ler };
export const escritas: Record<string, Escrita> = {};
