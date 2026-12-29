import { sql } from 'drizzle-orm';
import type { Leitura } from './comunidade-base';
import { porInstantes } from './memoria';
import { colunasPessoa, pessoa } from './social-base';
import type { PessoaSocial } from '../social';

type Linha = PessoaSocial & { emComum: number };
/** Só perfis públicos: primeiro quem salvou os mesmos animes, depois quem mais participa. Quem já é amigo, tem pedido ou bloqueio fica de fora. */
const sugeridas: Leitura = async (db, usuario) => {
 const id = usuario?.id || '';
 return porInstantes(`sugeridas:${id}`, 120_000, async () => {
  const livre = sql`u.id<>${id} and u.suspenso=0 and p.publico=1 and not exists(select 1 from amizades a where a.usuario_a=min(${id},u.id) and a.usuario_b=max(${id},u.id) and a.estado in ('aceita','pendente'))
   and not exists(select 1 from bloqueios_sociais b where (b.autor_id=${id} and b.alvo_id=u.id) or (b.autor_id=u.id and b.alvo_id=${id}))`;
  const [comuns, ativas] = await Promise.all([
   id ? db.all<Linha>(sql`select ${colunasPessoa},p.avatar,count(*) emComum from (select titulo_id from lista where usuario_id=${id} order by atualizado_em desc limit 40) m
    join lista l on l.titulo_id=m.titulo_id join usuarios u on u.id=l.usuario_id join perfis_sociais p on p.usuario_id=u.id where ${livre} group by u.id order by emComum desc,u.xp desc limit 8`) : [],
   db.all<Linha>(sql`select ${colunasPessoa},p.avatar,0 emComum from (select * from usuarios order by xp desc limit 200) u join perfis_sociais p on p.usuario_id=u.id where ${livre} order by u.xp desc limit 8`),
  ]);
  const vistas = new Set<string>();
  return { pessoas: [...comuns, ...ativas].filter(l => !vistas.has(l.id) && vistas.add(l.id)).slice(0, 8).map(l => ({ ...pessoa({ ...l, relacao: 'nenhuma' }), avatar: l.avatar || '', emComum: Number(l.emComum) })) };
 });
};
export const leituras: Record<string, Leitura> = { 'pessoas-sugeridas': sugeridas };
