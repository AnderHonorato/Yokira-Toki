import { sql } from 'drizzle-orm';
import type { Escrita, Leitura } from './comunidade-base';
import { gravarConfiguracao, lerConfiguracao } from './configuracoes';
import { loteAtomico, type Db, type Usuario } from './permissoes';
import { ErroApi, inteiro, texto } from './validacao';

/** Conversas privadas, sessões, senhas e contadores ficam fora: não servem para restaurar o site e não devem circular num arquivo. */
const FORA = ['auth_sessoes', 'auth_credenciais', 'auth_verificacoes', 'auth_limites', 'auth_tentativas', 'links_senha', 'equipe_codigos', 'equipe_confirmadas', 'limites', 'chat_digitando', 'paginas_prontas', 'falhas_site', 'd1_migrations', 'mensagens_privadas', 'aparelhos_aviso', 'presenca_viva', 'edicoes_abertas'];
const PESADAS = new Set(['chat_imagens', 'imagem_partes', 'midia', 'perfis_sociais', 'banners']);
export const DIAS_COPIA = 7;
function dono(usuario: Usuario | null) { if (usuario?.papel !== 'administrador' || usuario.suspenso) throw new ErroApi('Só um administrador pode copiar o site.', 403); }
const tabelas = async (db: Db) => (await db.all<{ name: string }>(sql`select name from sqlite_master where type='table' and name not like 'sqlite!_%' escape '!' and name not like '!_%' escape '!' order by name`)).map(t => t.name).filter(n => !FORA.includes(n));
export const ultimaCopia = (db: Db) => lerConfiguracao<{ em: number }>(db, 'ultima-copia', { em: 0 });
const lerTabelas: Leitura = async (db, usuario) => { dono(usuario); return { tabelas: await tabelas(db), ultima: (await ultimaCopia(db)).em }; };
/** Um pedaço por vez, para caber no tempo de um pedido. */
const lerParte: Leitura = async (db, usuario, q) => {
 dono(usuario);
 const tabela = texto(q.get('tabela'), 'Parte', 1, 60), apos = inteiro(Number(q.get('apos') || 0), 'Ponto', 0, Number.MAX_SAFE_INTEGER);
 if (!(await tabelas(db)).includes(tabela)) throw new ErroApi('Essa parte não existe.', 404);
 const limite = PESADAS.has(tabela) ? 10 : 250;
 const linhas = await db.all<Record<string, unknown>>(sql`select rowid _ponto,* from ${sql.raw(`"${tabela}"`)} where rowid>${apos} order by rowid limit ${limite}`);
 const ultimo = linhas.length === limite ? Number(linhas[limite - 1]._ponto) : null;
 return { linhas: linhas.map(({ _ponto, ...l }) => { void _ponto; return l; }), proximo: ultimo };
};
const registrar: Escrita = async (db, usuario) => { dono(usuario); await loteAtomico(db, [gravarConfiguracao('ultima-copia', { em: Date.now() })]); return { ok: true }; };
export const leiturasEquipe: Record<string, Leitura> = { 'copia-tabelas': lerTabelas, 'copia-parte': lerParte };
export const escritasEquipe: Record<string, Escrita> = { 'copia-registrar': registrar };
export const leituras: Record<string, Leitura> = {};
export const escritas: Record<string, Escrita> = {};
