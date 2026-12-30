import { env } from 'cloudflare:workers';
import { hashPassword } from 'better-auth/crypto';
import { sql } from 'drizzle-orm';
import { getDb } from '../../db';
import type { Escrita, Leitura } from './comunidade-base';
import { podeAgir } from './moderacao';
import { equipeAtiva, loteAtomico, type Db } from './permissoes';
import { lerSite } from './site';
import { ErroApi, identificador } from './validacao';

const HORA = 3_600_000, VENCEU = 'Este link já foi usado ou venceu. Peça outro.';
export const REGRA_SENHA = 'Use de 12 a 128 caracteres, com maiúscula, minúscula, número e símbolo.';
export function senhaForte(valor: unknown): string {
 if (typeof valor !== 'string' || valor.length < 12 || valor.length > 128 || !/\p{Ll}/u.test(valor) || !/\p{Lu}/u.test(valor) || !/\p{N}/u.test(valor) || !/[^\p{L}\p{N}\s]/u.test(valor)) throw new ErroApi(REGRA_SENHA);
 return valor;
}
const resumir = async (codigo: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codigo))), b => b.toString(16).padStart(2, '0')).join('');
/** Só vale o link mais novo de cada conta. O código aparece uma vez e nunca é guardado. */
async function criarLink(db: Db, contaId: string, origem: string, autorId: string | null) {
 const codigo = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join(''), agora = Date.now();
 const [, r] = await loteAtomico(db, [
  sql`delete from links_senha where conta_id=${contaId} or expira_em<${agora}`,
  sql`insert into links_senha(resumo,conta_id,autor_id,expira_em) select ${await resumir(codigo)},${contaId},${autorId},${agora + HORA} where exists(select 1 from auth_credenciais where usuario_id=${contaId} and provedor_id='credential') returning conta_id`,
 ]);
 if (!r.results?.length) throw new ErroApi('Esta conta entra por outro serviço e não usa senha.', 409);
 // Depois do # o navegador não envia o código a nenhum servidor.
 return `${origem}/?p=perfil#senha=${codigo}`;
}
export async function novaSenha(p: Record<string, unknown> | null) {
 const db = getDb(), senha = senhaForte(p?.senha), codigo = typeof p?.codigo === 'string' && /^[0-9a-f]{64}$/.test(p.codigo) ? p.codigo : '';
 if (!codigo) throw new ErroApi(VENCEU, 410);
 const resumo = await resumir(codigo), agora = Date.now(), [link] = await db.all<{ id: string }>(sql`select conta_id id from links_senha where resumo=${resumo} and expira_em>${agora}`);
 if (!link) throw new ErroApi(VENCEU, 410);
 const hash = await hashPassword(senha), vale = sql`exists(select 1 from links_senha where resumo=${resumo} and expira_em>${agora})`;
 const [r] = await loteAtomico(db, [
  sql`update auth_credenciais set senha_hash=${hash},atualizado_em=${agora} where usuario_id=${link.id} and provedor_id='credential' and ${vale} returning id`,
  sql`delete from auth_sessoes where usuario_id=${link.id} and ${vale}`,
  sql`delete from links_senha where conta_id=${link.id} and ${vale}`,
 ]);
 if (!r.results?.length) throw new ErroApi(VENCEU, 410);
 return { ok: true };
}
/** Ponte de e-mail: liga sozinha quando RESEND_API_KEY e EMAIL_REMETENTE existirem. */
const correio = () => { const v = env as unknown as Record<string, string | undefined>; return v.RESEND_API_KEY?.trim() && v.EMAIL_REMETENTE?.trim() ? { chave: v.RESEND_API_KEY.trim(), de: v.EMAIL_REMETENTE.trim() } : null; };
export const temCorreio = () => !!correio();
export async function enviarCorreio(para: string, assunto: string, corpo: string) {
 const c = correio(); if (!c) throw new ErroApi('O envio por e-mail ainda não está ligado.', 503);
 const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${c.chave}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: c.de, to: [para], subject: assunto, text: corpo }) });
 if (!r.ok) throw new Error(`Envio de e-mail recusado: ${r.status}`);
}
/** A resposta é igual existindo ou não a conta. */
export async function esqueciSenha(email: string, origem: string) {
 if (!correio()) throw new ErroApi('O envio por e-mail ainda não está ligado. Fale com a equipe.', 503);
 const db = getDb(), [conta] = await db.all<{ id: string }>(sql`select u.id from auth_usuarios u join auth_credenciais a on a.usuario_id=u.id and a.provedor_id='credential' where u.email=${email}`);
 if (conta) {
  const link = await criarLink(db, conta.id, origem, null), nome = (await lerSite(db)).nome;
  await enviarCorreio(email, `Crie uma senha nova no ${nome}`, `Oi! Para criar uma senha nova, abra este link em até 1 hora:\n\n${link}\n\nSe não foi você, ignore esta mensagem. Sua senha continua a mesma.`);
 }
 return { ok: true };
}
const gerarLink: Escrita = async (db, usuario, p) => {
 if (usuario.papel !== 'administrador') throw new ErroApi('Só um administrador pode fazer isso.', 403);
 const alvo = identificador(p.usuarioId), agora = Date.now();
 if (!alvo.startsWith('conta:')) throw new ErroApi('Esta pessoa entra por fora do site e não usa senha.', 409);
 const [r] = await loteAtomico(db, [sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) select ${crypto.randomUUID()},${usuario.id},'link-senha','usuario',${alvo},'Link para criar senha nova.',${agora} where ${equipeAtiva(usuario.id, true)} and ${podeAgir(usuario.id, alvo)} returning id`]);
 if (!r.results?.length) throw new ErroApi('Você não pode fazer isso com esta conta.', 403);
 const v = env as unknown as { BETTER_AUTH_URL?: string };
 return { ok: true, link: await criarLink(db, alvo.slice(6), new URL(v.BETTER_AUTH_URL || 'https://localhost').origin, usuario.id) };
};
export const leiturasEquipe: Record<string, Leitura> = {};
export const escritasEquipe: Record<string, Escrita> = { 'pessoa-link-senha': gerarLink };
export const leituras: Record<string, Leitura> = {};
export const escritas: Record<string, Escrita> = {};
