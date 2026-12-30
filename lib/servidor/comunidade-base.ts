import { sql, type SQL } from 'drizzle-orm';
import { autorPermitido, loteAtomico, podeModerar, type Db, type Usuario } from './permissoes';
import { bordaSql, comBorda } from './borda';
import { garantirPerfil, limitarSocial } from './social-base';
import { ErroApi, identificador, texto } from './validacao';
import { obterAcervo } from './catalogo-administrativo';
import { origemNotificacao } from '../notificacoes';

export type Dados = Record<string, unknown>;
export type Leitura = (db: Db, usuario: Usuario | null, busca: URLSearchParams) => Promise<unknown>;
export type Escrita = (db: Db, usuario: Usuario, dados: Dados) => Promise<unknown>;
export const DIA = 86_400_000;
export type Autor = { id: string; nome: string; handle: string; avatar: string; nivel: number; moldura?: string; progresso?: number; premium?: boolean };
/** Pessoa em JSON; `u` precisa ser o alias de usuarios na consulta. */
export const autorSql = sql`json_object('id',u.id,'nome',case when instr(u.nome,'@')>0 then 'Membro Yokira' else u.nome end,
 'handle',coalesce((select handle from perfis_sociais where usuario_id=u.id),''),'avatar',coalesce((select avatar from perfis_sociais where usuario_id=u.id),''),
 'nivel',cast(max(0,u.xp)/100 as integer)+1,'borda',${bordaSql(sql`u.id`)}) as autor`;
export const comAutor = <T extends { autor: string }>(l: T) => ({ ...l, autor: comBorda(JSON.parse(l.autor) as Autor & { borda?: unknown }) as Autor });
export const visivelPara = (id: string): SQL => sql`u.suspenso=0 and not exists(select 1 from bloqueios_sociais b where
 (b.autor_id=${id} and b.alvo_id=u.id) or (b.autor_id=u.id and b.alvo_id=${id}))`;
export function entrar(usuario: Usuario | null): Usuario {
 if (!usuario) throw new ErroApi('Entre com sua conta para continuar.', 401);
 return usuario;
}
/** Toda escrita nova passa por aqui: conta ativa, ritmo por minuto e perfil criado. */
export async function preparar(db: Db, usuario: Usuario, max = 40) { await limitarSocial(db, usuario, max); await garantirPerfil(db, usuario); }
export async function tituloValido(db: Db, valor: unknown) {
 const id = identificador(valor), titulo = (await obterAcervo(db)).catalogo.find(t => t.id === id && !t.oculto);
 if (!titulo) throw new ErroApi('Título não encontrado.', 404);
 return titulo;
}
export function textoPublico(valor: unknown, nome: string, max: number) {
 const limpo = texto(valor, nome, 1, max);
 if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(limpo)) throw new ErroApi('Não publique e-mails.');
 return limpo;
}
/** Aviso no sino. O evento é único por pessoa: repetir a ação não repete o aviso. */
export function avisar(para: string | SQL, evento: string, titulo: string, descricao: string, destino: string, autor: string | null, condicao: SQL = sql`1=1`) {
 return sql`insert or ignore into avisos(id,usuario_id,evento,titulo,descricao,destino,autor_id,criado_em)
  select lower(hex(randomblob(16))),${para},${evento},${titulo},${descricao},${origemNotificacao(destino).caminho},${autor},${Date.now()} where ${condicao}`;
}
/** Apaga conteúdo do próprio autor, do dono do espaço ou pela moderação (que fica registrada). */
export async function apagar(db: Db, usuario: Usuario, tabela: 'recados' | 'clube_mensagens' | 'comentarios_episodio', valor: unknown) {
 const id = identificador(valor), t = sql.raw(tabela), moderador = podeModerar(usuario) ? 1 : 0;
 const [r] = await loteAtomico(db, [
  sql`delete from ${t} where id=${id} and (autor_id=${usuario.id} or (${moderador}=1 and autor_id in (${autorPermitido(usuario.id)})) ${tabela === 'recados' ? sql`or alvo_id=${usuario.id}` : sql``}) returning autor_id autorId`,
 ]);
 const [linha] = (r.results || []) as { autorId: string }[];
 if (!linha) throw new ErroApi('Isso já não está disponível.', 404);
 if (tabela === 'comentarios_episodio') await loteAtomico(db, [sql`delete from comentarios_episodio where resposta_id=${id}`]);
 if (moderador && linha.autorId !== usuario.id) await loteAtomico(db, [sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em)
  values(${crypto.randomUUID()},${usuario.id},'apagar',${tabela},${id},'Removido pela moderação',${Date.now()})`]);
 return { ok: true };
}
