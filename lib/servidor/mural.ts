import { sql } from 'drizzle-orm';
import { loteAtomico, type Db, type Usuario } from './permissoes';
import { normalizarHandle, semBloqueio } from './social-base';
import { acessoPerfil } from './perfis-ricos';
import { obterAcervo } from './catalogo-administrativo';
import { ErroApi, identificador } from './validacao';
import { apagar, autorSql, avisar, comAutor, DIA, entrar, preparar, textoPublico, visivelPara, type Dados, type Escrita, type Leitura } from './comunidade-base';
import { exigirVoz } from './chat-regras';
import { contaReal } from './primeira-vez';
import { compararGostos, type ItemGosto } from '../compatibilidade';
import { REACOES, type FeedItem } from '../comunidade';

async function acessivel(db: Db, eu: string, coluna: 'handle' | 'usuario_id', valor: string) {
 const [linha] = await db.all<{ id: string; handle: string; amigo: number }>(sql`select u.id,p.handle,exists(select 1 from amizades where estado='aceita'
  and usuario_a=min(${eu},u.id) and usuario_b=max(${eu},u.id)) amigo from perfis_sociais p join usuarios u on u.id=p.usuario_id
  where p.${sql.raw(coluna)}=${valor} and ${visivelPara(eu)} and (u.id=${eu} or ${acessoPerfil(eu, sql`u.id`)}) limit 1`);
 if (!linha) throw new ErroApi('Perfil não encontrado ou indisponível.', 404);
 return { ...linha, amigo: !!linha.amigo };
}
export const lerMural: Leitura = async (db, usuario, busca) => {
 const eu = usuario?.id || '', alvo = await acessivel(db, eu, 'handle', normalizarHandle(busca.get('handle')));
 const antes = Number(busca.get('antes')) || 0;
 const [recados, reacoes, minha, favoritos, gostos] = await loteAtomico(db, [
  sql`select r.id,r.corpo,r.criado_em criadoEm,${autorSql} from recados r join usuarios u on u.id=r.autor_id where r.alvo_id=${alvo.id} and ${visivelPara(eu)} ${antes ? sql`and r.criado_em<${antes}` : sql``} order by r.criado_em desc limit 21`,
  sql`select tipo,count(*) total from reacoes_perfil where alvo_id=${alvo.id} and (autor_id=${eu} or ${contaReal(sql`autor_id`)}) group by tipo`,
  sql`select tipo from reacoes_perfil where alvo_id=${alvo.id} and autor_id=${eu}`,
  sql`select titulo_id id from favoritos where usuario_id=${alvo.id} order by criado_em desc limit 12`,
  sql`select usuario_id dono,titulo_id id,nota,situacao from lista where usuario_id in (${eu},${alvo.id}) and ${alvo.amigo ? 1 : 0}=1 limit 1000`,
 ]);
 const contagem = Object.fromEntries(((reacoes.results || []) as { tipo: string; total: number }[]).map(r => [r.tipo, r.total]));
 const itens = (gostos.results || []) as (ItemGosto & { dono: string })[];
 return { alvoId: alvo.id, recados: ((recados.results || []) as { autor: string }[]).slice(0, 20).map(comAutor), maisRecados: (recados.results?.length || 0) > 20, reacoes: contagem,
  minha: (minha.results?.[0] as { tipo?: string } | undefined)?.tipo || null, favoritos: ((favoritos.results || []) as { id: string }[]).map(f => f.id),
  // Só amigos comparam gostos; ninguém mais fica sabendo o que está na lista.
  compatibilidade: alvo.amigo ? compararGostos(itens.filter(i => i.dono === eu), itens.filter(i => i.dono === alvo.id), (await obterAcervo(db)).catalogo) : null };
};
export const reagir: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const alvo = await acessivel(db, usuario.id, 'usuario_id', identificador(p.alvoId));
 if (alvo.id === usuario.id) throw new ErroApi('Reaja ao perfil de outra pessoa.');
 if (p.tipo === null) { await loteAtomico(db, [sql`delete from reacoes_perfil where alvo_id=${alvo.id} and autor_id=${usuario.id}`]); return { ok: true }; }
 const reacao = REACOES.find(r => r.id === p.tipo);
 if (!reacao) throw new ErroApi('Reação inválida.');
 await loteAtomico(db, [
  sql`insert into reacoes_perfil(alvo_id,autor_id,tipo,criado_em) values(${alvo.id},${usuario.id},${reacao.id},${Date.now()}) on conflict(alvo_id,autor_id) do update set tipo=excluded.tipo`,
  avisar(alvo.id, `reacao:${usuario.id}`, 'Reagiram ao seu perfil', `achou: ${reacao.nome}.`, `/?p=perfil-publico&handle=${alvo.handle}`, usuario.id),
 ]);
 return { ok: true };
};
export async function deixarRecado(db: Db, usuario: Usuario, p: Dados) {
 await preparar(db, usuario, 12);
 const alvo = await acessivel(db, usuario.id, 'usuario_id', identificador(p.alvoId)), corpo = textoPublico(p.corpo, 'Recado', 240), id = crypto.randomUUID();
 await exigirVoz(db, usuario, corpo);
 const [r] = await loteAtomico(db, [
  sql`insert into recados(id,alvo_id,autor_id,corpo,criado_em) select ${id},${alvo.id},${usuario.id},${corpo},${Date.now()}
   where ${semBloqueio(usuario.id, alvo.id)} and (select count(*) from recados where alvo_id=${alvo.id} and autor_id=${usuario.id} and criado_em>${Date.now() - DIA})<10 returning id`,
  ...(alvo.id === usuario.id ? [] : [avisar(alvo.id, `recado:${id}`, 'Novo recado no seu mural', 'deixou um recado para você.', `/?p=perfil-publico&handle=${alvo.handle}`, usuario.id, sql`changes()>0`)]),
 ]);
 if (!r.results?.length) throw new ErroApi('Você já deixou muitos recados aqui hoje.', 429);
 return { ok: true };
}
export const apagarRecado: Escrita = (db, usuario, p) => apagar(db, usuario, 'recados', p.id);
/** Novidades dos amigos. O que estão assistindo só entra para quem liberou no perfil. */
export const lerFeed: Leitura = async (db, visitante) => {
 const eu = entrar(visitante).id, desde = Date.now() - 30 * DIA;
 const [r] = await loteAtomico(db, [sql`with amigos as (select case when usuario_a=${eu} then usuario_b else usuario_a end id from amizades where estado='aceita' and (usuario_a=${eu} or usuario_b=${eu})),
  itens as (
   select * from (select usuario_id quem,'emblema' tipo,badge_id alvo,'' extra,obtida_em em from conquistas_usuario c join amigos a on a.id=c.usuario_id
    where obtida_em>${desde} and exists(select 1 from perfis_sociais where usuario_id=c.usuario_id and mostrar_conquistas=1) order by obtida_em desc limit 30)
   union all select * from (select usuario_id,'favorito',titulo_id,'',criado_em from favoritos f join amigos a on a.id=f.usuario_id where criado_em>${desde} order by criado_em desc limit 30)
   union all select * from (select autor_id,'topico',p.id,titulo,criado_em from publicacoes p join amigos a on a.id=p.autor_id where oculto=0 and criado_em>${desde} order by criado_em desc limit 30)
   union all select * from (select usuario_id,'assistindo',titulo_id,'',atualizado_em from atividade_perfis v join amigos a on a.id=v.usuario_id
    where atualizado_em>${desde} and exists(select 1 from perfis_sociais where usuario_id=v.usuario_id and compartilhar_atividade=1) limit 30))
  select tipo,alvo,extra,em,${autorSql} from itens i join usuarios u on u.id=i.quem where ${visivelPara(eu)} order by em desc limit 40`]);
 return { feed: ((r.results || []) as { autor: string }[]).map(comAutor) as unknown as FeedItem[] };
};
