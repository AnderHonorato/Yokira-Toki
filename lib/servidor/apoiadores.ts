import { sql, type SQL } from 'drizzle-orm';
import { NOMES_PLANO, VISUAL_YOKIRA, type EstadoPagamento, type Plano } from '../planos';
import { visualPerfilPadrao } from '../personalizacao-perfil';
import { avisar, entrar, preparar, type Escrita, type Leitura } from './comunidade-base';
import { podeAgir } from './moderacao';
import { equipeAtiva, loteAtomico, type Db } from './permissoes';
import { avisarAdministradores } from './equipe';
import { codigoPedido } from '../pix';
import { ErroApi, identificador, inteiro } from './validacao';

const DIA = 86_400_000;
/** Plano valendo agora: `ate` 0 é sem prazo. `depois` são os dias de Apoiador guardados, que começam quando o Yokira acaba (-1: sem prazo). */
export const valendo = () => sql`ate is not null and (ate=0 or depois=-1 or ate+depois>${Date.now()})`;
export const apoioAtivo = (id: string | SQL): SQL => sql`exists(select 1 from apoiadores where usuario_id=${id} and ${valendo()})`;
export const yokiraAtivo = (id: string | SQL): SQL => sql`exists(select 1 from apoiadores where usuario_id=${id} and plano='yokira' and ate is not null and (ate=0 or ate>${Date.now()}))`;
/** Para somar a uma consulta: 'apoio', 'yokira' ou nulo. */
export const planoSql = (id: string | SQL): SQL => sql`(select case when ate=0 or ate>${Date.now()} then plano else 'apoio' end from apoiadores where usuario_id=${id} and ${valendo()})`;
export async function planoDe(db: Db, id: string): Promise<Plano | null> { const [l] = await db.all<{ plano: Plano | null }>(sql`select ${planoSql(id)} plano`); return l?.plano || null; }
const planoValido = (v: unknown): Plano => { if (v !== 'apoio' && v !== 'yokira') throw new ErroApi('Escolha um plano da lista.'); return v; };

