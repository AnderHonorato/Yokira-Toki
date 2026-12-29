import { sql, type SQL } from 'drizzle-orm';
import type { Escrita, Leitura } from './comunidade-base';
import { loteAtomico } from './permissoes';
import { ErroApi } from './validacao';

const LIMITE = 5000;
/** Tudo que é da pessoa, no que ela reconhece. Notas internas da equipe e quem denunciou ficam de fora. */
const partes = (id: string, conta: string): [string, SQL][] => {
 const de = (tabela: string, colunas: string, coluna = 'usuario_id', extra = '') => sql`select ${sql.raw(colunas)} from ${sql.raw(tabela)} where ${sql.raw(coluna)}=${id} ${sql.raw(extra)} limit ${LIMITE}`;
 return [
  ['conta', sql`select nome,xp,criado_em from usuarios where id=${id}`],
  ['acesso', sql`select nome,email,criado_em from auth_usuarios where id=${conta}`],
  ['aparelhos_conectados', sql`select criado_em,atualizado_em,ip,agente from auth_sessoes where usuario_id=${conta} limit ${LIMITE}`],
  ['outros_logins', sql`select provedor_id servico,criado_em from auth_credenciais where usuario_id=${conta} limit ${LIMITE}`],
  ['perfil', de('perfis_sociais', 'handle,bio,publico,mostrar_conquistas,avatar,banner,compartilhar_atividade,visual')],
  ['frase_do_perfil', de('vitrine_perfil', 'modo,frase')],
  ['lista', de('lista', 'titulo_id,situacao,episodios_vistos,nota,criado_em,atualizado_em')],
  ['favoritos', de('favoritos', 'titulo_id,criado_em')],
  ['progresso', de('progresso', 'titulo_id,segundos,atualizado_em')],
  ['episodios_vistos', de('episodio_vistos', 'episodio_id,criado_em')],
  ['tempo_por_episodio', de('tempo_episodio', 'episodio_id,segundos')],
  ['tier_lists', de('tier_lists', 'nome,faixas,publica,criado_em')],
  ['colecoes', de('playlists', 'nome,grupo,criado_em', 'dono_id')],
  ['conquistas', de('conquistas_usuario', 'badge_id,obtida_em')],
  ['dias_de_visita', de('presencas', 'dia')],
  ['jogos', de('jogos', 'modo,dados,criado_em')],
  ['publicacoes', de('publicacoes', 'tipo,titulo,corpo,criado_em', 'autor_id')],
  ['respostas', de('respostas', 'corpo,criado_em', 'autor_id')],
  ['votos', de('votos', 'publicacao_id,titulo_id')],
  ['comentarios', de('comentarios_episodio', 'episodio_id,corpo,criado_em', 'autor_id')],
  ['recados', de('recados', 'corpo,criado_em', 'autor_id')],
  ['chat', de('chat_mensagens', 'corpo,criado_em', 'autor_id')],
  ['salas', de('sala_mensagens', 'corpo,criado_em', 'autor_id')],
  ['clubes', de('clube_membros', 'titulo_id,criado_em')],
  ['mensagens_de_clubes', de('clube_mensagens', 'titulo_id,corpo,criado_em', 'autor_id')],
  ['mensagens_privadas', sql`select case when autor_id=${id} then 'enviada' else 'recebida' end tipo,corpo,criado_em from mensagens_privadas where autor_id=${id} or para_id=${id} order by criado_em limit ${LIMITE}`],
  ['imagens_enviadas', de('chat_imagens', "'/api/comunidade/imagens/'||id endereco,finalidade,tamanho,criado_em")],
  ['amizades', sql`select coalesce(p.handle,'') pessoa,a.estado from amizades a left join perfis_sociais p on p.usuario_id=case when a.usuario_a=${id} then a.usuario_b else a.usuario_a end where a.usuario_a=${id} or a.usuario_b=${id} limit ${LIMITE}`],
  ['bloqueios', sql`select coalesce(p.handle,'') pessoa,b.criado_em from bloqueios_sociais b left join perfis_sociais p on p.usuario_id=b.alvo_id where b.autor_id=${id} limit ${LIMITE}`],
  ['denuncias_que_fiz', de('denuncias', 'alvo_tipo,motivo,resolvida,criado_em', 'autor_id')],
  ['advertencias', de('advertencias', 'motivo,criado_em')],
  ['pedidos_de_anime', de('pedidos_anime', 'nome,estado,criado_em', 'autor_id')],
  ['planos', de('apoiadores', 'plano,desde,ate')],
  ['pagamentos', de('pagamentos', 'plano,estado,valor,criado_em')],
  ['verificacao_de_idade', de('verificacoes_idade', 'adulto,criado_em')],
 ];
};
const meusDados: Leitura = async (db, usuario) => {
 if (!usuario) throw new ErroApi('Entre com sua conta para continuar.', 401);
 const [vez] = await loteAtomico(db, [sql`insert into limites(usuario_id,janela,quantidade) values(${usuario.id},${`meus-dados:${Math.floor(Date.now() / 3_600_000)}`},1)
  on conflict(usuario_id,janela) do update set quantidade=quantidade+1 where quantidade<5 returning quantidade`]);
 if (!vez.results.length) throw new ErroApi('Você já baixou seus dados há pouco. Tente de novo em uma hora.', 429);
 const lista = partes(usuario.id, usuario.id.startsWith('conta:') ? usuario.id.slice(6) : ''), respostas = await loteAtomico(db, lista.map(([, q]) => q));
 return { geradoEm: new Date().toISOString(), dados: Object.fromEntries(lista.map(([nome], i) => [nome, respostas[i].results])) };
};
/** Encerra todas as entradas, inclusive a deste aparelho, e desliga os avisos deles. */
const sairDeTodos: Escrita = async (db, usuario) => {
 if (!usuario.id.startsWith('conta:')) throw new ErroApi('Sua conta entra por outro serviço. Saia por lá.');
 await loteAtomico(db, [sql`delete from auth_sessoes where usuario_id=${usuario.id.slice(6)}`, sql`delete from aparelhos_aviso where usuario_id=${usuario.id}`]);
 return { ok: true };
};
export const leituras: Record<string, Leitura> = { 'meus-dados': meusDados };
export const escritas: Record<string, Escrita> = { 'sair-de-todos': sairDeTodos };
