import { sql, type SQL } from 'drizzle-orm';
import { estacaoDe, temporadaDe } from '../temporada';
import { avisar, entrar, preparar, type Escrita, type Leitura } from './comunidade-base';
import { contarPrimeiras } from './primeira-vez';
import { registrarNivelAlcancado } from './notificacoes';
import { loteAtomico } from './permissoes';
import { ErroApi } from './validacao';

type Etapa = { id: string; nome: string; meta: number; pagina: string; conta: (eu: string, de: number, dia: string) => SQL };
const desde = (tabela: string) => (eu: string, de: number) => sql`(select count(*) from ${sql.raw(tabela)} where usuario_id=${eu} and criado_em>=${de})`;
export const ETAPAS: readonly Etapa[] = [
 { id: 'dias', nome: 'Volte em 20 dias', meta: 20, pagina: 'inicio', conta: (eu, _de, dia) => sql`(select count(*) from presencas where usuario_id=${eu} and dia>=${dia})` },
 { id: 'episodios', nome: 'Veja 24 episódios', meta: 24, pagina: 'catalogo', conta: contarPrimeiras('visto') },
 { id: 'missoes', nome: 'Complete 12 missões', meta: 12, pagina: 'descobrir', conta: (eu, de) => sql`(select count(*) from missoes_concluidas where usuario_id=${eu} and missao<>'_semana' and criado_em>=${de})` },
 { id: 'favoritos', nome: 'Favorite 8 animes', meta: 8, pagina: 'catalogo', conta: contarPrimeiras('favorito') },
 { id: 'jogos', nome: 'Jogue 15 partidas', meta: 15, pagina: 'jogos', conta: desde('jogos') },
 { id: 'conversa', nome: 'Mande 60 mensagens no chat', meta: 60, pagina: 'comunidade', conta: (eu, _de, dia) => sql`(select coalesce(sum(total),0) from chat_contagem where usuario_id=${eu} and dia>=${dia})` },
];
/** Bastam quatro das seis, para ninguém ficar preso a uma etapa que não combina com o seu jeito de usar o site. */
export const PRECISA = 4, XP_ETAPA = 40, XP_BORDA = 120, COMPLETO = '_borda';
const DESTINO = '/?p=descobrir&aba=temporada';
const diaDe = (ms: number) => new Date(ms - 3 * 3_600_000).toISOString().slice(0, 10);

export const lerDesafio: Leitura = async (db, visitante) => {
 const eu = entrar(visitante).id, t = temporadaDe(Date.now()), dia = diaDe(t.inicio);
 const [fatos, feitas, bordas] = await loteAtomico(db, [
  sql`select ${sql.join(ETAPAS.map(e => sql`${e.conta(eu, t.inicio, dia)} ${sql.raw(e.id)}`), sql`,`)}`,
  sql`select etapa from desafios_temporada where usuario_id=${eu} and temporada=${t.chave}`,
  sql`select temporada from desafios_temporada where usuario_id=${eu} and etapa=${COMPLETO}`,
 ]);
 const f = fatos.results?.[0] as Record<string, number>, ok = new Set(((feitas.results || []) as { etapa: string }[]).map(e => e.etapa));
 return { nome: t.nome, estacao: estacaoDe(t.chave), termina: t.fim, proxima: { nome: temporadaDe(t.fim).nome, estacao: estacaoDe(temporadaDe(t.fim).chave) }, precisa: PRECISA, xp: XP_ETAPA, bonus: XP_BORDA, completo: ok.has(COMPLETO),
  bordas: [...new Set(((bordas.results || []) as { temporada: string }[]).map(b => estacaoDe(b.temporada)))],
  etapas: ETAPAS.map(e => ({ id: e.id, nome: e.nome, meta: e.meta, pagina: e.pagina, progresso: Math.min(e.meta, Number(f[e.id])), resgatada: ok.has(e.id) })) };
};
/** O progresso é recontado na própria escrita. A quarta etapa entrega a borda junto. */
export const resgatarEtapa: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const eu = usuario.id, agora = Date.now(), t = temporadaDe(agora), etapa = ETAPAS.find(e => e.id === p.etapa);
 if (!etapa) throw new ErroApi('Essa etapa não existe.', 404);
 const [r, , , borda] = await loteAtomico(db, [
  sql`insert or ignore into desafios_temporada(usuario_id,temporada,etapa,criado_em) select ${eu},${t.chave},${etapa.id},${agora} where ${etapa.conta(eu, t.inicio, diaDe(t.inicio))}>=${etapa.meta} returning etapa`,
  sql`update usuarios set xp=xp+${XP_ETAPA} where id=${eu} and changes()>0`,
  registrarNivelAlcancado(eu, XP_ETAPA, DESTINO),
  sql`insert or ignore into desafios_temporada(usuario_id,temporada,etapa,criado_em) select ${eu},${t.chave},${COMPLETO},${agora}
   where (select count(*) from desafios_temporada where usuario_id=${eu} and temporada=${t.chave} and etapa<>${COMPLETO})>=${PRECISA} returning etapa`,
  sql`update usuarios set xp=xp+${XP_BORDA} where id=${eu} and changes()>0`,
  registrarNivelAlcancado(eu, XP_BORDA, DESTINO),
  avisar(eu, `desafio:${t.chave}`, 'Borda exclusiva liberada!', `Você completou o desafio de ${t.nome}. Ela já está no seu perfil, em Personalizar.`, '/?p=perfil', null,
   sql`exists(select 1 from desafios_temporada where usuario_id=${eu} and temporada=${t.chave} and etapa=${COMPLETO})`),
 ]);
 if (!r.results?.length) throw new ErroApi('Essa etapa ainda não terminou ou já foi resgatada.', 409);
 return { ok: true, borda: borda.results?.length ? estacaoDe(t.chave) : null };
};
