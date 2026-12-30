import { sql } from 'drizzle-orm';
import { obterAcervo } from './catalogo-administrativo';
import type { Escrita, Leitura } from './comunidade-base';
import { equipeAtiva, loteAtomico, type Db, type Usuario } from './permissoes';
import { ErroApi } from './validacao';

/** Quem tem trailer fica. Nada é apagado: os títulos sem vídeo só saem do site, e dá para trazer todos de volta. */
const CHAVE = 'limpeza-acervo';
function exigir(usuario: Usuario | null): Usuario {
 if (!usuario || usuario.suspenso || usuario.papel !== 'administrador') throw new ErroApi('Só administradores podem fazer isso.', 403);
 return usuario;
}
async function situacao(db: Db) {
 const [{ catalogo }, comVideo, [guardado]] = await Promise.all([obterAcervo(db, true),
  db.all<{ id: string }>(sql`select distinct e.titulo_id id from episodios e left join temporadas t on t.id=e.temporada_id where e.publicado=1 and e.arquivado=0 and coalesce(t.arquivado,0)=0`),
  db.all<{ valor: string }>(sql`select valor from configuracoes where chave=${CHAVE}`)]);
 const cheios = new Set(comVideo.map(x => x.id)); let ids: unknown = [];
 try { ids = JSON.parse(guardado?.valor || '[]'); } catch { console.error('ACERVO-03'); }
 const limpos = new Set(Array.isArray(ids) ? ids : []);
 return { visiveis: catalogo.filter(t => !t.oculto).length, vazios: catalogo.filter(t => !t.oculto && !t.trailer && !cheios.has(t.id)).map(t => ({ id: t.id, nome: t.nome })),
  guardados: catalogo.filter(t => t.oculto && limpos.has(t.id)).map(t => ({ id: t.id, nome: t.nome, video: cheios.has(t.id) })) };
}
async function mudar(db: Db, usuario: Usuario, ids: string[], oculto: 0 | 1, lista: string[], acao: string, motivo: string) {
 const agora = Date.now(), pode = equipeAtiva(usuario.id, true);
 const [feitos] = await loteAtomico(db, [
  sql`insert into catalogo_disponibilidade(titulo_id,oculto) select value,${oculto} from json_each(${JSON.stringify(ids)}) where ${pode} on conflict(titulo_id) do update set oculto=excluded.oculto returning titulo_id id`,
  sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) select ${crypto.randomUUID()},${usuario.id},${acao},'titulo','acervo',${motivo},${agora} where changes()>0`,
  sql`insert into configuracoes(chave,valor,atualizado_em) select ${CHAVE},${JSON.stringify(lista)},${agora} where ${pode} on conflict(chave) do update set valor=excluded.valor,atualizado_em=excluded.atualizado_em`,
 ]);
 if (!feitos.results.length) throw new ErroApi('Sua permissão de administrador não está mais ativa.', 403);
 return { ok: true, total: ids.length };
}
const ver: Leitura = async (db, usuario) => { exigir(usuario); return situacao(db); };
const limpar: Escrita = async (db, u) => {
 const usuario = exigir(u), s = await situacao(db), ids = s.vazios.map(t => t.id);
 if (!ids.length) throw new ErroApi('Todos os animes visíveis já têm vídeo ou trailer.');
 return mudar(db, usuario, ids, 1, [...new Set([...s.guardados.map(t => t.id), ...ids])], 'limpar-acervo', `Tirou do site ${ids.length} título(s) sem vídeo nem trailer.`);
};
const voltar: Escrita = async (db, u, p) => {
 const usuario = exigir(u), s = await situacao(db), alvo = s.guardados.filter(t => p.apenasComVideo !== true || t.video).map(t => t.id);
 if (!alvo.length) throw new ErroApi('Não há animes para trazer de volta.');
 return mudar(db, usuario, alvo, 0, s.guardados.map(t => t.id).filter(id => !alvo.includes(id)), 'restaurar-acervo', `Trouxe de volta ${alvo.length} título(s).`);
};
export const leituras: Record<string, Leitura> = {};
export const escritas: Record<string, Escrita> = {};
export const leiturasEquipe: Record<string, Leitura> = { 'acervo-vazios': ver };
export const escritasEquipe: Record<string, Escrita> = { 'acervo-limpar': limpar, 'acervo-voltar': voltar };
