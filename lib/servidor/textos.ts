import { sql } from 'drizzle-orm';
import { exigirVoz } from './chat-regras';
import type { Escrita, Leitura } from './comunidade-base';
import { acertarXp } from './moderacao';
import { exigirAtivo, loteAtomico } from './permissoes';
import { limitarSocial } from './social-base';
import { ErroApi, identificador, inteiro, texto } from './validacao';
import { publicacoes } from './yokira';

const alvoDe = (valor: unknown) => { if (valor !== 'publicacao' && valor !== 'resposta') throw new ErroApi('Escolha o que mudar.'); return valor; };
/** Só quem escreveu edita. Votação que já tem voto não troca de título, para ninguém votar em uma coisa e virar outra. */
const editar: Escrita = async (db, usuario, p) => {
 exigirAtivo(usuario); await limitarSocial(db, usuario, 20);
 const alvo = alvoDe(p.alvo), id = identificador(p.id), post = alvo === 'publicacao', corpo = texto(p.corpo, post ? 'Conteúdo' : 'Resposta', post ? 3 : 1, post ? 10000 : 4000), spoiler = p.spoiler === true ? 1 : 0;
 const titulo = post ? texto(p.titulo, 'Título', 3, 160) : '';
 await exigirVoz(db, usuario, `${titulo} ${corpo}`);
 const [r] = await loteAtomico(db, [post
  ? sql`update publicacoes set titulo=case when exists(select 1 from votos where publicacao_id=${id}) then titulo else ${titulo} end,corpo=${corpo},spoiler=${spoiler},editado_em=${Date.now()} where id=${id} and autor_id=${usuario.id} and oculto=0 returning titulo`
  : sql`update respostas set corpo=${corpo},spoiler=${spoiler},editado_em=${Date.now()} where id=${id} and autor_id=${usuario.id} and oculto=0 returning id`]);
 if (!r.results.length) throw new ErroApi('Isso já não está disponível.', 404);
 return { ok: true };
};
/** Apagar devolve o XP que o texto rendeu. Se há denúncia esperando, sai do site mas fica para a equipe analisar. */
const apagar: Escrita = async (db, usuario, p) => {
 exigirAtivo(usuario); await limitarSocial(db, usuario, 20);
 const alvo = alvoDe(p.alvo), id = identificador(p.id), post = alvo === 'publicacao', tabela = sql.raw(post ? 'publicacoes' : 'respostas'), meu = sql`m.id=${id} and m.autor_id=${usuario.id} and m.oculto=0`;
 const [existe] = await db.all<{ denuncia: number }>(sql`select exists(select 1 from denuncias where resolvida=0 and (alvo_id=${id} ${post ? sql`or alvo_id in (select id from respostas where publicacao_id=${id})` : sql``})) denuncia from ${tabela} m where ${meu}`);
 if (!existe) throw new ErroApi('Isso já não está disponível.', 404);
 const devolver = acertarXp(tabela, meu, true);
 if (existe.denuncia) await loteAtomico(db, [devolver, sql`update ${tabela} as m set oculto=1 where ${meu}`]);
 else await loteAtomico(db, [devolver, ...(post ? [sql`delete from votos where publicacao_id=${id}`, sql`delete from opcoes where publicacao_id=${id}`, sql`delete from respostas where publicacao_id=${id}`] : []),
  sql`delete from ${tabela} where id=${id} and autor_id=${usuario.id}`]);
 return { ok: true };
};
const TIPOS = ['forum', 'lista', 'editorial'];
const forum: Leitura = async (db, usuario, q) => {
 const tipo = q.get('tipo') || 'forum', antes = inteiro(Number(q.get('antes')), 'Ponto', 1, Number.MAX_SAFE_INTEGER);
 if (!TIPOS.includes(tipo)) throw new ErroApi('Lista inválida.');
 const lista = await publicacoes(db, usuario?.id || '', undefined, { tipo, antes, limite: 21 });
 return { publicacoes: lista.slice(0, 20), mais: lista.length > 20 };
};
export const leituras: Record<string, Leitura> = { forum };
export const escritas: Record<string, Escrita> = { 'texto-editar': editar, 'texto-apagar': apagar };