const AVISO_FIM = 3 * DIA, RENOVAR = 30 * DIA;
type Linha = { ate: number | null; depois: number; plano: Plano; desde: number | null; avisouEm: number | null };
const lerLinha = async (db: Db, id: string) => (await db.all<Linha>(sql`select ate,depois,plano,desde,avisou_em avisouEm from apoiadores where usuario_id=${id}`))[0];
/** O que vale neste instante, já virando para os dias guardados quando o Yokira termina. */
function agoraVale(l: Linha | undefined, agora: number): { plano: Plano; ate: number; depois: number } | null {
 if (!l || l.ate === null) return null;
 if (l.ate === 0 || l.ate > agora) return { plano: l.plano, ate: l.ate, depois: l.depois };
 return l.depois === -1 ? { plano: 'apoio', ate: 0, depois: 0 } : l.ate + l.depois > agora ? { plano: 'apoio', ate: l.ate + l.depois, depois: 0 } : null;
}
/** Avisa uma vez por prazo: nos três últimos dias e depois que acaba. Fica na leitura para não depender de tarefa agendada. */
export async function avisarFimDoPlano(db: Db, id: string): Promise<Plano | null> {
 const agora = Date.now(), l = await lerLinha(db, id), vale = agoraVale(l, agora);
 if (vale) {
  if (vale.ate && vale.ate < agora + AVISO_FIM) await loteAtomico(db, [avisar(id, `plano-fim:${vale.ate}`, `Seu plano ${NOMES_PLANO[vale.plano]} está acabando`, vale.depois ? 'Depois dele começam os seus dias de Apoiador.' : 'Renove para manter seu visual e o site sem anúncios.', '/?p=perfil&plano=1', null)]);
  return vale.plano;
 }
 const fim = l?.ate ? l.ate + l.depois : 0;
 if (fim > agora - RENOVAR) await loteAtomico(db, [avisar(id, `plano-acabou:${fim}`, 'Seu plano acabou', 'Seu visual está guardado. Renove para usar de novo.', '/?p=perfil&plano=1', null)]);
 return null;
}
const meu: Leitura = async (db, usuario) => {
 const id = entrar(usuario).id, agora = Date.now(), l = await lerLinha(db, id), vale = agoraVale(l, agora), fim = l?.ate ? l.ate + l.depois : 0;
 const [p] = await db.all<{ plano: Plano; estado: EstadoPagamento; criadoEm: number; conferindoEm: number | null; resolvidoEm: number | null }>(sql`select plano,estado,criado_em criadoEm,conferindo_em conferindoEm,resolvido_em resolvidoEm
  from pagamentos where usuario_id=${id} and (resolvido_em is null or resolvido_em>${agora - RENOVAR}) order by criado_em desc limit 1`);
 const [codigoYokira, codigoApoio] = await Promise.all([codigoPedido(id, 'yokira'), codigoPedido(id, 'apoio')]);
 return { codigos: { yokira: codigoYokira, apoio: codigoApoio }, ativo: !!vale, plano: vale?.plano || null, desde: l?.desde || 0, ate: vale?.ate || 0, depois: vale?.depois || 0, acabouEm: !vale && fim > agora - RENOVAR ? fim : 0, avisou: !!l?.avisouEm, servidorEm: agora,
  pagamento: p || (l?.avisouEm ? { plano: l.plano, estado: 'enviado', criadoEm: l.avisouEm, conferindoEm: null, resolvidoEm: null } : null) };
};
const ABERTO = sql`estado in ('enviado','conferindo')`;
/** A equipe abriu a ficha: quem pagou vê que alguém já está olhando. */
export const marcarConferindo = (id: string) => sql`update pagamentos set estado='conferindo',conferindo_em=${Date.now()} where usuario_id=${id} and estado='enviado'`;
/** "Já paguei": não ativa nada, só coloca a pessoa na fila que a equipe confere. */
const avisei: Escrita = async (db, usuario, p) => {
 const plano = planoValido(p.plano ?? 'apoio');
 await preparar(db, usuario, 10);
 const agora = Date.now();
 await loteAtomico(db, [
  sql`insert into apoiadores(usuario_id,avisou_em,avisou_plano) values(${usuario.id},${agora},${plano}) on conflict(usuario_id) do update set avisou_em=excluded.avisou_em,avisou_plano=excluded.avisou_plano`,
  sql`update pagamentos set plano=${plano} where usuario_id=${usuario.id} and ${ABERTO}`,
  sql`insert into pagamentos(id,usuario_id,plano,estado,criado_em) select ${crypto.randomUUID()},${usuario.id},${plano},'enviado',${agora} where not exists(select 1 from pagamentos where usuario_id=${usuario.id} and ${ABERTO})`,
  // Um aviso por dia para cada pessoa: insistir no botão não enche o sino.
  avisarAdministradores(`pagou:${usuario.id}:${new Date(agora - 10_800_000).toISOString().slice(0, 10)}`, 'Pagamento esperando', `diz que pagou o plano ${NOMES_PLANO[plano]}.`, '/?p=admin&s=caixa', usuario.id),
 ]);
 return { ok: true };
};
/** `dias`: 0 é sem prazo e null tira o plano. No mesmo plano os dias somam. Entre planos nada se perde: o Yokira vale primeiro e os dias de Apoiador ficam guardados para depois dele. */
const definir: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const alvo = identificador(p.usuarioId), agora = Date.now(), dias = p.dias === null ? null : inteiro(p.dias, 'Prazo', 0, 3660), plano = planoValido(p.plano ?? 'apoio'), nome = NOMES_PLANO[plano], valor = p.valor === undefined || p.valor === null ? null : inteiro(p.valor, 'Valor recebido', 0, 10_000_000);
 // Diferente das punições, aqui o administrador também pode agir sobre a própria conta.
 const pode = sql`${equipeAtiva(usuario.id, true)} and exists(select 1 from usuarios where id=${alvo}) and (${alvo}=${usuario.id} or ${podeAgir(usuario.id, alvo)})`;
 const registro = sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) select ${crypto.randomUUID()},${usuario.id},'apoiador','usuario',${alvo},${dias === null ? 'Plano encerrado.' : dias ? `Plano ${nome} ativado por ${dias} dias.` : `Plano ${nome} ativado sem prazo.`},${agora} where changes()>0`;
 const l = await lerLinha(db, alvo), vale = agoraVale(l, agora), prazo = (dias || 0) * DIA;
 if (dias !== null && plano === 'apoio' && vale?.plano === 'yokira' && !vale.ate) throw new ErroApi('Essa pessoa já tem o Yokira sem prazo. Tire o plano antes de trocar.', 409);
 const guarda = plano === 'apoio' && vale?.plano === 'yokira';
 const novo = guarda ? { plano: 'yokira' as Plano, ate: vale.ate, depois: !dias || vale.depois === -1 ? -1 : vale.depois + prazo }
  : { plano, ate: dias ? (vale?.plano === plano ? Math.max(vale.ate, agora) : agora) + prazo : 0, depois: plano === 'apoio' ? 0 : vale?.plano === 'apoio' ? (vale.ate ? vale.ate - agora : -1) : vale?.depois || 0 };
 // Se outra pessoa da equipe mexeu no plano entre a leitura e a escrita, nada é gravado por cima.
 const igual = l ? sql`exists(select 1 from apoiadores where usuario_id=${alvo} and ate is ${l.ate} and depois=${l.depois})` : sql`not exists(select 1 from apoiadores where usuario_id=${alvo})`;
 // Quem entra no Yokira já aparece com o visual dele; depois troca como quiser.
 const vestir = plano === 'yokira' ? [sql`update perfis_sociais set visual=json_patch(json_patch(${JSON.stringify(visualPerfilPadrao)},case when json_valid(visual) then visual else '{}' end),${JSON.stringify(VISUAL_YOKIRA)})
  where usuario_id=${alvo} and ${pode} and ${igual} and not ${yokiraAtivo(alvo)}`] : [];
 const resultados = await loteAtomico(db, dias === null ? [sql`delete from apoiadores where usuario_id=${alvo} and ${pode} returning usuario_id`, registro] : [
  ...vestir,
  sql`insert into apoiadores(usuario_id,desde,ate,depois,avisou_em,avisou_plano,autor_id,plano) select ${alvo},${agora},${novo.ate},${novo.depois},null,null,${usuario.id},${novo.plano} where ${pode} and ${igual}
   on conflict(usuario_id) do update set desde=${vale?.plano === novo.plano ? sql`coalesce(apoiadores.desde,excluded.desde)` : sql`excluded.desde`},
   ate=excluded.ate,depois=excluded.depois,avisou_em=null,avisou_plano=null,autor_id=excluded.autor_id,plano=excluded.plano returning usuario_id`,
  registro,
  avisar(alvo, `apoio:${agora}`, guarda ? 'Seus dias de Apoiador estão guardados' : plano === 'yokira' ? 'Seu plano Yokira está ativo!' : 'Obrigado por apoiar!', guarda ? 'Eles começam quando o seu plano Yokira terminar.' : plano === 'yokira' ? 'Sua moldura, seu cartão, seu nome e seu chat acabaram de mudar.' : 'Seu perfil ganhou borda, moldura, tema e selo exclusivos, e o site ficou sem anúncios para você.', '/?p=perfil', null, sql`changes()>0`),
  sql`insert into pagamentos(id,usuario_id,plano,estado,criado_em) select ${crypto.randomUUID()},${alvo},${plano},'enviado',${agora} where exists(select 1 from apoiadores where usuario_id=${alvo} and autor_id=${usuario.id} and ate=${novo.ate} and depois=${novo.depois})
   and not exists(select 1 from pagamentos where usuario_id=${alvo} and ${ABERTO})`,
  sql`update pagamentos set estado='ativado',valor=${valor},plano=${plano},dias=${dias},autor_id=${usuario.id},resolvido_em=${agora} where usuario_id=${alvo} and ${ABERTO} and exists(select 1 from apoiadores where usuario_id=${alvo} and autor_id=${usuario.id} and ate=${novo.ate} and depois=${novo.depois})`,
 ]);
 if (!resultados[dias === null ? 0 : vestir.length].results?.length) throw new ErroApi(dias === null ? 'Essa pessoa não tem plano para tirar.' : 'Você não pode fazer isso com esta pessoa.', dias === null ? 409 : 403);
 return { ok: true };
};
/** Pagamento não encontrado: sai da fila sem tocar no plano que ainda vale. */
const recusar: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const alvo = identificador(p.usuarioId), agora = Date.now(), pode = sql`${equipeAtiva(usuario.id, true)} and (${alvo}=${usuario.id} or ${podeAgir(usuario.id, alvo)})`;
 const [r] = await loteAtomico(db, [
  sql`update apoiadores set avisou_em=null,avisou_plano=null where usuario_id=${alvo} and avisou_em is not null and ${pode} returning usuario_id`,
  sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) select ${crypto.randomUUID()},${usuario.id},'apoiador','usuario',${alvo},'Pagamento não encontrado.',${agora} where changes()>0`,
  avisar(alvo, `apoio-recusado:${agora}`, 'Não encontramos seu pagamento', 'Confira o comprovante e avise de novo. Se você já tinha um plano, ele continua valendo.', '/?p=perfil&plano=1', null, sql`changes()>0`),
  sql`delete from apoiadores where usuario_id=${alvo} and ate is null and avisou_em is null and ${pode}`,
  sql`update pagamentos set estado='recusado',autor_id=${usuario.id},resolvido_em=${agora} where usuario_id=${alvo} and ${ABERTO} and ${pode}`,
 ]);
 if (!r.results?.length) throw new ErroApi('Essa pessoa não está esperando conferência.', 409);
 return { ok: true };
};
export const leiturasEquipe: Record<string, Leitura> = {};
export const escritasEquipe: Record<string, Escrita> = { 'pessoa-apoio': definir, 'pessoa-apoio-recusar': recusar };
export const leituras: Record<string, Leitura> = { 'meu-apoio': meu };
export const escritas: Record<string, Escrita> = { 'apoio-avisar': avisei };
