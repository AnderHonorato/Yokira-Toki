import { sql } from 'drizzle-orm';
import { DURACOES_CHAT, REGRAS_PADRAO, type RegrasChat } from '../chat';
import { gravarConfiguracao, lerConfiguracao } from './configuracoes';
import { equipeAtiva, loteAtomico, podeModerar, type Db, type Usuario } from './permissoes';
import { ErroApi, identificador, inteiro, texto } from './validacao';

const HORA = 3_600_000;
export const diaLocal = (em: number) => new Date(em - 3 * HORA).toISOString().slice(0, 10);
export const lerRegras = (db: Db) => lerConfiguracao<RegrasChat>(db, 'chat', REGRAS_PADRAO);
/** Mensagens anteriores a este instante já não existem para ninguém. Zero desliga a duração. */
export const limiteChat = (r: RegrasChat, agora = Date.now()) => r.duracaoHoras ? agora - r.duracaoHoras * HORA : 0;
/** Apaga de verdade o que venceu, com as fotos. Devolve as chaves que também precisam sair do R2. */
export async function apagarVencidas(db: Db, limite: number): Promise<string[]> {
 if (!limite) return [];
 const [vencida] = await db.all(sql`select 1 from chat_mensagens where criado_em<${limite} limit 1`);
 if (!vencida) return [];
 const [, , fotos] = await loteAtomico(db, [
  sql`delete from chat_mensagens where criado_em<${limite}`,
  sql`delete from reacoes where lugar='chat' and alvo_id not in (select id from chat_mensagens)`,
  sql`delete from chat_imagens where finalidade='chat' and criado_em<${limite} and not exists(select 1 from chat_mensagens m where m.imagem_id=chat_imagens.id) returning chave`,
 ]);
 return ((fotos.results || []) as { chave: string }[]).map(f => f.chave).filter(c => !c.startsWith('d1:'));
}
const auditar = (autor: string, acao: string, alvo: string, motivo: string) => sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em)
 values(${crypto.randomUUID()},${autor},${acao},'chat-global',${alvo},${motivo},${Date.now()})`;
/** Quem é da equipe não é silenciado nem apagado em massa por alguém do mesmo nível ou abaixo. */
async function alvoPermitido(db: Db, usuario: Usuario, valor: unknown) {
 const id = identificador(valor), [alvo] = await db.all<{ papel: string }>(sql`select papel from usuarios where id=${id}`);
 if (!alvo) throw new ErroApi('Essa pessoa não está mais por aqui.', 404);
 if (alvo.papel === 'administrador' || (alvo.papel === 'moderador' && usuario.papel !== 'administrador')) throw new ErroApi('Essa pessoa também é da equipe.', 403);
 return id;
}
export async function comandarChat(db: Db, usuario: Usuario, p: Record<string, unknown>) {
 const comando = texto(p.comando, 'Comando', 3, 30), soAdmin = comando === 'configurar' || comando === 'limpar';
 const [ativa] = await db.all(sql`select 1 where ${equipeAtiva(usuario.id, soAdmin)}`);
 if (!podeModerar(usuario) || !ativa) throw new ErroApi(soAdmin ? 'Só administradores podem fazer isso.' : 'Acesso à moderação indisponível.', 403);
 if (comando === 'configurar') {
  const duracaoHoras = inteiro(p.duracaoHoras, 'Duração', 0, 8760);
  if (!DURACOES_CHAT.some(d => d.horas === duracaoHoras)) throw new ErroApi('Escolha uma das durações da lista.');
  if (typeof p.fechado !== 'boolean') throw new ErroApi('Informe se o chat está aberto.');
  const palavras = [...new Set(texto(p.palavras ?? '', 'Palavras', 0, 2000).toLowerCase().split(/[\n,]/).map(v => v.trim()).filter(v => v.length > 1))].slice(0, 100);
  const regras: RegrasChat = { duracaoHoras, fechado: p.fechado, lento: inteiro(p.lento, 'Modo lento', 0, 300), aviso: texto(p.aviso ?? '', 'Aviso', 0, 160), palavras };
  await loteAtomico(db, [gravarConfiguracao('chat', regras), auditar(usuario.id, 'configurar-chat', 'regras', `Duração ${duracaoHoras}h, ${p.fechado ? 'fechado' : 'aberto'}, modo lento ${regras.lento}s.`)]);
  return { regras };
 }
 if (comando === 'limpar') {
  await loteAtomico(db, [sql`delete from chat_mensagens`, auditar(usuario.id, 'limpar-chat', 'todas', 'Conversa apagada por completo.')]);
  return { ok: true };
 }
 if (comando === 'apagar') {
  const id = identificador(p.id);
  const [linha] = await db.all<{ autorId: string }>(sql`select autor_id autorId from chat_mensagens where id=${id}`);
  if (!linha) throw new ErroApi('Essa mensagem já não existe.', 404);
  if (linha.autorId !== usuario.id) await alvoPermitido(db, usuario, linha.autorId);
  await loteAtomico(db, [sql`delete from chat_mensagens where id=${id}`, auditar(usuario.id, 'apagar-chat', id, 'Mensagem apagada na conversa.')]);
  return { ok: true };
 }
 const alvo = await alvoPermitido(db, usuario, p.alvoId);
 if (comando === 'apagar-pessoa') {
  await loteAtomico(db, [sql`delete from chat_mensagens where autor_id=${alvo}`, auditar(usuario.id, 'apagar-chat-pessoa', alvo, 'Todas as mensagens da pessoa apagadas.')]);
  return { ok: true };
 }
 if (comando === 'silenciar') {
  const minutos = inteiro(p.minutos, 'Tempo', 0, 43200);
  await loteAtomico(db, [minutos ? sql`insert into chat_silenciados(usuario_id,ate) values(${alvo},${Date.now() + minutos * 60000}) on conflict(usuario_id) do update set ate=excluded.ate`
   : sql`delete from chat_silenciados where usuario_id=${alvo}`, auditar(usuario.id, minutos ? 'silenciar-chat' : 'liberar-chat', alvo, minutos ? `Silenciada por ${minutos} minutos.` : 'Voz devolvida.')]);
  return { ok: true };
 }
 throw new ErroApi('Comando desconhecido.');
}
/** Cada pessoa apaga as próprias mensagens quando quiser. */
export async function apagarMinha(db: Db, usuario: Usuario, p: Record<string, unknown>) {
 const [r] = await loteAtomico(db, [sql`delete from chat_mensagens where id=${identificador(p.id)} and autor_id=${usuario.id} returning id`, sql`delete from reacoes where lugar='chat' and changes()>0 and alvo_id=${identificador(p.id)}`]);
 if (!r.results.length) throw new ErroApi('Essa mensagem já não existe.', 404);
 return { ok: true };
}
export async function lerPainelChat(db: Db, usuario: Usuario) {
 const [ativa] = await db.all(sql`select 1 where ${equipeAtiva(usuario.id)}`);
 if (!podeModerar(usuario) || !ativa) throw new ErroApi('Acesso à moderação indisponível.', 403);
 return { regras: await lerRegras(db), silenciados: await db.all<{ id: string; nome: string; ate: number }>(sql`select u.id,u.nome,s.ate from chat_silenciados s join usuarios u on u.id=s.usuario_id where s.ate>${Date.now()} order by s.ate limit 100`) };
}
const simples = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Silêncio e palavras barradas valem no site todo, não só no chat. A equipe continua falando. */
export async function exigirVoz(db: Db, usuario: Usuario, corpo = '', regras?: RegrasChat) {
 if (podeModerar(usuario)) return;
 const [s] = await db.all<{ ate: number }>(sql`select ate from chat_silenciados where usuario_id=${usuario.id} and ate>${Date.now()}`);
 if (s) throw new ErroApi(`Você está em silêncio até ${new Date(s.ate).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })}.`, 403);
 const limpo = simples(corpo);
 if ((regras || await lerRegras(db)).palavras.some(v => limpo.includes(simples(v)))) throw new ErroApi('Seu texto tem uma palavra que não entra por aqui.');
}
/** Regras conferidas antes de cada envio. A equipe conversa mesmo com o chat fechado. */
export async function conferirEnvio(db: Db, usuario: Usuario, corpo: string) {
 const regras = await lerRegras(db), agora = Date.now();
 if (podeModerar(usuario)) return regras;
 if (regras.fechado) throw new ErroApi('O chat está fechado agora. Volte daqui a pouco!', 403);
 const [s] = await db.all<{ ultima: number | null }>(sql`select (select max(criado_em) from chat_mensagens where autor_id=${usuario.id}) ultima`);
 await exigirVoz(db, usuario, corpo, regras);
 if (regras.lento && s?.ultima && agora - s.ultima < regras.lento * 1000) throw new ErroApi(`Modo lento ligado: espere ${Math.ceil((regras.lento * 1000 - agora + s.ultima) / 1000)} s.`, 429);
 return regras;
}
