import { sql } from 'drizzle-orm';
import { exigirModeracao, type Db, type Usuario } from './permissoes';

const DIA = 86400000;
export type ResumoAdmin = {
 usuarios: number; novos7: number; suspensos: number; ativosHoje: number; denuncias: number; mensagensHoje: number;
 publicacoes: number; salasAbertas: number; titulos: number;
 visitas: { dia: string; total: number }[];
 destaques: { tituloId: string; total: number }[];
};
/** Números gerais para a equipe: só totais, nunca quem fez o quê. */
export async function obterResumoAdmin(db: Db, usuario: Usuario, agora = Date.now()): Promise<ResumoAdmin> {
 exigirModeracao(usuario);
 // Dia no horário de Brasília, igual ao registro de presença.
 const local = new Date(agora - 3 * 3600000), hoje = local.toISOString().slice(0, 10);
 const inicioHoje = Date.parse(hoje + 'T03:00:00Z');
 const dias = Array.from({ length: 14 }, (_, i) => new Date(local.getTime() - (13 - i) * DIA).toISOString().slice(0, 10));
 const [totais, visitas, destaques] = await Promise.all([
  db.all<Omit<ResumoAdmin, 'visitas' | 'destaques'>>(sql`select
   (select count(*) from usuarios) usuarios,
   (select count(*) from usuarios where criado_em>=${agora - 7 * DIA}) novos7,
   (select count(*) from usuarios where suspenso=1) suspensos,
   (select count(*) from presencas where dia=${hoje}) ativosHoje,
   (select count(*) from denuncias where resolvida=0) denuncias,
   (select count(*) from chat_mensagens where criado_em>=${inicioHoje}) mensagensHoje,
   (select count(*) from publicacoes where oculto=0) publicacoes,
   (select count(*) from salas where encerrada=0) salasAbertas,
   (select count(distinct titulo_id) from lista) titulos`),
  db.all<{ dia: string; total: number }>(sql`select dia,count(*) total from presencas where dia>=${dias[0]} group by dia`),
  db.all<{ tituloId: string; total: number }>(sql`select titulo_id tituloId,count(*) total from lista group by titulo_id order by total desc,titulo_id limit 5`),
 ]);
 return { ...totais[0], visitas: dias.map(dia => ({ dia, total: visitas.find(v => v.dia === dia)?.total || 0 })), destaques };
}
