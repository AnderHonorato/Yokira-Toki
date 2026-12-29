import { env } from 'cloudflare:workers';
import { sql } from 'drizzle-orm';
import { getDb } from '../../db';
import { ErroApi } from './validacao';

type Chaves = { TURNSTILE_SITE_KEY?: string; TURNSTILE_SECRET_KEY?: string; BETTER_AUTH_SECRET?: string };
/** Bits zerados exigidos na conta: cerca de um segundo num celular comum, caro para um robô em massa. */
export const DIFICULDADE = 15;
const chaves = () => env as unknown as Chaves, texto = new TextEncoder();
export const turnstileLigado = () => !!(chaves().TURNSTILE_SITE_KEY?.trim() && chaves().TURNSTILE_SECRET_KEY?.trim());
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), v => v.toString(16).padStart(2, '0')).join('');
async function assinar(valor: string) {
 const chave = await crypto.subtle.importKey('raw', texto.encode(`captcha:${chaves().BETTER_AUTH_SECRET || ''}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
 return hex(await crypto.subtle.sign('HMAC', chave, texto.encode(valor)));
}
export type UsoCaptcha = 'entrar' | 'cadastro';
/** Com as chaves da Cloudflare, cadastro e senha esquecida usam o Turnstile. Entrar fica sempre no nosso: se o outro falhar, ninguém perde o acesso. */
export async function novoCaptcha(uso: UsoCaptcha = 'entrar') {
 if (uso === 'cadastro' && turnstileLigado()) return { tipo: 'turnstile' as const, chave: chaves().TURNSTILE_SITE_KEY!.trim() };
 const base = `${Date.now() + 600000}.${crypto.randomUUID()}`;
 return { tipo: 'proprio' as const, desafio: `${base}.${await assinar(base)}`, dificuldade: DIFICULDADE };
}
const recusar = (): never => { throw new ErroApi('Não deu para confirmar que você é humano. Tente de novo.', 403); };
export async function conferirCaptcha(valor: unknown, ip?: string, uso: UsoCaptcha = 'entrar') {
 if (typeof valor !== 'string' || !valor || valor.length > 4096) return recusar();
 if (uso === 'cadastro' && turnstileLigado()) {
  const corpo = new URLSearchParams({ secret: chaves().TURNSTILE_SECRET_KEY!.trim(), response: valor, ...(ip ? { remoteip: ip } : {}) });
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: corpo, signal: AbortSignal.timeout(8000) }).then(x => x.json() as Promise<{ success?: boolean }>).catch(() => null);
  return r?.success ? undefined : recusar();
 }
 const [desafio, conta, sobra] = valor.split(':'), [expira, sorteio, assinatura] = (desafio || '').split('.');
 if (sobra !== undefined || !/^\d{1,12}$/.test(conta || '') || !sorteio || !(Number(expira) > Date.now()) || assinatura !== await assinar(`${expira}.${sorteio}`)) return recusar();
 const resumo = new DataView(await crypto.subtle.digest('SHA-256', texto.encode(`${desafio}:${conta}`)));
 if (resumo.getUint32(0) >>> (32 - DIFICULDADE)) return recusar();
 // Cada desafio vale uma vez só.
 const usado = await getDb().all(sql`insert or ignore into auth_tentativas(chave,quantidade,expira_em) values(${`captcha:${sorteio}`},1,${Number(expira)}) returning chave`);
 if (!usado.length) return recusar();
}
