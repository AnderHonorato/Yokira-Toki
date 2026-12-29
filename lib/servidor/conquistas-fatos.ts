import { sql } from 'drizzle-orm';
import { contaReal } from './primeira-vez';
/** Contagens exclusivas do banco. Nenhum progresso, XP ou desbloqueio é aceito do cliente. */
export function fatosConquistas(id: string) {
 return sql`select
 (select count(*) from usuarios where id=${id}) conta,
 (select count(*) from publicacoes where autor_id=${id} and oculto=0) publicacoes,
 (select count(*) from publicacoes where autor_id=${id} and oculto=0 and tipo='forum') forum,
 (select count(*) from respostas r join publicacoes p on p.id=r.publicacao_id
   where r.autor_id=${id} and r.oculto=0 and p.oculto=0) respostas,
 (select count(*) from votos where usuario_id=${id}) votos,
 (select count(*) from lista where usuario_id=${id}) colecao,
 (select count(*) from lista where usuario_id=${id} and situacao='concluido') concluidos,
 (select count(*) from lista where usuario_id=${id} and nota is not null) avaliados,
 (select count(*) from jogos where usuario_id=${id}) jogos,
 (select count(distinct modo) from jogos where usuario_id=${id}) modos,
 (select count(*) from jogos where usuario_id=${id} and json_valid(dados)
   and json_extract(case when json_valid(dados) then dados else '{}' end,'$.concluido')=1) jogosConcluidos,
 (select count(*) from jogos where usuario_id=${id} and modo='adivinhe' and json_valid(dados)
   and json_extract(case when json_valid(dados) then dados else '{}' end,'$.concluido')=1
   and json_extract(case when json_valid(dados) then dados else '{}' end,'$.ganhou')=1) vitorias,
 max((select count(*) from amizades where estado='aceita' and (usuario_a=${id} or usuario_b=${id}) and ${contaReal(sql`case when usuario_a=${id} then usuario_b else usuario_a end`)}),
   (select exists(select 1 from amizades where estado='aceita' and (usuario_a=${id} or usuario_b=${id})))) amizades,
 (select count(distinct json_extract(case when json_valid(dados) then dados else '{}' end,'$.tituloId')) from jogos where usuario_id=${id} and modo='gacha') cartas,
 (select count(*) from salas s where s.dono_id=${id} and exists(select 1 from sala_membros m where m.sala_id=s.id and m.usuario_id<>${id})) salasCriadas,
 (select count(*) from sala_membros m join salas s on s.id=m.sala_id
   where m.usuario_id=${id} and s.dono_id<>${id} and m.expulso=0) salasParticipadas,
 (select count(*) from primeira_vez where usuario_id=${id} and tipo='visto') episodios,
 (select count(*) from presencas where usuario_id=${id}) dias,
 (select coalesce(sum(total),0) from chat_contagem where usuario_id=${id}) chat,
 (select count(*) from presencas where usuario_id=${id} and madrugada=1) madrugada,
 (select count(*) from lista where usuario_id=${id} and nota=10) notasMaximas,
 (select count(*) from missoes_concluidas where usuario_id=${id} and substr(missao,1,1)<>'_') missoes,
 (select count(*) from missoes_concluidas where usuario_id=${id} and missao='_semana') semanasPerfeitas,
 (select count(*) from favoritos where usuario_id=${id}) favoritos,
 (select count(*) from comentarios_episodio where autor_id=${id}) comentariosEpisodio,
 (select count(*) from clube_membros where usuario_id=${id}) clubes,
 (select count(distinct alvo_id) from recados where autor_id=${id} and alvo_id<>${id}) recados,
 (select count(*) from bolao_premios where usuario_id=${id}) bolao,
 coalesce((select cast((unixepoch()*1000-criado_em)/86400000 as integer) from usuarios where id=${id}),0) idade,
 coalesce((select xp from usuarios where id=${id}),0) xp`;
}
