import { sql, type SQL } from 'drizzle-orm';
import { autorSql, comAutor, DIA, entrar, preparar, textoPublico, visivelPara, type Escrita, type Leitura } from './comunidade-base';
import { loteAtomico, type Db } from './permissoes';
import { comReacoes, reacoesSql } from './reacoes';
import { ativoSocial, amizadeAceita, normalizarHandle, semBloqueio } from './social-base';
import { ErroApi, identificador, inteiro } from './validacao';

export const ONLINE_MS = 150_000;
/** Online só para amigos, e só de quem deixa aparecer. */
export const onlineSql = (id: SQL) => sql`exists(select 1 from presenca_viva v join perfis_sociais pv on pv.usuario_id=v.usuario_id where v.usuario_id=${id} and v.em>${Date.now() - ONLINE_MS} and pv.mostrar_online=1)`;
const PAGINA = 40;
async function amigo(db: Db, eu: string, coluna: 'handle' | 'usuario_id', valor: string) {
 const [linha] = await db.all<{ id: string; autor: string; online: number; amigo: number }>(sql`select u.id,${autorSql},${onlineSql(sql`u.id`)} online,exists(select 1 from amizades where estado='aceita' and usuario_a=min(${eu},u.id) and usuario_b=max(${eu},u.id)) amigo
  from perfis_sociais p join usuarios u on u.id=p.usuario_id where p.${sql.raw(coluna)}=${valor} and u.id<>${eu} and ${visivelPara(eu)}`);
 if (!linha) throw new ErroApi('Essa pessoa não está disponível.', 404);
 return comAutor(linha);
}
/** Uma linha por amigo com quem há conversa, da mais recente para a mais antiga, e os outros amigos para começar uma. */
const lerConversas: Leitura = async (db, visitante) => {
 const eu = entrar(visitante).id;
 const linhas = await db.all<{ autor: string; online: number; corpo: string | null; em: number | null; minha: number; novas: number }>(sql`with amigos as (select case when usuario_a=${eu} then usuario_b else usuario_a end id from amizades where estado='aceita' and (usuario_a=${eu} or usuario_b=${eu}))
  select ${autorSql},${onlineSql(sql`u.id`)} online,m.corpo,m.criado_em em,m.autor_id=${eu} minha,(select count(*) from mensagens_privadas where para_id=${eu} and autor_id=u.id and lida_em is null) novas
  from amigos g join usuarios u on u.id=g.id left join mensagens_privadas m on m.id=(select id from (select id,criado_em from mensagens_privadas where autor_id=${eu} and para_id=u.id union all select id,criado_em from mensagens_privadas where autor_id=u.id and para_id=${eu}) order by criado_em desc limit 1)
  where ${visivelPara(eu)} order by m.criado_em is null,m.criado_em desc,online desc,u.nome limit 200`);
 return { conversas: linhas.map(l => ({ ...comAutor(l), corpo: l.corpo ? l.corpo.slice(0, 90) : null, minha: !!l.minha, online: !!l.online })) };
};
const lerConversa: Leitura = async (db, visitante, q) => {
 const eu = entrar(visitante).id, com = await amigo(db, eu, 'handle', normalizarHandle(q.get('com'))), antes = q.get('antes') ? inteiro(Number(q.get('antes')), 'Ponto', 1, Number.MAX_SAFE_INTEGER) : 0;
 const par = sql`((m.autor_id=${eu} and m.para_id=${com.id}) or (m.autor_id=${com.id} and m.para_id=${eu}))`;
 const [m] = await db.all<{ m: string }>(sql`select (select coalesce(max(criado_em),0)||':'||count(*)||':'||count(lida_em) from mensagens_privadas m where ${par})||':'||(select coalesce(max(r.criado_em),0)||':'||count(*) from reacoes r join mensagens_privadas m on m.id=r.alvo_id where r.lugar='privada' and ${par}) m`);
 const base = { pessoa: com.autor, online: !!com.online, amigo: !!com.amigo };
 if (!antes && q.get('marca') === m.m) return { ...base, igual: true };
 const linhas = await db.all<{ id: string; corpo: string; criadoEm: number; minha: number; lida: number; reacoes: string }>(sql`select m.id,m.corpo,m.criado_em criadoEm,m.autor_id=${eu} minha,m.lida_em is not null lida,${reacoesSql('privada', sql`m.id`, eu)}
  from mensagens_privadas m where ${par} ${antes ? sql`and m.criado_em<${antes}` : sql``} order by m.criado_em desc limit ${PAGINA + 1}`);
 if (!antes && linhas.some(l => !l.minha && !l.lida)) await loteAtomico(db, [sql`update mensagens_privadas set lida_em=${Date.now()} where para_id=${eu} and autor_id=${com.id} and lida_em is null`]);
 return { ...base, marca: m.m, mais: linhas.length > PAGINA, mensagens: linhas.slice(0, PAGINA).reverse().map(l => ({ ...comReacoes(l), minha: !!l.minha, lida: !!l.lida })) };
};
const enviar: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario, 30);
 const eu = usuario.id, para = identificador(p.para), corpo = textoPublico(p.corpo, 'Mensagem', 1000), id = crypto.randomUUID();
 const [r] = await loteAtomico(db, [sql`insert into mensagens_privadas(id,autor_id,para_id,corpo,criado_em) select ${id},${eu},${para},${corpo},${Date.now()}
  where ${ativoSocial(eu)} and ${ativoSocial(para)} and ${amizadeAceita(eu, para)} and ${semBloqueio(eu, para)}
  and (select count(*) from mensagens_privadas where autor_id=${eu} and criado_em>${Date.now() - DIA})<1000 returning id`]);
 if (!r.results.length) throw new ErroApi('Só dá para conversar com amigos.', 403);
 return { ok: true, id };
};
const apagar: Escrita = async (db, usuario, p) => {
 const id = identificador(p.id);
 // Se foi denunciada, a equipe ainda precisa conseguir ler o que aconteceu: o trecho segue na denúncia.
 const [r] = await loteAtomico(db, [sql`delete from mensagens_privadas where id=${id} and autor_id=${usuario.id} returning id`, sql`delete from reacoes where lugar='privada' and alvo_id=${id} and changes()>0`]);
 if (!r.results.length) throw new ErroApi('Essa mensagem já não existe.', 404);
 return { ok: true };
};
const mostrarOnline: Escrita = async (db, usuario, p) => {
 if (typeof p.ativo !== 'boolean') throw new ErroApi('Escolha se quer aparecer online.');
 await preparar(db, usuario);
 await loteAtomico(db, [sql`update perfis_sociais set mostrar_online=${p.ativo ? 1 : 0} where usuario_id=${usuario.id}`]);
 return { ok: true };
};
export const leituras: Record<string, Leitura> = { privadas: lerConversas, privada: lerConversa };
export const escritas: Record<string, Escrita> = { 'privada-enviar': enviar, 'privada-apagar': apagar, 'online-mostrar': mostrarOnline };
