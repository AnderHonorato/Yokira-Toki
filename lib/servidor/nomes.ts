import { sql } from 'drizzle-orm';
import type { Db } from './permissoes';

export const NOME_DA_EQUIPE = 'Esse nome é reservado para a equipe do Yōkira. Escolha outro.';
/** Letras de outros alfabetos e números usados para imitar uma letra comum. */
const PARECE: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i', '|': 'i',
 а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ѕ: 's', к: 'k', м: 'm', т: 't', н: 'h', ԁ: 'd', ο: 'o', α: 'a', ι: 'i', κ: 'k', ρ: 'p', τ: 't', υ: 'y', ν: 'v', ı: 'i' };
export const nomePlano = (nome: string) => [...nome.normalize('NFKD').replace(/[\u0300-\u036f\u200b-\u200f\u2060\ufeff]/g, '').toLowerCase()].map(c => PARECE[c] ?? c).join('').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const CARGO = /^(adm|admin|admins|administrador|administradora|administracao|moderador|moderadora|moderacao|suporte|support|staff)$/;
/** Nome que se passa por cargo ou pelo próprio site. "Equipe Rocket" pode; "Equipe Yokira" não. */
export function nomeReservado(nome: string) {
 const plano = nomePlano(nome), palavras = plano.split(' '), junto = palavras.join('');
 return palavras.some(p => CARGO.test(p)) || CARGO.test(junto) || /^(sistema|yokira)$/.test(junto) || (junto.includes('yokira') && /equipe|oficial|official|team|sistema|adm|moder|suporte/.test(junto));
}
/** Também não dá para usar o mesmo nome de quem é da equipe. */
export async function nomeDaEquipe(db: Db, nome: string, usuarioId = '') {
 if (nomeReservado(nome)) return true;
 const plano = nomePlano(nome).replaceAll(' ', '');
 if (!plano) return false;
 const equipe = await db.all<{ nome: string }>(sql`select nome from usuarios where papel in ('administrador','moderador') and id<>${usuarioId} limit 100`);
 return equipe.some(e => nomePlano(e.nome).replaceAll(' ', '') === plano);
}
/** Quem chega por outro serviço traz o nome de lá, que pode ser um e-mail ou imitar a equipe. */
export async function nomeLivre(db: Db, nome: string) {
 return nome.includes('@') || await nomeDaEquipe(db, nome) ? 'Visitante' : nome;
}
