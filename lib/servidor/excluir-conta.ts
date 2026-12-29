import { sql } from 'drizzle-orm';
import { loteAtomico, type Db, type Usuario } from './permissoes';
import { ErroApi } from './validacao';
import { FRASE_EXCLUSAO } from '../conta';

/** Apaga a conta e tudo que é dela, de uma vez só: ou some tudo, ou nada muda. */
export async function excluirConta(db: Db, usuario: Usuario, p: Record<string, unknown>, bucket?: R2Bucket) {
 if (typeof p.frase !== 'string' || p.frase.trim().toUpperCase() !== FRASE_EXCLUSAO) throw new ErroApi(`Digite exatamente: ${FRASE_EXCLUSAO}`);
 if (usuario.papel === 'administrador') throw new ErroApi('Contas de administrador não podem ser excluídas por aqui. Peça a outro administrador para mudar seu cargo antes.', 403);
 const id = usuario.id, minhas = sql`(select id from publicacoes where autor_id=${id})`, salas = sql`(select id from salas where dono_id=${id})`;
 const fotos = await db.all<{ chave: string }>(sql`select chave from chat_imagens where usuario_id=${id}`);
 await loteAtomico(db, [
  sql`delete from chat_mensagens where autor_id=${id} or sala_id in ${salas} or imagem_id in (select id from chat_imagens where usuario_id=${id})`,
  sql`delete from chat_imagens where usuario_id=${id}`,
  sql`delete from votos where usuario_id=${id} or publicacao_id in ${minhas}`,
  sql`delete from opcoes where publicacao_id in ${minhas}`,
  sql`delete from respostas where autor_id=${id} or publicacao_id in ${minhas}`,
  sql`delete from denuncias where autor_id=${id}`,
  sql`delete from publicacoes where autor_id=${id}`,
  sql`delete from sala_mensagens where autor_id=${id}`, sql`delete from sala_membros where usuario_id=${id}`, sql`delete from salas where dono_id=${id}`,
  sql`delete from jogos where usuario_id=${id}`, sql`delete from lista where usuario_id=${id}`, sql`delete from progresso where usuario_id=${id}`,
  sql`delete from limites where usuario_id=${id}`, sql`delete from registros_moderacao where alvo_id=${id} and acao='apagar-mensagem'`,
  // O histórico da equipe não some com a conta: fica sem nome, guardado com um administrador.
  sql`update registros_moderacao set motivo=substr('Feito por alguém que excluiu a conta. '||motivo,1,500),autor_id=(select id from usuarios where papel='administrador' and suspenso=0 limit 1) where autor_id=${id}`,
  // Arquivos do acervo enviados por quem já foi da equipe continuam no site, com outro responsável.
  sql`update midia set dono_id=(select id from usuarios where papel='administrador' and suspenso=0 limit 1) where dono_id=${id}`,
  sql`update pedidos_anime set autor_id=null where autor_id=${id}`,
  sql`delete from usuarios where id=${id}`,
  sql`delete from auth_usuarios where id=${id.startsWith('conta:') ? id.slice(6) : ''}`,
 ]);
 if (bucket) await Promise.allSettled(fotos.filter(f => !f.chave.startsWith('d1:')).map(f => bucket.delete(f.chave)));
 return { ok: true };
}
