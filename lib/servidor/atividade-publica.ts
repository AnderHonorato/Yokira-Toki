import { sql } from 'drizzle-orm';
import { DADOS_ATIVIDADE, escondidos, type AtividadePublica, type DadoAtividade } from '../atividade-publica';
import { entrar, type Escrita, type Leitura } from './comunidade-base';
import { sequenciaDe } from './jornada';
import { acessivel } from './mural';
import { obterAtividadePerfil } from './perfis-ricos';
import { loteAtomico } from './permissoes';
import { lerHandle, limitarSocial } from './social-base';
import { ErroApi } from './validacao';

type Linha = { ocultos: string; desde: number; assistindo: number; online: number; emblemas: number; visto: number | null; episodios: number; ganhos: number; amigo: number };
const lerAtividade: Leitura = async (db, visitante, busca) => {
 const eu = visitante?.id || '', alvo = await acessivel(db, eu, 'handle', lerHandle(busca.get('handle'))), id = alvo.id, proprio = id === eu;
 const [l] = await db.all<Linha>(sql`select p.ocultos,u.criado_em desde,p.compartilhar_atividade assistindo,p.mostrar_online online,p.mostrar_conquistas emblemas,
  (select em from presenca_viva where usuario_id=u.id) visto,(select count(*) from episodio_vistos where usuario_id=u.id) episodios,
  (select count(*) from conquistas_usuario where usuario_id=u.id) ganhos,
  exists(select 1 from amizades where estado='aceita' and usuario_a=min(${eu},u.id) and usuario_b=max(${eu},u.id)) amigo
  from perfis_sociais p join usuarios u on u.id=p.usuario_id where u.id=${id}`);
 if (!l) throw new ErroApi('Perfil não encontrado ou indisponível.', 404);
 // Três dados já tinham chave própria; aqui eles aparecem na mesma lista, sem duplicar a escolha.
 const ocultos = [...new Set([...escondidos(l.ocultos), ...(l.assistindo ? [] : ['assistindo' as const]), ...(l.online ? [] : ['visto' as const]), ...(l.emblemas ? [] : ['emblemas' as const])])];
 const mostra = (d: DadoAtividade) => proprio || !ocultos.includes(d);
 const [assistindo, dias] = await Promise.all([mostra('assistindo') ? obterAtividadePerfil(db, id, eu) : null, mostra('dias') ? sequenciaDe(db, id, Date.now()) : null]);
 const resposta: AtividadePublica = { proprio, ocultos: proprio ? ocultos : [], assistindo,
  // A última visita só interessa a quem é amigo, como o ponto verde da lista de amigos.
  visto: mostra('visto') && (proprio || l.amigo) ? l.visto && Number(l.visto) : null,
  desde: mostra('desde') ? Number(l.desde) : null, dias: dias ? dias.dias : null,
  episodios: mostra('episodios') ? Number(l.episodios) : null, emblemas: mostra('emblemas') ? Number(l.ganhos) : null };
 return resposta;
};
const esconderAtividade: Escrita = async (db, visitante, dados) => {
 const usuario = entrar(visitante), dado = DADOS_ATIVIDADE.find(d => d === dados.dado);
 if (!dado || typeof dados.mostrar !== 'boolean') throw new ErroApi('Escolha o que mostrar.');
 await limitarSocial(db, usuario, 60);
 const n = dados.mostrar ? 1 : 0, campo = dado === 'assistindo' ? sql`compartilhar_atividade=${n}` : dado === 'visto' ? sql`mostrar_online=${n}` : dado === 'emblemas' ? sql`mostrar_conquistas=${n}`
  : dados.mostrar ? sql`ocultos=(select coalesce(json_group_array(value),'[]') from json_each(ocultos) where value<>${dado})`
  : sql`ocultos=(select json_group_array(value) from (select value from json_each(ocultos) where value<>${dado} union all select ${dado}))`;
 await loteAtomico(db, [sql`update perfis_sociais set ${campo} where usuario_id=${usuario.id}`]);
 return { ok: true };
};
export const leituras: Record<string, Leitura> = { 'atividade-publica': lerAtividade };
export const escritas: Record<string, Escrita> = { 'atividade-mostrar': esconderAtividade };
