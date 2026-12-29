import { sql, type SQL } from 'drizzle-orm';
import { NOMES_PLANO, VISUAL_YOKIRA, type Plano } from '../planos';
import { visualPerfilPadrao } from '../personalizacao-perfil';
import { avisar, entrar, preparar, type Escrita, type Leitura } from './comunidade-base';
import { podeAgir } from './moderacao';
import { equipeAtiva, loteAtomico, type Db } from './permissoes';
import { ErroApi, identificador, inteiro } from './validacao';

const DIA = 86_400_000;
/** Plano valendo agora: `ate` 0 é sem prazo. O Yokira também vale como apoio. */
const valendo = () => sql`ate is not null and (ate=0 or ate>${Date.now()})`;
export const apoioAtivo = (id: string | SQL): SQL => sql`exists(select 1 from apoiadores where usuario_id=${id} and ${valendo()})`;
export const yokiraAtivo = (id: string | SQL): SQL => sql`exists(select 1 from apoiadores where usuario_id=${id} and plano='yokira' and ${valendo()})`;
/** Para somar a uma consulta: 'apoio', 'yokira' ou nulo. */
export const planoSql = (id: string | SQL): SQL => sql`(select plano from apoiadores where usuario_id=${id} and ${valendo()})`;
export async function planoDe(db: Db, id: string): Promise<Plano | null> { const [l] = await db.all<{ plano: Plano | null }>(sql`select ${planoSql(id)} plano`); return l?.plano || null; }
const planoValido = (v: unknown): Plano => { if (v !== 'apoio' && v !== 'yokira') throw new ErroApi('Escolha um plano da lista.'); return v; };

const AVISO_FIM = 3 * DIA;
/** Avisa uma vez por prazo, nos três últimos dias. Fica na leitura para não depender de tarefa agendada. */
export async function avisarFimDoPlano(db: Db, id: string) {
 const agora = Date.now();
 const [l] = await db.all<{ ate: number; plano: Plano }>(sql`select ate,plano from apoiadores where usuario_id=${id} and ate>${agora} and ate<${agora + AVISO_FIM}`);
 if (l) await loteAtomico(db, [avisar(id, `plano-fim:${l.ate}`, `Seu plano ${NOMES_PLANO[l.plano]} está acabando`, 'Renove para manter seu visual e o site sem anúncios.', '/?p=perfil&plano=1', null)]);
}
const meu: Leitura = async (db, usuario) => {
 const id = entrar(usuario).id, agora = Date.now();
 const [l] = await db.all<{ ate: number | null; desde: number | null; avisouEm: number | null; plano: Plano }>(sql`select ate,desde,avisou_em avisouEm,plano from apoiadores where usuario_id=${id}`);
 const ativo = !!l && l.ate !== null && (l.ate === 0 || l.ate > agora);
 return { ativo, plano: ativo ? l.plano : null, desde: l?.desde || 0, ate: l?.ate || 0, avisou: !!l?.avisouEm, servidorEm: agora };
};
/** "Já paguei": não ativa nada, só coloca a pessoa na fila que a equipe confere. */
const avisei: Escrita = async (db, usuario, p) => {
 const plano = planoValido(p.plano ?? 'apoio');
 await preparar(db, usuario, 10);
 await loteAtomico(db, [sql`insert into apoiadores(usuario_id,avisou_em,avisou_plano) values(${usuario.id},${Date.now()},${plano}) on conflict(usuario_id) do update set avisou_em=excluded.avisou_em,avisou_plano=excluded.avisou_plano`]);
 return { ok: true };
};
/** `dias`: 0 é sem prazo e null tira o plano. No mesmo plano ainda valendo os dias somam; trocar de plano começa um prazo novo. */
const definir: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const alvo = identificador(p.usuarioId), agora = Date.now(), dias = p.dias === null ? null : inteiro(p.dias, 'Prazo', 0, 3660), plano = planoValido(p.plano ?? 'apoio'), nome = NOMES_PLANO[plano];
 // Diferente das punições, aqui o administrador também pode agir sobre a própria conta.
 const pode = sql`${equipeAtiva(usuario.id, true)} and exists(select 1 from usuarios where id=${alvo}) and (${alvo}=${usuario.id} or ${podeAgir(usuario.id, alvo)})`;
 const registro = sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) select ${crypto.randomUUID()},${usuario.id},'apoiador','usuario',${alvo},${dias === null ? 'Plano encerrado.' : dias ? `Plano ${nome} ativado por ${dias} dias.` : `Plano ${nome} ativado sem prazo.`},${agora} where changes()>0`;
 // Quem entra no Yokira já aparece com o visual dele; depois troca como quiser.
 const vestir = plano === 'yokira' ? [sql`update perfis_sociais set visual=json_patch(json_patch(${JSON.stringify(visualPerfilPadrao)},case when json_valid(visual) then visual else '{}' end),${JSON.stringify(VISUAL_YOKIRA)})
  where usuario_id=${alvo} and ${pode} and not ${yokiraAtivo(alvo)}`] : [];
 const resultados = await loteAtomico(db, dias === null ? [sql`delete from apoiadores where usuario_id=${alvo} and ${pode} returning usuario_id`, registro] : [
  ...vestir,
  sql`insert into apoiadores(usuario_id,desde,ate,avisou_em,avisou_plano,autor_id,plano) select ${alvo},${agora},${dias ? agora + dias * DIA : 0},null,null,${usuario.id},${plano} where ${pode}
   on conflict(usuario_id) do update set desde=case when apoiadores.plano=excluded.plano and apoiadores.ate is not null and (apoiadores.ate=0 or apoiadores.ate>${agora}) then coalesce(apoiadores.desde,excluded.desde) else excluded.desde end,
   ate=${dias ? sql`case when apoiadores.plano=excluded.plano then max(coalesce(apoiadores.ate,0),${agora}) else ${agora} end+${dias * DIA}` : 0},avisou_em=null,avisou_plano=null,autor_id=excluded.autor_id,plano=excluded.plano returning usuario_id`,
  registro,
  avisar(alvo, `apoio:${agora}`, plano === 'yokira' ? 'Seu plano Yokira está ativo!' : 'Obrigado por apoiar!', plano === 'yokira' ? 'Sua moldura, seu cartão, seu nome e seu chat acabaram de mudar.' : 'Seu perfil ganhou borda, moldura, tema e selo exclusivos, e o site ficou sem anúncios para você.', '/?p=perfil', null, sql`changes()>0`),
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
 ]);
 if (!r.results?.length) throw new ErroApi('Essa pessoa não está esperando conferência.', 409);
 return { ok: true };
};
export const leiturasEquipe: Record<string, Leitura> = {};
export const escritasEquipe: Record<string, Escrita> = { 'pessoa-apoio': definir, 'pessoa-apoio-recusar': recusar };
export const leituras: Record<string, Leitura> = { 'meu-apoio': meu };
export const escritas: Record<string, Escrita> = { 'apoio-avisar': avisei };
