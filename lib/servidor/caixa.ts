import { sql } from 'drizzle-orm';
import { codigoPedido } from '../pix';
import { NOMES_PLANO, type Plano } from '../planos';
import { valendo } from './apoiadores';
import { avisar, DIA, preparar, type Escrita, type Leitura } from './comunidade-base';
import { equipeAtiva, loteAtomico, type Usuario } from './permissoes';
import { ErroApi, identificador, inteiro } from './validacao';

function dono(u: Usuario | null) { if (!u || u.suspenso || u.papel !== 'administrador') throw new ErroApi('Só administradores veem o caixa.', 403); }
const nome = sql`case when instr(u.nome,'@')>0 then 'Membro Yokira' else u.nome end`;
/** Dia 1 do mês, no horário de Brasília. */
export function limitesDoMes(mes: string) {
 if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(mes)) throw new ErroApi('Mês inválido.');
 const [a, m] = mes.split('-').map(Number); return [Date.UTC(a, m - 1, 1, 3), Date.UTC(a, m, 1, 3)] as const;
}
const caixa: Leitura = async (db, usuario, q) => {
 dono(usuario);
 const agora = Date.now(), mes = q.get('mes') || new Date(agora - 3 * 3_600_000).toISOString().slice(0, 7), [de, ate] = limitesDoMes(mes);
 const [esperando, vencendo, livro, meses] = await Promise.all([
  db.all<{ usuarioId: string; plano: Plano }>(sql`select p.id,p.usuario_id usuarioId,${nome} nome,p.plano,p.estado,p.criado_em criadoEm from pagamentos p join usuarios u on u.id=p.usuario_id where p.estado in ('enviado','conferindo') order by p.criado_em limit 60`),
  db.all(sql`select a.usuario_id usuarioId,${nome} nome,a.plano,a.ate+max(0,a.depois) ate,exists(select 1 from avisos v where v.usuario_id=a.usuario_id and v.evento='plano-lembrete:'||a.ate) lembrado from apoiadores a join usuarios u on u.id=a.usuario_id
   where ${valendo()} and a.ate>0 and a.depois>=0 and a.ate+a.depois<${agora + 10 * DIA} order by a.ate+a.depois limit 60`),
  db.all(sql`select p.id,p.usuario_id usuarioId,${nome} nome,p.plano,p.dias,p.valor,p.estado,p.resolvido_em em,(select case when instr(nome,'@')>0 then 'Equipe' else nome end from usuarios where id=p.autor_id) quem
   from pagamentos p join usuarios u on u.id=p.usuario_id where p.estado in ('ativado','recusado') and p.resolvido_em>=${de} and p.resolvido_em<${ate} order by p.resolvido_em desc limit 300`),
  db.all<{ mes: string; total: number; quantos: number }>(sql`select strftime('%Y-%m',(resolvido_em-10800000)/1000,'unixepoch') mes,coalesce(sum(valor),0) total,count(*) quantos from pagamentos where estado='ativado' and resolvido_em is not null group by mes order by mes desc limit 12`),
 ]);
 return { mes, esperando: await Promise.all(esperando.map(async p => ({ ...p, codigo: await codigoPedido(p.usuarioId, p.plano) }))), vencendo, livro, meses };
};
const corrigir: Escrita = async (db, usuario, p) => {
 dono(usuario);
 const id = identificador(p.id), valor = p.valor === null ? null : inteiro(p.valor, 'Valor', 0, 10_000_000), agora = Date.now();
 const [r] = await loteAtomico(db, [
  sql`update pagamentos set valor=${valor} where id=${id} and estado='ativado' and ${equipeAtiva(usuario.id, true)} returning usuario_id`,
  sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) select ${crypto.randomUUID()},${usuario.id},'corrigir-valor','usuario',(select usuario_id from pagamentos where id=${id}),${valor === null ? 'Valor apagado.' : `Valor: R$ ${(valor / 100).toFixed(2).replace('.', ',')}.`},${agora} where changes()>0`,
 ]);
 if (!r.results?.length) throw new ErroApi('Esse pagamento não está mais no livro.', 404);
 return { ok: true };
};
const lembrar: Escrita = async (db, usuario, p) => {
 dono(usuario); await preparar(db, usuario, 60);
 const alvo = identificador(p.usuarioId), [l] = await db.all<{ plano: Plano; ate: number }>(sql`select plano,ate from apoiadores where usuario_id=${alvo} and ate>0 and ${valendo()}`);
 if (!l) throw new ErroApi('Esse plano não está valendo.', 409);
 const evento = `plano-lembrete:${l.ate}`, [ja] = await db.all(sql`select 1 from avisos where usuario_id=${alvo} and evento=${evento}`);
 if (ja) throw new ErroApi('Essa pessoa já recebeu o lembrete.', 409);
 await loteAtomico(db, [avisar(alvo, evento, `Seu plano ${NOMES_PLANO[l.plano]} está acabando`, 'Renove para não perder seu visual.', '/?p=perfil&plano=1', null, equipeAtiva(usuario.id, true))]);
 return { ok: true };
};
export const leiturasEquipe: Record<string, Leitura> = { caixa };
export const escritasEquipe: Record<string, Escrita> = { 'caixa-valor': corrigir, 'plano-lembrar': lembrar };
export const leituras: Record<string, Leitura> = {};
export const escritas: Record<string, Escrita> = {};
