import { sql } from 'drizzle-orm';
import type { Leitura } from './comunidade-base';
import { leituras as avisosDoSite } from './comunicados';
import { loteAtomico } from './permissoes';

/** Uma consulta só mantém a página aberta em dia: site, sino, chat, mensagens privadas e presença. */
const pulso: Leitura = async (db, usuario, q) => {
 const id = usuario?.id || '', agora = Date.now(), visto = Math.max(agora - 7 * 864e5, Number(q.get('chat')) || agora);
 const vivo = avisosDoSite.vivo(db, usuario, q) as Promise<Record<string, unknown>>;
 const [linha] = await db.all<{ chat: number; privadas: number; sino: string }>(sql`select
  (select count(*) from (select 1 from chat_mensagens c where c.oculto=0 and c.criado_em>${visto} and c.autor_id<>${id} and not exists(select 1 from bloqueios_sociais b where (b.autor_id=${id} and b.alvo_id=c.autor_id) or (b.autor_id=c.autor_id and b.alvo_id=${id})) limit 100)) chat,
  (select count(*) from mensagens_privadas m where m.para_id=${id} and m.lida_em is null and not exists(select 1 from bloqueios_sociais b where b.autor_id=${id} and b.alvo_id=m.autor_id)) privadas,
  coalesce((select criado_em||':'||rowid from notificacoes where usuario_id=${id} order by criado_em desc,rowid desc limit 1),'0')||'|'||(select coalesce(max(criado_em),0)||':'||count(*)||':'||count(lida_em) from avisos where usuario_id=${id})||'|'||(select coalesce(max(criado_em),0)||':'||count(*)||':'||count(lida_em) from notificacoes_sociais where usuario_id=${id}) sino`);
 // No máximo uma gravação a cada dois minutos por pessoa.
 if (usuario && !usuario.suspenso) await loteAtomico(db, [sql`insert into presenca_viva(usuario_id,em) values(${id},${agora}) on conflict(usuario_id) do update set em=excluded.em where presenca_viva.em<${agora - 110_000}`]);
 return { ...await vivo, chat: Number(linha.chat), ...(usuario ? { privadas: Number(linha.privadas), sino: linha.sino } : {}) };
};
export const leituras: Record<string, Leitura> = { pulso };
