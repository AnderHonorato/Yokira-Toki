import { sql } from 'drizzle-orm';
import { avisar } from './comunidade-base';
import { tocarPessoas } from './aparelho';
import { gravarConfiguracao, lerConfiguracao } from './configuracoes';
import { loteAtomico, type Db } from './permissoes';

const MINIMO = 10, ESPERA = 6 * 3_600_000;
/** Se as falhas dispararem entre uma conferida e outra, os administradores recebem um aviso no sino e no aparelho. */
export async function avisarFalhas(db: Db, agora: number) {
 const antes = await lerConfiguracao<{ total: number; avisouEm: number }>(db, 'alerta-falhas', { total: -1, avisouEm: 0 });
 const [{ total }] = await db.all<{ total: number }>(sql`select coalesce(sum(quantidade),0) total from falhas_site`);
 const novas = Number(total) - antes.total, avisa = antes.total >= 0 && novas >= MINIMO && agora - antes.avisouEm > ESPERA;
 if (novas === 0) return false;
 const equipe = avisa ? await db.all<{ id: string }>(sql`select id from usuarios where papel='administrador' and suspenso=0 limit 10`) : [];
 await loteAtomico(db, [gravarConfiguracao('alerta-falhas', { total: Number(total), avisouEm: avisa ? agora : antes.avisouEm }),
  ...equipe.map(u => avisar(u.id, `falhas:${agora}`, 'O site está com problemas', `Foram ${novas} falhas em pouco tempo. Veja a causa no painel.`, '/?p=admin', null))]);
 if (equipe.length) await tocarPessoas(db, equipe.map(u => u.id));
 return equipe.length > 0;
}
