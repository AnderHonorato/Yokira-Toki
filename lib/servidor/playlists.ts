import { primeiraVez } from './primeira-vez';
import { sql } from 'drizzle-orm';
import { loteAtomico, type Db, type Usuario } from './permissoes';
import { amizadeAceita } from './social-base';
import { ErroApi, identificador, texto } from './validacao';
import { autorSql, avisar, comAutor, entrar, preparar, tituloValido, type Autor, type Dados, type Escrita, type Leitura } from './comunidade-base';

const MAX_PLAYLISTS = 50, MAX_ITENS = 200, MAX_MEMBROS = 20;
const participa = (id: string, usuario: string) => sql`exists(select 1 from playlists where id=${id} and (dono_id=${usuario}
 or (grupo=1 and exists(select 1 from playlist_membros where playlist_id=${id} and usuario_id=${usuario}))))`;
export const lerColecoes: Leitura = async (db, visitante) => {
 const { id } = entrar(visitante);
 const [favoritos, listas] = await loteAtomico(db, [
  sql`select titulo_id tituloId,criado_em criadoEm from favoritos where usuario_id=${id} order by criado_em desc limit 500`,
  sql`select p.id,p.nome,p.grupo,p.dono_id=${id} minha,(select count(*) from playlist_itens where playlist_id=p.id) total,
   (select json_group_array(titulo_id) from (select titulo_id from playlist_itens where playlist_id=p.id order by criado_em desc limit 4)) capas,
   (select count(*) from playlist_membros where playlist_id=p.id) membros
   from playlists p where p.dono_id=${id} or (p.grupo=1 and exists(select 1 from playlist_membros m where m.playlist_id=p.id and m.usuario_id=${id}))
   order by p.atualizado_em desc limit 100`,
 ]);
 return { favoritos: ((favoritos.results || []) as { tituloId: string }[]).map(f => f.tituloId),
  playlists: ((listas.results || []) as { capas: string; grupo: number; minha: number }[]).map(l => ({ ...l, grupo: !!l.grupo, minha: !!l.minha, capas: JSON.parse(l.capas) as string[] })) };
};
export const lerPlaylist: Leitura = async (db, visitante, busca) => {
 const eu = entrar(visitante).id, id = identificador(busca.get('id'));
 const [dados, itens, membros] = await loteAtomico(db, [
  sql`select p.id,p.nome,p.grupo,p.dono_id=${eu} minha,${autorSql} from playlists p join usuarios u on u.id=p.dono_id where p.id=${id} and ${participa(id, eu)}`,
  sql`select i.titulo_id tituloId,i.criado_em criadoEm,${autorSql} from playlist_itens i join usuarios u on u.id=i.autor_id where i.playlist_id=${id} and ${participa(id, eu)} order by i.criado_em`,
  sql`select ${autorSql} from playlist_membros m join usuarios u on u.id=m.usuario_id where m.playlist_id=${id} and ${participa(id, eu)} order by m.criado_em`,
 ]);
 const p = dados.results?.[0] as { grupo: number; minha: number; autor: string } | undefined;
 // Quem não participa recebe o mesmo erro de uma lista que não existe.
 if (!p) throw new ErroApi('Playlist não encontrada.', 404);
 return { playlist: { ...comAutor(p), grupo: !!p.grupo, minha: !!p.minha, itens: ((itens.results || []) as { autor: string }[]).map(comAutor),
  membros: ((membros.results || []) as { autor: string }[]).map(m => JSON.parse(m.autor) as Autor) } };
};
export const favoritar: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const { id } = await tituloValido(db, p.tituloId);
 if (typeof p.favorito !== 'boolean') throw new ErroApi('Informe se é favorito.');
 await loteAtomico(db, [p.favorito ? sql`insert or ignore into favoritos(usuario_id,titulo_id,criado_em) values(${usuario.id},${id},${Date.now()})`
  : sql`delete from favoritos where usuario_id=${usuario.id} and titulo_id=${id}`, ...(p.favorito ? [primeiraVez(usuario.id, 'favorito', id)] : [])]);
 return { ok: true, favorito: p.favorito };
};
async function executar(db: Db, consulta: ReturnType<typeof sql>, erro: string, depois: ReturnType<typeof sql>[] = []) {
 const [r] = await loteAtomico(db, [consulta, ...depois]);
 if (!r.results?.length) throw new ErroApi(erro, 403);
 return { ok: true };
}
export async function mudarPlaylist(db: Db, usuario: Usuario, p: Dados) {
 await preparar(db, usuario);
 const eu = usuario.id, agora = Date.now();
 if (p.operacao === 'criar') {
  const id = crypto.randomUUID(), nome = texto(p.nome, 'Nome', 1, 60);
  if (typeof p.grupo !== 'boolean') throw new ErroApi('Escolha o tipo da playlist.');
  await executar(db, sql`insert into playlists(id,dono_id,nome,grupo,criado_em,atualizado_em) select ${id},${eu},${nome},${p.grupo ? 1 : 0},${agora},${agora}
   where (select count(*) from playlists where dono_id=${eu})<${MAX_PLAYLISTS} returning id`, `O limite é de ${MAX_PLAYLISTS} playlists.`);
  return { ok: true, id };
 }
 const id = identificador(p.id), tocar = sql`update playlists set atualizado_em=${agora} where id=${id} and ${participa(id, eu)}`;
 if (p.operacao === 'renomear') return executar(db, sql`update playlists set nome=${texto(p.nome, 'Nome', 1, 60)},atualizado_em=${agora} where id=${id} and dono_id=${eu} returning id`, 'Só quem criou pode renomear.');
 if (p.operacao === 'excluir') return executar(db, sql`delete from playlists where id=${id} and dono_id=${eu} returning id`, 'Só quem criou pode excluir.');
 if (p.operacao === 'adicionar') {
  const titulo = await tituloValido(db, p.tituloId);
  return executar(db, sql`insert into playlist_itens(playlist_id,titulo_id,autor_id,criado_em) select ${id},${titulo.id},${eu},${agora}
   where ${participa(id, eu)} and (select count(*) from playlist_itens where playlist_id=${id})<${MAX_ITENS}
   on conflict(playlist_id,titulo_id) do update set criado_em=criado_em returning titulo_id`, 'Não foi possível adicionar a esta playlist.', [tocar]);
 }
 // Num grupo, cada pessoa tira o que colocou; quem criou tira qualquer um.
 if (p.operacao === 'tirar') return executar(db, sql`delete from playlist_itens where playlist_id=${id} and titulo_id=${identificador(p.tituloId)} and ${participa(id, eu)}
  and (autor_id=${eu} or exists(select 1 from playlists where id=${id} and dono_id=${eu})) returning titulo_id`, 'Só quem adicionou ou criou a lista pode tirar.', [tocar]);
 if (p.operacao === 'convidar') {
  const alvo = identificador(p.alvoId);
  return executar(db, sql`insert into playlist_membros(playlist_id,usuario_id,criado_em) select ${id},${alvo},${agora} from playlists
   where id=${id} and dono_id=${eu} and grupo=1 and ${amizadeAceita(eu, alvo)} and (select count(*) from playlist_membros where playlist_id=${id})<${MAX_MEMBROS}
   on conflict(playlist_id,usuario_id) do update set criado_em=criado_em returning usuario_id`, 'Convide amigos para listas em grupo que você criou.',
   [avisar(alvo, `playlist:${id}`, 'Convite para lista em grupo', 'Uma lista está sendo montada com você.', `/?p=colecoes&lista=${id}`, eu, sql`changes()>0`)]);
 }
 if (p.operacao === 'sair') { const alvo = p.alvoId === undefined ? eu : identificador(p.alvoId);
  return executar(db, sql`delete from playlist_membros where playlist_id=${id} and usuario_id=${alvo}
   and (${alvo}=${eu} or exists(select 1 from playlists where id=${id} and dono_id=${eu})) returning usuario_id`, 'Não foi possível sair desta lista.'); }
 throw new ErroApi('Operação inválida.');
}
