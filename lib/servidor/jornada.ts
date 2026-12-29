import { sql } from 'drizzle-orm';
import { XP_SEQUENCIA } from '../jornada';
import { TIPOS_VISUAL, recompensaPerfil, visualPerfilPadrao, type TipoRecompensaPerfil } from '../personalizacao-perfil';
import { listarConquistas } from './conquistas';
import { entrar, preparar, type Escrita, type Leitura } from './comunidade-base';
import { missoesProntas } from './eventos';
import { registrarNivelAlcancado } from './notificacoes';
import { requisito } from './personalizacao-perfil';
import { loteAtomico, type Db } from './permissoes';
import { ativoSocial, normalizarHandle } from './social-base';
import { ErroApi } from './validacao';

const DIA = 86_400_000, HORA = 3_600_000;
/** Dia no horário de Brasília, como em `presencas`. */
const diaDe = (quando: number) => new Date(quando - 3 * HORA).toISOString().slice(0, 10);
/** Dias seguidos até hoje; quem ainda não resgatou hoje mantém a sequência que terminou ontem. */
async function sequenciaDe(db: Db, id: string, agora: number) {
 const linhas = await db.all<{ dia: string }>(sql`select alvo_id dia from primeira_vez where usuario_id=${id} and tipo='dia' order by alvo_id desc limit 400`);
 const dias = new Set(linhas.map(l => l.dia)), hoje = dias.has(diaDe(agora));
 let total = 0;
 for (let t = hoje ? agora : agora - DIA; dias.has(diaDe(t)); t -= DIA) total++;
 return { dias: total, hoje };
}
const lerJornada: Leitura = async (db, visitante) => {
 const eu = entrar(visitante).id, agora = Date.now();
 const [sequencia, missoes] = await Promise.all([sequenciaDe(db, eu, agora), missoesProntas(db, eu)]);
 return { ...sequencia, missoes };
};
/** O prêmio do dia sai uma vez, com o dia contado pelo relógio do servidor. */
const resgatarDia: Escrita = async (db, usuario) => {
 await preparar(db, usuario);
 const agora = Date.now(), antes = await sequenciaDe(db, usuario.id, agora);
 if (antes.hoje) return { ...antes, xp: 0 };
 const xp = XP_SEQUENCIA[antes.dias % XP_SEQUENCIA.length];
 const [r] = await loteAtomico(db, [
  sql`insert or ignore into primeira_vez(usuario_id,tipo,alvo_id,criado_em) select id,'dia',${diaDe(agora)},${agora} from usuarios where id=${usuario.id} and suspenso=0 returning alvo_id`,
  sql`update usuarios set xp=xp+${xp} where id=${usuario.id} and changes()>0`,
  registrarNivelAlcancado(usuario.id, xp, '/?p=perfil'),
 ]);
 const ganhou = !!r.results?.length;
 return { dias: antes.dias + (ganhou ? 1 : 0), hoje: true, xp: ganhou ? xp : 0 };
};
/** Veste um item só, sem mexer no resto do perfil: é o "Usar agora" do baú. */
const equiparItem: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const id = typeof p.id === 'string' ? p.id : '';
 if (p.tipo === 'frase') {
  if (!(await listarConquistas(db, usuario)).frases.includes(id)) throw new ErroApi('Essa frase ainda não foi liberada.', 403);
  await loteAtomico(db, [sql`insert into vitrine_perfil(usuario_id,modo,frase) values(${usuario.id},'manual',${id}) on conflict(usuario_id) do update set frase=excluded.frase`]);
  return { ok: true };
 }
 const tipo = TIPOS_VISUAL.find(t => t === p.tipo) as TipoRecompensaPerfil | undefined, item = tipo && recompensaPerfil(tipo, id);
 if (!item) throw new ErroApi('Escolha itens válidos para o perfil.');
 const [r] = await loteAtomico(db, [sql`update perfis_sociais set atualizado_em=max(atualizado_em+1,${Date.now()}),
  visual=json_set(json_patch(${JSON.stringify(visualPerfilPadrao)},case when json_valid(visual) then visual else '{}' end),${'$.' + tipo},${item.id})
  where usuario_id=${usuario.id} and ${ativoSocial(usuario.id)} and ${requisito(item, usuario.id, sql`perfis_sociais.banner`)} returning usuario_id`]);
 if (!r.results?.length) throw new ErroApi('Esse item ainda está bloqueado.', 403);
 return { ok: true };
};
/** Cartas tiradas na descoberta diária. */
const lerAlbum: Leitura = async (db, visitante) => ({ cartas: await db.all(sql`select json_extract(dados,'$.tituloId') tituloId,count(*) total,min(criado_em) desde from jogos
 where usuario_id=${entrar(visitante).id} and modo='gacha' and json_valid(dados) group by 1 having tituloId is not null`) });
/** Só entre amigos, e só quando a outra pessoa mostra as conquistas. */
const compararEstante: Leitura = async (db, visitante, busca) => {
 const eu = entrar(visitante).id, handle = normalizarHandle(busca.get('handle'));
 const [alvo] = await db.all<{ id: string; nome: string }>(sql`select u.id,case when instr(u.nome,'@')>0 then 'Membro Yokira' else u.nome end nome from perfis_sociais p join usuarios u on u.id=p.usuario_id
  where p.handle=${handle} and u.suspenso=0 and p.mostrar_conquistas=1 and u.id<>${eu}
  and exists(select 1 from amizades where estado='aceita' and usuario_a=min(${eu},u.id) and usuario_b=max(${eu},u.id))`);
 if (!alvo) throw new ErroApi('Só dá para comparar com amigos que mostram os emblemas.', 404);
 const linhas = await db.all<{ dono: string; badgeId: string }>(sql`select usuario_id dono,badge_id badgeId from conquistas_usuario where usuario_id in (${eu},${alvo.id})`);
 return { nome: alvo.nome, meus: linhas.filter(l => l.dono === eu).map(l => l.badgeId), dele: linhas.filter(l => l.dono !== eu).map(l => l.badgeId) };
};
export const leituras: Record<string, Leitura> = { jornada: lerJornada, album: lerAlbum, 'comparar-estante': compararEstante };
export const escritas: Record<string, Escrita> = { 'jornada-dia': resgatarDia, 'equipar-item': equiparItem };
