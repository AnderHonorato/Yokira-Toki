import { sql } from 'drizzle-orm';
import { loteAtomico, type Db, type Usuario } from './permissoes';
import { ativoSocial } from './social-base';
import { ErroApi } from './validacao';
import { gravarPartes, lerPartes, novaChave } from './imagens-armazem';
import { cabecalhosImagem, lerImagem, validarBytesImagem } from './imagens-comunidade-validacao';
import { padraoIdImagem, podeLerImagem, urlImagemComunidade } from './imagens-comunidade-acesso';
export { idImagemComunidade, imagemDoUsuario, validarImagemDoUsuario, urlImagemComunidade } from './imagens-comunidade-acesso';

/** O banco é menor que o R2: sem ele, cada conta tem 25 MiB. */
const teto = (bucket?: unknown) => (bucket ? 100 : 25) * 1024 * 1024;
const quota = (usuarioId: string, agora: number, limite: number, tamanho = 1) => sql`(
 select count(*) from chat_imagens where usuario_id=${usuarioId} and criado_em>=${Math.floor(agora / 86400000) * 86400000})<40
 and (select coalesce(sum(tamanho),0) from chat_imagens where usuario_id=${usuarioId})<=${limite - tamanho}`;
async function exigirDisponivel(db: Db, usuario: Usuario, agora: number, limite: number, tamanho = 1) {
 const [ativo] = await db.all(sql`select 1 where ${ativoSocial(usuario.id)}`);
 if (usuario.suspenso || !ativo) throw new ErroApi('Sua conta não está ativa.', 403);
 const [livre] = await db.all(sql`select 1 where ${quota(usuario.id, agora, limite, tamanho)}`);
 if (!livre) throw new ErroApi('Seu espaço de imagens encheu por hoje. Amanhã tem mais!', 429);
}
export async function enviarImagemComunidade(db: Db, usuario: Usuario, bucket: R2Bucket | undefined, request: Request) {
 const { finalidade, mime, esperado } = cabecalhosImagem(request), agora = Date.now();
 await limparAntigas(db, usuario, bucket, finalidade);
 await exigirDisponivel(db, usuario, agora, teto(bucket));
 const [limite] = await loteAtomico(db, [sql`insert into limites(usuario_id,janela,quantidade)
  select ${usuario.id},${`imagem:${Math.floor(agora / 60000)}`},1 where ${ativoSocial(usuario.id)}
  on conflict(usuario_id,janela) do update set quantidade=quantidade+1 where quantidade<5 returning quantidade`]);
 if (!limite.results.length) throw new ErroApi('Aguarde um minuto antes de enviar outra imagem.', 429);
 const bytes = await lerImagem(request, esperado); validarBytesImagem(bytes, mime);
 const id = crypto.randomUUID(), chave = novaChave(bucket);
 try {
  if (bucket) await bucket.put(chave, bytes, { httpMetadata: { contentType: mime } });
  const [gravada] = await db.all<{ id: string }>(sql`insert into chat_imagens(id,usuario_id,chave,mime,tamanho,finalidade,criado_em)
   select ${id},${usuario.id},${chave},${mime},${bytes.byteLength},${finalidade},${Date.now()}
   where ${ativoSocial(usuario.id)} and ${quota(usuario.id, Date.now(), teto(bucket), bytes.byteLength)} returning id`);
  if (!gravada) { await exigirDisponivel(db, usuario, Date.now(), teto(bucket), bytes.byteLength); throw new ErroApi('Não foi possível concluir o envio. Tente novamente.', 409); }
  if (!bucket) await loteAtomico(db, gravarPartes(id, bytes));
  return { id, url: urlImagemComunidade(id), mime, tamanho: bytes.byteLength };
 } catch (erro) {
  if (bucket) await bucket.delete(chave).catch(() => {});
  else await db.run(sql`delete from chat_imagens where id=${id}`).catch(() => {});
  throw erro;
 }
}
/** Fotos e capas trocadas deixam de ocupar espaço no próximo envio. */
async function limparAntigas(db: Db, usuario: Usuario, bucket: R2Bucket | undefined, finalidade: string) {
 if (finalidade === 'chat') return;
 const [soltas] = await loteAtomico(db, [sql`delete from chat_imagens where usuario_id=${usuario.id} and finalidade=${finalidade} and criado_em<${Date.now() - 600000}
  and not exists(select 1 from perfis_sociais p where p.usuario_id=${usuario.id} and '/api/comunidade/imagens/'||chat_imagens.id in (p.avatar,p.banner)) returning chave`]);
 for (const { chave } of (soltas.results || []) as { chave: string }[]) if (bucket && !chave.startsWith('d1:')) await bucket.delete(chave).catch(() => {});
}
export async function obterImagemComunidade(db: Db, bucket: R2Bucket | undefined, request: Request, id: string, usuario?: Usuario) {
 if (!padraoIdImagem.test(id)) throw new ErroApi('Imagem não encontrada.', 404);
 const [imagem] = await db.all<{ id: string; usuarioId: string; chave: string; mime: string; tamanho: number; finalidade: string }>(sql`
  select id,usuario_id as usuarioId,chave,mime,tamanho,finalidade from chat_imagens where id=${id}`);
 if (!imagem || !await podeLerImagem(db, imagem, usuario)) throw new ErroApi('Imagem não encontrada.', 404);
 const headers = { 'Content-Type': imagem.mime, 'Content-Length': String(imagem.tamanho),
  // O endereço muda a cada troca de foto, então a foto de perfil pode ficar guardada no aparelho.
  'Cache-Control': imagem.finalidade === 'avatar' ? 'private, max-age=604800, immutable' : 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" };
 if (imagem.chave.startsWith('d1:')) {
  if (request.method === 'HEAD') return new Response(null, { headers });
  const dados = await lerPartes(db, id);
  if (!dados) throw new ErroApi('Imagem não encontrada.', 404);
  return new Response(dados as Uint8Array<ArrayBuffer>, { headers });
 }
 if (!bucket) throw new ErroApi('Imagem não encontrada.', 404);
 if (request.method === 'HEAD') {
  if (!await bucket.head(imagem.chave)) throw new ErroApi('Imagem não encontrada.', 404);
  return new Response(null, { headers });
 }
 const objeto = await bucket.get(imagem.chave);
 if (!objeto) throw new ErroApi('Imagem não encontrada.', 404);
 return new Response(objeto.body, { headers });
}
