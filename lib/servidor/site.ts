import { sql } from 'drizzle-orm';
import { PAGINAS, RECURSOS, SECOES, SITE_PADRAO, normalizarSite, problemasDoSite, situacaoDaPagina, type Recurso, type Secao, type SiteConfig } from '../site-config';
import type { Escrita, Leitura } from './comunidade-base';
import { obterAcervo } from './catalogo-administrativo';
import { equipeAtiva, loteAtomico, podeModerar, type Db, type Usuario } from './permissoes';
import { ErroApi } from './validacao';

/** Lança se o banco falhar: quem já tem uma configuração boa continua com ela. */
export async function lerSiteOuFalhar(db: Db): Promise<SiteConfig> {
 const [linha] = await db.all<{ valor: string }>(sql`select valor from configuracoes where chave='site'`);
 let bruto: unknown = null;
 try { bruto = JSON.parse(linha?.valor || 'null'); } catch { console.error('SITE-03'); }
 return bruto ? normalizarSite(bruto) : SITE_PADRAO;
}
/** Sem banco, vale o site de fábrica. */
export const lerSite = (db: Db): Promise<SiteConfig> => lerSiteOuFalhar(db).catch(() => { console.error('SITE-03'); return SITE_PADRAO; });

/** Só arte do site ou imagem que já está em algum título ou editorial. */
export async function conferirImagemAcervo(db: Db, imagens: string[]) {
 const fora = [...new Set(imagens)].filter(i => i && !/^\/arte\/[\w/-]+\.webp$/.test(i));
 if (!fora.length) return;
 const { catalogo, editoriais } = await obterAcervo(db, true), conhecidas = new Set([...catalogo.flatMap(t => [t.poster, t.capa]), ...editoriais.map(e => e.imagem)]);
 if (fora.some(i => !conhecidas.has(i))) throw new ErroApi('Escolha uma imagem do acervo.');
}
const parteDaSecao: Record<Secao, (s: SiteConfig) => unknown> = {
 geral: s => [s.nome, s.descricao, s.cor, s.tema, s.idioma, s.anuncios, s.buscadores], inicio: s => [s.capa, s.inicio], paginas: s => [s.menus, s.ocultas], novidades: s => s.novidades, rodape: s => s.rodape, acesso: s => [s.cadastro, s.manutencao, s.recursos],
};
function resumoDaMudanca(antes: SiteConfig, depois: SiteConfig) {
 const secoes = (Object.keys(SECOES) as Secao[]).filter(k => JSON.stringify(parteDaSecao[k](antes)) !== JSON.stringify(parteDaSecao[k](depois))).map(k => SECOES[k]), extras: string[] = [];
 if (antes.manutencao.ligada !== depois.manutencao.ligada) extras.push(depois.manutencao.ligada ? 'manutenção ligada' : 'manutenção desligada');
 if (antes.cadastro.aberto !== depois.cadastro.aberto) extras.push(depois.cadastro.aberto ? 'cadastros abertos' : 'cadastros fechados');
 for (const r of Object.keys(RECURSOS) as Recurso[]) if (antes.recursos[r] !== depois.recursos[r]) extras.push(`${RECURSOS[r][0]} ${depois.recursos[r] ? 'ligado' : 'desligado'}`);
 return `Mudou: ${[...secoes, ...extras].join(', ') || 'nada além da data'}.`.slice(0, 500);
}
const exigirAdministrador = (u: Usuario) => { if (u.suspenso || u.papel !== 'administrador') throw new ErroApi('Só administradores editam o site.', 403); };

