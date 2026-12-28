import { sql, type SQL } from 'drizzle-orm';
import { avisar, entrar, preparar, type Escrita, type Leitura } from './comunidade-base';
import { podeAgir } from './moderacao';
import { equipeAtiva, loteAtomico, type Db } from './permissoes';
import { ErroApi, identificador, inteiro } from './validacao';

const DIA = 86_400_000;
/** Apoio valendo agora: `ate` 0 é sem prazo. */
export const apoioAtivo = (id: string | SQL): SQL => sql`exists(select 1 from apoiadores where usuario_id=${id} and ate is not null and (ate=0 or ate>${Date.now()}))`;
export async function ehApoiador(db: Db, id: string) { const [l] = await db.all<{ ok: number }>(sql`select ${apoioAtivo(id)} ok`); return !!l?.ok; }

const meu: Leitura = async (db, usuario) => {
 const [l] = await db.all<{ ate: number | null; avisouEm: number | null }>(sql`select ate,avisou_em avisouEm from apoiadores where usuario_id=${entrar(usuario).id}`);
 return { ativo: !!l && l.ate !== null && (l.ate === 0 || l.ate > Date.now()), ate: l?.ate || 0, avisou: !!l?.avisouEm };
};
/** "Já apoiei": não ativa nada, só coloca a pessoa na fila que a equipe confere. */
const avisei: Escrita = async (db, usuario) => {
 await preparar(db, usuario, 10);
 await loteAtomico(db, [sql`insert into apoiadores(usuario_id,avisou_em) values(${usuario.id},${Date.now()}) on conflict(usuario_id) do update set avisou_em=excluded.avisou_em`]);
 return { ok: true };
};
/** `dias`: 0 é sem prazo e null tira o apoio. Com apoio valendo, os dias somam. */
const definir: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const alvo = identificador(p.usuarioId), agora = Date.now(), dias = p.dias === null ? null : inteiro(p.dias, 'Prazo', 0, 3660);
 // Diferente das punições, aqui o administrador também pode agir sobre a própria conta.
 const pode = sql`${equipeAtiva(usuario.id, true)} and exists(select 1 from usuarios where id=${alvo}) and (${alvo}=${usuario.id} or ${podeAgir(usuario.id, alvo)})`;
 const registro = sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) select ${crypto.randomUUID()},${usuario.id},'apoiador','usuario',${alvo},${dias === null ? 'Apoio encerrado.' : dias ? `Apoio ativado por ${dias} dias.` : 'Apoio ativado sem prazo.'},${agora} where changes()>0`;
 const [r] = await loteAtomico(db, dias === null ? [sql`delete from apoiadores where usuario_id=${alvo} and ${pode} returning usuario_id`, registro] : [
  sql`insert into apoiadores(usuario_id,desde,ate,avisou_em,autor_id) select ${alvo},${agora},${dias ? agora + dias * DIA : 0},null,${usuario.id} where ${pode}
   on conflict(usuario_id) do update set desde=coalesce(apoiadores.desde,excluded.desde),ate=${dias ? sql`max(coalesce(apoiadores.ate,0),${agora})+${dias * DIA}` : 0},avisou_em=null,autor_id=excluded.autor_id returning usuario_id`,
  registro,
  avisar(alvo, `apoio:${agora}`, 'Obrigado por apoiar!', 'Seu perfil ganhou borda, moldura, tema e selo exclusivos, e o site ficou sem anúncios para você.', '/?p=perfil', null, sql`changes()>0`),
 ]);
 if (!r.results?.length) throw new ErroApi(dias === null ? 'Essa pessoa não tem apoio para tirar.' : 'Você não pode fazer isso com esta pessoa.', dias === null ? 409 : 403);
 return { ok: true };
};
export const leiturasEquipe: Record<string, Leitura> = {};
export const escritasEquipe: Record<string, Escrita> = { 'pessoa-apoio': definir };
export const leituras: Record<string, Leitura> = { 'meu-apoio': meu };
export const escritas: Record<string, Escrita> = { 'apoio-avisar': avisei };
