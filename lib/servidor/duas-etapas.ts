import { env } from 'cloudflare:workers';
import { sql } from 'drizzle-orm';
import { daEquipe } from '../areas-equipe';
import { configuracaoAutenticacao, tokenDaSessao } from './autenticacao';
import { lerAreas } from './equipe';
import { equipeAtiva, loteAtomico, type Db, type Usuario } from './permissoes';
import { enviarCorreio, temCorreio } from './senha';
import { lerSite } from './site';
import { ErroApi } from './validacao';

/**
 * Código por e-mail para abrir o painel. Só passa a valer depois que um administrador recebe e confirma um código,
 * para um envio mal configurado não trancar a equipe do lado de fora.
 * Emergência: sem RESEND_API_KEY na Cloudflare, a exigência para, e só quem tem a conta de hospedagem consegue tirá-la.
 */
const MIN = 60_000, VALIDADE = 10 * MIN, CONFIANCA = 24 * 60 * MIN, TENTATIVAS = 5, POR_DIA = 10, CHAVE = 'duas-etapas';
export const ACOES_DUAS_ETAPAS = new Set(['equipe-acesso', 'equipe-codigo', 'equipe-confirmar', 'equipe-duas-etapas']);
const hex = async (t: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), b => b.toString(16).padStart(2, '0')).join('');
const segredo = () => { const s = (env as unknown as { BETTER_AUTH_SECRET?: string }).BETTER_AUTH_SECRET; if (!s) throw new ErroApi('O acesso por e-mail ainda não está configurado.', 503); return s; };
/** A confirmação vale para este navegador, não para a conta inteira. */
async function sessaoDe(request: Request) {
 const cabecalho = request.headers.get('oai-authenticated-user-id');
 const token = cabecalho ? `externa:${cabecalho}` : await tokenDaSessao(request, configuracaoAutenticacao().secret);
 if (!token) throw new ErroApi('Entre com sua conta para continuar.', 401);
 return hex(`sessao:${token}`);
}
export const duasEtapasLigada = async (db: Db) => temCorreio() && (await db.all(sql`select 1 from configuracoes where chave=${CHAVE} and valor='sim'`)).length > 0;
const confirmada = async (db: Db, usuario: Usuario, sessao: string) => (await db.all(sql`select 1 from equipe_confirmadas where sessao=${sessao} and usuario_id=${usuario.id} and expira_em>${Date.now()}`)).length > 0;
/** Barra qualquer ação da equipe enquanto este navegador não confirmou o código. Falha de leitura também barra. */
export async function exigirDuasEtapas(request: Request, db: Db, usuario: Usuario) {
 if (await duasEtapasLigada(db) && !await confirmada(db, usuario, await sessaoDe(request))) throw new ErroApi('Confirme o código enviado ao seu e-mail para usar o painel. Abra a Administração de novo.', 428);
}
async function emailDe(db: Db, usuario: Usuario) {
 const [l] = usuario.id.startsWith('conta:') ? await db.all<{ email: string }>(sql`select email from auth_usuarios where id=${usuario.id.slice(6)}`) : [];
 if (!l?.email) throw new ErroApi('Esta conta não tem e-mail para receber o código.', 409);
 return l.email;
}
const mascarar = (e: string) => { const [a, b = ''] = e.split('@'); return `${a.slice(0, 2)}${'•'.repeat(Math.max(2, Math.min(6, a.length - 2)))}@${b}`; };
async function acesso(request: Request, db: Db, usuario: Usuario) {
 const ligada = await duasEtapasLigada(db);
 return { correio: temCorreio(), ligada, confirmada: temCorreio() ? await confirmada(db, usuario, await sessaoDe(request)) : false, email: await emailDe(db, usuario).then(mascarar, () => '') };
}
async function enviarCodigo(request: Request, db: Db, usuario: Usuario) {
 if (!temCorreio()) throw new ErroApi('O envio por e-mail ainda não está ligado.', 503);
 const email = await emailDe(db, usuario), sessao = await sessaoDe(request), agora = Date.now(), dia = new Date(agora).toISOString().slice(0, 10);
 // Sorteio sem viés: descarta a sobra da divisão.
 let n: number; do n = crypto.getRandomValues(new Uint32Array(1))[0]; while (n >= 4_294_000_000); const codigo = String(n % 1_000_000).padStart(6, '0');
 const [r] = await loteAtomico(db, [sql`insert into equipe_codigos(usuario_id,resumo,sessao,expira_em,tentativas,enviado_em,dia,envios) values(${usuario.id},${await hex(`${segredo()}:${usuario.id}:${codigo}`)},${sessao},${agora + VALIDADE},0,${agora},${dia},1)
  on conflict(usuario_id) do update set resumo=excluded.resumo,sessao=excluded.sessao,expira_em=excluded.expira_em,tentativas=0,enviado_em=excluded.enviado_em,envios=case when equipe_codigos.dia=excluded.dia then equipe_codigos.envios+1 else 1 end,dia=excluded.dia
  where equipe_codigos.enviado_em<${agora - MIN} and (equipe_codigos.dia<>excluded.dia or equipe_codigos.envios<${POR_DIA}) returning usuario_id`,
  sql`delete from equipe_confirmadas where expira_em<${agora}`]);
 if (!r.results?.length) throw new ErroApi('Já enviamos um código. Espere um minuto para pedir outro; o limite é de dez por dia.', 429);
 const nome = (await lerSite(db)).nome;
 try { await enviarCorreio(email, `${codigo} é o seu código do ${nome}`, `Seu código para abrir o painel do ${nome}:\n\n${codigo}\n\nVale por 10 minutos. Se não foi você, troque sua senha: alguém já sabe a atual.`); }
 catch (erro) { console.error('CODIGO-EQUIPE', erro instanceof Error ? erro.message : ''); throw new ErroApi('O e-mail não saiu. Confira a chave e o domínio do remetente no serviço de envio.', 502); }
 return { ok: true, email: mascarar(email) };
}
async function confirmar(request: Request, db: Db, usuario: Usuario, p: Record<string, unknown>) {
 const codigo = typeof p.codigo === 'string' ? p.codigo.replace(/\D/g, '') : '', sessao = await sessaoDe(request), agora = Date.now(), recusa = () => new ErroApi('Código errado ou vencido. Confira ou peça outro.', 400);
 if (codigo.length !== 6) throw new ErroApi('Digite os seis números do código.');
 // A tentativa é contada antes de comparar: pedidos ao mesmo tempo não ganham chances extras.
 const [t] = await loteAtomico(db, [sql`update equipe_codigos set tentativas=tentativas+1 where usuario_id=${usuario.id} and sessao=${sessao} and tentativas<${TENTATIVAS} and expira_em>${agora} returning resumo`]);
 const guardado = (t.results?.[0] as { resumo?: string } | undefined)?.resumo, resumo = await hex(`${segredo()}:${usuario.id}:${codigo}`);
 if (!guardado || guardado !== resumo) throw recusa();
 const [r] = await loteAtomico(db, [sql`insert into equipe_confirmadas(sessao,usuario_id,expira_em) select ${sessao},${usuario.id},${agora + CONFIANCA} where exists(select 1 from equipe_codigos where usuario_id=${usuario.id} and resumo=${resumo} and expira_em>${agora})
  on conflict(sessao) do update set usuario_id=excluded.usuario_id,expira_em=excluded.expira_em returning sessao`, sql`update equipe_codigos set expira_em=0 where usuario_id=${usuario.id} and resumo=${resumo}`]);
 if (!r.results?.length) throw recusa();
 return { ok: true };
}
/** Ligar e desligar pedem um código confirmado neste navegador. */
async function mudar(request: Request, db: Db, usuario: Usuario, p: Record<string, unknown>) {
 if (usuario.papel !== 'administrador') throw new ErroApi('Só um administrador pode fazer isso.', 403);
 if (!temCorreio()) throw new ErroApi('O envio por e-mail ainda não está ligado.', 503);
 if (!await confirmada(db, usuario, await sessaoDe(request))) throw new ErroApi('Confirme um código primeiro.', 428);
 const ligar = p.ligar === true, agora = Date.now();
 const [r] = await loteAtomico(db, [sql`insert into configuracoes(chave,valor,atualizado_em) select ${CHAVE},${ligar ? 'sim' : 'nao'},${agora} where ${equipeAtiva(usuario.id, true)} on conflict(chave) do update set valor=excluded.valor,atualizado_em=excluded.atualizado_em returning chave`,
  sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) select ${crypto.randomUUID()},${usuario.id},'duas-etapas','site','site',${ligar ? 'Verificação em duas etapas ligada.' : 'Verificação em duas etapas desligada.'},${agora} where changes()>0`]);
 if (!r.results?.length) throw new ErroApi('Só um administrador pode fazer isso.', 403);
 return { ok: true, ligada: ligar };
}
export async function atenderDuasEtapas(request: Request, db: Db, usuario: Usuario, acao: string, p: Record<string, unknown> | null) {
 if (!daEquipe({ ...usuario, areas: await lerAreas(db, usuario) }) || usuario.suspenso) throw new ErroApi('Ação desconhecida.');
 if (!p) { if (acao === 'equipe-acesso') return acesso(request, db, usuario); }
 else if (acao === 'equipe-codigo') return enviarCodigo(request, db, usuario);
 else if (acao === 'equipe-confirmar') return confirmar(request, db, usuario, p);
 else if (acao === 'equipe-duas-etapas') return mudar(request, db, usuario, p);
 throw new ErroApi('Ação desconhecida.');
}