const lerEditor: Leitura = async (db, usuario) => {
 exigirAdministrador(usuario!);
 const [site, [ultima]] = await Promise.all([lerSiteOuFalhar(db), db.all<{ nome: string; em: number; motivo: string }>(sql`select case when instr(u.nome,'@')>0 then 'Administração' else u.nome end nome,r.criado_em em,r.motivo from registros_moderacao r join usuarios u on u.id=r.autor_id where r.acao='editar-site' order by r.criado_em desc limit 1`)]);
 return { site, ultima: ultima || null };
};
const salvar: Escrita = async (db, usuario, p) => {
 exigirAdministrador(usuario);
 if (!p.site || typeof p.site !== 'object' || Array.isArray(p.site) || JSON.stringify(p.site).length > 40_000) throw new ErroApi('Não foi possível ler as mudanças. Atualize a página.');
 const enviado = p.site as SiteConfig, [problema] = problemasDoSite(enviado);
 if (problema) throw new ErroApi(problema.texto);
 const antes = await lerSiteOuFalhar(db), base = Number(p.base);
 const site = normalizarSite(enviado);
 await conferirImagemAcervo(db, site.novidades.abas.map(a => a.imagem));
 site.novidades.versao = p.repetirNovidades === true ? `site-${crypto.randomUUID()}` : antes.novidades.versao;
 site.atualizadoEm = Math.max(Date.now(), antes.atualizadoEm + 1);
 const valor = JSON.stringify({ ...site, conhecidas: Object.keys(PAGINAS) });
 const [r] = await loteAtomico(db, [
  sql`insert into configuracoes(chave,valor,atualizado_em) select 'site',${valor},${site.atualizadoEm} where ${equipeAtiva(usuario.id, true)}
   and coalesce((select atualizado_em from configuracoes where chave='site'),0)=${Number.isSafeInteger(base) ? base : -1}
   on conflict(chave) do update set valor=excluded.valor,atualizado_em=excluded.atualizado_em returning chave`,
  sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) select ${crypto.randomUUID()},${usuario.id},'editar-site','site','configuracao',${resumoDaMudanca(antes, site)},${site.atualizadoEm} where changes()>0`,
 ]);
 if (!r.results.length) {
  const [ativo] = await db.all(sql`select 1 where ${equipeAtiva(usuario.id, true)}`);
  throw ativo ? new ErroApi('Outra pessoa salvou o site antes de você. Atualize para ver.', 409) : new ErroApi('Só administradores editam o site.', 403);
 }
 return { ok: true, site };
};

/** Continuam valendo com o site em manutenção: sair, apagar a conta e fechar avisos. */
const SEMPRE = new Set(['excluir-conta', 'sair-de-todos', 'novidades-ver', 'comunicado-ver', 'notificacoes-ver', 'marcos-ver', 'registrar-falha']);
const RECURSO_DA_ESCRITA: Record<string, Recurso> = { 'chat-global-enviar': 'chat', 'chat-digitando': 'chat', 'comentar-episodio': 'comentarios', clube: 'clubes', recado: 'mural', reagir: 'mural', jogo: 'jogos' };
const PAGINA_DA_ESCRITA: Record<string, string> = { ...Object.fromEntries(Object.entries(PAGINAS).flatMap(([id, p]) => p.recurso ? [[p.recurso, id]] : [])), tierlist: 'tier', playlist: 'colecoes', 'missao-resgatar': 'descobrir', 'desafio-resgatar': 'descobrir', 'lista-importar': 'listas', 'bolao-palpite': 'descobrir', responder: 'forum' };
const PAGINA_DO_TIPO: Record<string, string> = { forum: 'forum', lista: 'listas', editorial: 'editorial' };
const RECURSO_DA_LEITURA: Record<string, Recurso> = { 'chat-global': 'chat', 'comentarios-episodio': 'comentarios', clubes: 'clubes', clube: 'clubes', salas: 'salas', sala: 'salas' };
const fechado = () => new ErroApi('Esta parte está fechada por enquanto.', 403);
function recursoAberto(site: SiteConfig, recurso: Recurso) { return site.recursos[recurso] && (!PAGINA_DA_ESCRITA[recurso] || situacaoDaPagina(site, PAGINA_DA_ESCRITA[recurso]) === 'aberta'); }
/** Confere toda escrita de quem não é da equipe: manutenção, recursos desligados e páginas escondidas. */
export async function conferirSite(db: Db, usuario: Usuario | null, acao: string, dados: Record<string, unknown> = {}): Promise<void> {
 if (SEMPRE.has(acao) || (usuario && podeModerar(usuario))) return;
 const site = await lerSite(db);
 if (site.manutencao.ligada) throw new ErroApi(site.manutencao.mensagem, 503);
 const recurso = Object.hasOwn(RECURSO_DA_ESCRITA, acao) ? RECURSO_DA_ESCRITA[acao] : acao.startsWith('sala-') && acao !== 'sala-sair' ? 'salas' : null;
 if (recurso && !recursoAberto(site, recurso)) throw fechado();
 const pagina = acao === 'publicar' ? PAGINA_DO_TIPO[String(dados.tipo).trim()] : Object.hasOwn(PAGINA_DA_ESCRITA, acao) && !recurso ? PAGINA_DA_ESCRITA[acao] : null;
 if (pagina && situacaoDaPagina(site, pagina) !== 'aberta') throw fechado();
}
/** Só consulta o banco quando a leitura é de um recurso que pode estar desligado. */
export async function conferirLeitura(db: Db, quem: () => Promise<Usuario | null>, acao: string): Promise<void> {
 if (!Object.hasOwn(RECURSO_DA_LEITURA, acao)) return;
 const site = await lerSite(db);
 if (recursoAberto(site, RECURSO_DA_LEITURA[acao]) && !site.manutencao.ligada) return;
 const usuario = await quem();
 if (usuario && podeModerar(usuario)) return;
 if (site.manutencao.ligada) throw new ErroApi(site.manutencao.mensagem, 503);
 throw fechado();
}
export async function cadastroAberto(db: Db) { const s = await lerSite(db); return s.cadastro.aberto && !s.manutencao.ligada; }
export async function conferirCadastro(db: Db) { if (!await cadastroAberto(db)) throw new ErroApi('Novos cadastros estão fechados no momento.', 403); }

const novidades: Leitura = async (db, usuario) => {
 if (!usuario) return { vista: false };
 const { novidades: n } = await lerSite(db);
 return { vista: (await db.all(sql`select 1 from novidades_vistas where usuario_id=${usuario.id} and versao=${n.versao}`)).length > 0 };
};
const verNovidades: Escrita = async (db, usuario) => {
 const { novidades: n } = await lerSite(db);
 await loteAtomico(db, [sql`insert or ignore into novidades_vistas(usuario_id,versao,visto_em) select ${usuario.id},${n.versao},${Date.now()} where exists(select 1 from usuarios where id=${usuario.id} and suspenso=0)`]);
 return { ok: true };
};
/** Ações da equipe. Quem não é da equipe recebe a mesma resposta de uma ação que não existe. */
export const leiturasEquipe: Record<string, Leitura> = { 'site-editor': lerEditor };
export const escritasEquipe: Record<string, Escrita> = { 'site-salvar': salvar };
/** Ações abertas a visitantes ou membros. */
export const leituras: Record<string, Leitura> = { novidades };
export const escritas: Record<string, Escrita> = { 'novidades-ver': verNovidades };
