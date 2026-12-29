import { sql, type SQL } from 'drizzle-orm';
import type { Db } from './permissoes';
import { DIA } from './comunidade-base';
import { obterAcervo } from './catalogo-administrativo';
import { ativoSocial } from './social-base';
import type { Notificacao } from '../notificacoes';

/** Um aviso por anime e por dia, só do que está na lista ou nos favoritos e saiu depois de entrar lá. */
export const gerarAvisosEpisodio = (id: string) => sql`insert or ignore into avisos(id,usuario_id,evento,titulo,descricao,destino,criado_em)
 select lower(hex(randomblob(16))),${id},'episodio:'||titulo_id||':'||(saiu/${DIA}),'Episódio novo','Episódio '||numero,'/?p=player&id='||titulo_id||'&episodio='||id,saiu from (
  select e.id,e.titulo_id,e.numero,max(e.criado_em,coalesce(e.estreia_em,0)) saiu,l.desde from episodios e
   join (select titulo_id,min(criado_em) desde from (select titulo_id,criado_em from lista where usuario_id=${id} union all select titulo_id,criado_em from favoritos where usuario_id=${id}) group by titulo_id) l on l.titulo_id=e.titulo_id
   left join temporadas t on t.id=e.temporada_id where e.publicado=1 and e.arquivado=0 and e.video_url<>'' and (e.estreia_em is null or e.estreia_em<=${Date.now()})
   and (e.temporada_id is null or t.arquivado=0) and not exists(select 1 from catalogo_disponibilidade d where d.titulo_id=e.titulo_id and d.oculto=1))
 where saiu>desde and saiu>${Date.now() - 14 * DIA} and id glob '[a-zA-Z0-9_-]*' order by saiu desc,numero desc limit 40`;
const colunas = sql`id,'aviso' tipo,titulo,evento,substr(evento,1,instr(evento||':',':')-1) origem,case when autor_id is null then descricao else
 (select case when instr(nome,'@')>0 then 'Membro Yokira' else nome end from usuarios where id=avisos.autor_id)||' '||descricao end descricao,
 destino,criado_em criadoEm,lida_em lidaEm,criado_em celebradaEm,null badgeId`;
const visivel = (id: string) => sql`usuario_id=${id} and apagada=0 and ${ativoSocial(id)} and (autor_id is null or (exists(select 1 from usuarios where id=avisos.autor_id and suspenso=0)
 and not exists(select 1 from bloqueios_sociais where (autor_id=${id} and alvo_id=avisos.autor_id) or (alvo_id=${id} and autor_id=avisos.autor_id))))`;
export const listarAvisos = (id: string, antes = 0) => sql`select ${colunas} from avisos where ${visivel(id)} ${antes ? sql`and criado_em<${antes}` : sql``} order by criado_em desc limit 31`;
export const contarAvisos = (id: string) => sql`select count(*) n from avisos where ${visivel(id)} and lida_em is null`;
export const lerAvisos = (id: string, filtro: SQL) => sql`update avisos set lida_em=coalesce(lida_em,${Date.now()}) where ${visivel(id)} and ${filtro} returning ${colunas}`;
/** O nome do anime vive no acervo, que pode ter sido editado; por isso entra só na leitura. */
export async function nomearAvisos(db: Db, lista: (Notificacao & { evento?: string })[]): Promise<Notificacao[]> {
 const nomes = lista.some(a => a.evento?.startsWith('episodio:')) ? new Map((await obterAcervo(db)).catalogo.map(t => [t.id, t.nome])) : null;
 return lista.map(({ evento, ...a }) => { const nome = evento?.startsWith('episodio:') ? nomes?.get(evento.split(':')[1]) : ''; return nome ? { ...a, titulo: `Episódio novo de ${nome}` } : a; });
}
