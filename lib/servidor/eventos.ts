import { exigirVoz } from './chat-regras';
import { comReacoes, reacoesSql } from './reacoes';
import { sql, type SQL } from 'drizzle-orm';
import { loteAtomico, type Db, type Usuario } from './permissoes';
import { ErroApi, identificador, inteiro } from './validacao';
import { contaReal, contarPrimeiras } from './primeira-vez';
import { registrarNivelAlcancado } from './notificacoes';
import { obterAcervo } from './catalogo-administrativo';
import { apagar, autorSql, comAutor, entrar, preparar, textoPublico, tituloValido, visivelPara, type Dados, type Escrita, type Leitura } from './comunidade-base';
import { semanaDe, temporadaAberta, temporadaDe, temporadaPor } from '../temporada';

type Missao = { id: string; nome: string; meta: number; pagina: string; conta: (eu: string, de: number, dia: string) => SQL };
const desde = (tabela: string, coluna: string, extra = '') => (eu: string, de: number) => sql`(select count(*) from ${sql.raw(tabela)} where ${sql.raw(coluna)}=${eu} and criado_em>=${de}${sql.raw(extra)})`;
export const MISSOES: readonly Missao[] = [
 { id: 'episodios', nome: 'Veja 3 episódios', meta: 3, pagina: 'catalogo', conta: contarPrimeiras('visto') },
 { id: 'chat', nome: 'Mande 5 mensagens no chat', meta: 5, pagina: 'comunidade', conta: (eu, _de, dia) => sql`(select coalesce(sum(total),0) from chat_contagem where usuario_id=${eu} and dia>=${dia})` },
 { id: 'favoritos', nome: 'Favorite 2 animes', meta: 2, pagina: 'catalogo', conta: contarPrimeiras('favorito') },
 { id: 'dias', nome: 'Volte em 4 dias', meta: 4, pagina: 'inicio', conta: (eu, _de, dia) => sql`(select count(*) from presencas where usuario_id=${eu} and dia>=${dia})` },
 { id: 'comentarios', nome: 'Comente 2 episódios', meta: 2, pagina: 'catalogo', conta: desde('comentarios_episodio', 'autor_id') },
 { id: 'jogos', nome: 'Jogue 2 partidas', meta: 2, pagina: 'jogos', conta: desde('jogos', 'usuario_id') },
 { id: 'recados', nome: 'Deixe um recado para alguém', meta: 1, pagina: 'comunidade', conta: desde('recados', 'autor_id', ' and alvo_id<>autor_id') },
 { id: 'notas', nome: 'Dê nota a 2 animes', meta: 2, pagina: 'listas', conta: contarPrimeiras('nota') },
 { id: 'clube', nome: 'Fale 3 vezes em um clube', meta: 3, pagina: 'clubes', conta: desde('clube_mensagens', 'autor_id') },
 { id: 'respostas', nome: 'Responda 2 tópicos', meta: 2, pagina: 'forum', conta: desde('respostas', 'autor_id', ' and oculto=0') },
];
export const XP_MISSAO = 20, XP_SEMANA = 40, POR_SEMANA = 4, SEMANA_PERFEITA = '_semana';
const PREFIXO = '_m:', TROCA = '_troca';
/** A semana começa em um ponto da roda e pula o que ninguém conseguiria cumprir agora. */
export function missoesDa(semana: number, impossiveis: ReadonlySet<string> = new Set()) {
 const inicio = ((semana * POR_SEMANA) % MISSOES.length + MISSOES.length) % MISSOES.length;
 return Array.from({ length: MISSOES.length }, (_, i) => MISSOES[(inicio + i) % MISSOES.length]).filter(m => !impossiveis.has(m.id)).slice(0, POR_SEMANA);
}
async function impossiveisPara(db: Db, eu: string) {
 const [f] = await db.all<{ episodios: number; topicos: number; pessoas: number }>(sql`select (select count(*) from (select 1 from episodios e where e.publicado=1 and e.arquivado=0 and not exists(select 1 from primeira_vez v where v.usuario_id=${eu} and v.tipo='visto' and v.alvo_id=e.id) limit 3)) episodios,
  (select count(*) from (select 1 from publicacoes where tipo='forum' and oculto=0 limit 2)) topicos,(select count(*) from (select 1 from usuarios where id<>${eu} and suspenso=0 limit 1)) pessoas`);
 return new Set([...(f.episodios < 3 ? ['episodios'] : []), ...(f.episodios < 1 ? ['comentarios'] : []), ...(f.topicos < 2 ? ['respostas'] : []), ...(f.pessoas < 1 ? ['recados'] : [])]);
}
/** As quatro da semana ficam guardadas por pessoa: publicar um episódio no meio dela não muda nada. */
async function minhasMissoes(db: Db, eu: string, semana: ReturnType<typeof semanaDe>) {
 const ler = async () => { const l = await db.all<{ missao: string }>(sql`select missao from missoes_concluidas where usuario_id=${eu} and semana=${semana.chave} and (substr(missao,1,3)=${PREFIXO} or missao=${TROCA}) order by criado_em`);
  return { trocou: l.some(x => x.missao === TROCA), lista: l.flatMap(x => MISSOES.find(m => PREFIXO + m.id === x.missao) || []) }; };
 let atual = await ler();
 if (!atual.lista.length) {
  const escolha = missoesDa(semana.numero, await impossiveisPara(db, eu));
  // Duas abas ao mesmo tempo sorteiam a mesma lista; só a primeira grava.
  await loteAtomico(db, [sql`insert or ignore into missoes_concluidas(usuario_id,semana,missao,criado_em) select u.id,${semana.chave},value,key from usuarios u,json_each(${JSON.stringify(escolha.map(m => PREFIXO + m.id))})
   where u.id=${eu} and not exists(select 1 from missoes_concluidas where usuario_id=${eu} and semana=${semana.chave} and substr(missao,1,3)=${PREFIXO})`]);
  atual = await ler();
 }
 return atual;
}
/** Quantas já podem ser pegas; vira o selo do atalho no perfil. */
export async function missoesProntas(db: Db, eu: string) {
 const semana = semanaDe(Date.now()), { lista } = await minhasMissoes(db, eu, semana);
 if (!lista.length) return 0;
 const [f] = await db.all<{ n: number }>(sql`select ${sql.join(lista.map(m => sql`(${m.conta(eu, semana.inicio, semana.chave)}>=${m.meta} and not exists(select 1 from missoes_concluidas where usuario_id=${eu} and semana=${semana.chave} and missao=${m.id}))`), sql`+`)} n`);
 return Number(f.n);
}
export const trocarMissao: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const eu = usuario.id, semana = semanaDe(Date.now()), { lista, trocou } = await minhasMissoes(db, eu, semana), sai = lista.find(m => m.id === p.missao);
 if (!sai) throw new ErroApi('Essa missão não é desta semana.', 404);
 if (trocou) throw new ErroApi('Você já trocou uma missão nesta semana.', 409);
 const fora = await impossiveisPara(db, eu), opcoes = MISSOES.filter(m => !lista.includes(m) && !fora.has(m.id));
 if (!opcoes.length) throw new ErroApi('Não há outra missão disponível agora.', 409);
 const entra = opcoes[crypto.getRandomValues(new Uint32Array(1))[0] % opcoes.length];
 const [r] = await loteAtomico(db, [
  sql`insert or ignore into missoes_concluidas(usuario_id,semana,missao,criado_em) select ${eu},${semana.chave},${TROCA},${Date.now()} where not exists(select 1 from missoes_concluidas where usuario_id=${eu} and semana=${semana.chave} and missao=${sai.id}) returning missao`,
  sql`update missoes_concluidas set missao=${PREFIXO + entra.id} where usuario_id=${eu} and semana=${semana.chave} and missao=${PREFIXO + sai.id} and changes()>0`,
 ]);
 if (!r.results?.length) throw new ErroApi('Essa missão já foi resgatada ou trocada.', 409);
 return { ok: true, nome: entra.nome };
};
export const lerMissoes: Leitura = async (db, visitante) => {
 const eu = entrar(visitante).id, semana = semanaDe(Date.now()), { lista, trocou } = await minhasMissoes(db, eu, semana);
 const [fatos, feitas, total] = await loteAtomico(db, [
  sql`select ${sql.join(lista.map(m => sql`${m.conta(eu, semana.inicio, semana.chave)} ${sql.raw(m.id)}`), sql`,`)}`,
  sql`select missao from missoes_concluidas where usuario_id=${eu} and semana=${semana.chave}`,
  sql`select count(*) n from missoes_concluidas where usuario_id=${eu} and missao=${SEMANA_PERFEITA}`,
 ]);
 const f = fatos.results?.[0] as Record<string, number>, ok = new Set(((feitas.results || []) as { missao: string }[]).map(m => m.missao));
 return { termina: semana.fim, semanasPerfeitas: Number((total.results?.[0] as { n: number }).n), xp: XP_MISSAO, bonus: XP_SEMANA, podeTrocar: !trocou,
  missoes: lista.map(m => ({ id: m.id, nome: m.nome, meta: m.meta, pagina: m.pagina, progresso: Math.min(m.meta, Number(f[m.id])), resgatada: ok.has(m.id) })) };
};
/** O progresso é recontado na própria escrita; o prêmio sai uma vez por semana. */
export const resgatarMissao: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const semana = semanaDe(Date.now()), eu = usuario.id, { lista } = await minhasMissoes(db, eu, semana), missao = lista.find(m => m.id === p.missao), agora = Date.now();
 if (!missao) throw new ErroApi('Essa missão não é desta semana.', 404);
 const ids = sql.join(lista.map(m => sql`${m.id}`), sql`,`);
 const [r, , , perfeita] = await loteAtomico(db, [
  sql`insert or ignore into missoes_concluidas(usuario_id,semana,missao,criado_em) select ${eu},${semana.chave},${missao.id},${agora} where ${missao.conta(eu, semana.inicio, semana.chave)}>=${missao.meta} returning missao`,
  sql`update usuarios set xp=xp+${XP_MISSAO} where id=${eu} and changes()>0`,
  registrarNivelAlcancado(eu, XP_MISSAO, '/?p=descobrir&aba=missoes'),
  sql`insert or ignore into missoes_concluidas(usuario_id,semana,missao,criado_em) select ${eu},${semana.chave},${SEMANA_PERFEITA},${agora}
   where (select count(*) from missoes_concluidas where usuario_id=${eu} and semana=${semana.chave} and missao in (${ids}))=${lista.length} returning missao`,
  sql`update usuarios set xp=xp+${XP_SEMANA} where id=${eu} and changes()>0`,
  registrarNivelAlcancado(eu, XP_SEMANA, '/?p=descobrir&aba=missoes'),
 ]);
 if (!r.results?.length) throw new ErroApi('Essa missão ainda não terminou ou já foi resgatada.', 409);
 return { ok: true, semanaPerfeita: !!perfeita.results?.length };
};

export const lerClubes: Leitura = async (db, usuario) => {
 const [r] = await loteAtomico(db, [sql`select titulo_id tituloId,count(*) membros,max(usuario_id=${usuario?.id || ''}) meu,
  (select count(*) from clube_mensagens m where m.titulo_id=c.titulo_id and m.criado_em>${Date.now() - 7 * 86_400_000}) semana from clube_membros c group by titulo_id`]);
 return { clubes: ((r.results || []) as { meu: number }[]).map(c => ({ ...c, meu: !!c.meu })) };
};
export const lerClube: Leitura = async (db, usuario, busca) => {
 const { id } = await tituloValido(db, busca.get('id')), eu = usuario?.id || '';
 const antes = Number(busca.get('antes')) || 0, leve = busca.get('leve') === '1';
 const [m] = await db.all<{ m: string }>(sql`select (select coalesce(max(criado_em),0)||':'||count(*) from clube_mensagens where titulo_id=${id})||':'||(select coalesce(max(r.criado_em),0)||':'||count(*) from reacoes r where r.lugar='clube' and r.alvo_id in (select id from clube_mensagens where titulo_id=${id} order by criado_em desc limit 31))||':'||(select count(*) from clube_membros where titulo_id=${id}) m`);
 if (!antes && busca.get('marca') === m.m) return { igual: true };
 const pontos = sql`(select count(*)*2 from clube_mensagens where titulo_id=${id} and autor_id=u.id)
  +(select count(*)*3 from comentarios_episodio c join episodios e on e.id=c.episodio_id where e.titulo_id=${id} and c.autor_id=u.id)
  +(select count(*) from primeira_vez v join episodios e on e.id=v.alvo_id where v.tipo='visto' and e.titulo_id=${id} and v.usuario_id=u.id)`;
 const [ranking, mensagens, meu, total] = await loteAtomico(db, [
  // O ranking é a parte pesada: só vem ao entrar, nunca nas atualizações da conversa.
  leve || antes ? sql`select 1 where 0` : sql`select ${pontos} pontos,${autorSql} from clube_membros m join usuarios u on u.id=m.usuario_id where m.titulo_id=${id} and ${visivelPara(eu)} order by pontos desc,m.criado_em limit 20`,
  sql`select m.id,m.corpo,m.spoiler,m.criado_em criadoEm,${reacoesSql('clube', sql`m.id`, eu)},${autorSql} from clube_mensagens m join usuarios u on u.id=m.autor_id where m.titulo_id=${id} and ${visivelPara(eu)} ${antes ? sql`and m.criado_em<${antes}` : sql``} order by m.criado_em desc limit 31`,
  sql`select 1 from clube_membros where titulo_id=${id} and usuario_id=${eu}`, sql`select count(*) n from clube_membros where titulo_id=${id}`,
 ]);
 return { tituloId: id, meu: !!meu.results?.length, membros: Number((total.results?.[0] as { n: number }).n),
  marca: m.m, mais: (mensagens.results?.length || 0) > 30, ...(leve || antes ? {} : { ranking: ((ranking.results || []) as { autor: string }[]).map(comAutor) }),
  mensagens: ((mensagens.results || []) as { autor: string; reacoes: string; spoiler: number }[]).slice(0, 30).map(l => ({ ...comReacoes(comAutor(l)), spoiler: !!l.spoiler })) };
};
export async function mudarClube(db: Db, usuario: Usuario, p: Dados) {
 await preparar(db, usuario, 20);
 const eu = usuario.id;
 if (p.operacao === 'apagar') return apagar(db, usuario, 'clube_mensagens', p.id);
 const { id } = await tituloValido(db, p.tituloId);
 if (p.operacao === 'entrar') await loteAtomico(db, [sql`insert or ignore into clube_membros(titulo_id,usuario_id,criado_em) values(${id},${eu},${Date.now()})`]);
 else if (p.operacao === 'sair') await loteAtomico(db, [sql`delete from clube_membros where titulo_id=${id} and usuario_id=${eu}`]);
 else if (p.operacao === 'mensagem') {
  const corpo = textoPublico(p.corpo, 'Mensagem', 500);
  await exigirVoz(db, usuario, corpo);
  const [r] = await loteAtomico(db, [sql`insert into clube_mensagens(id,titulo_id,autor_id,corpo,criado_em,spoiler) select ${crypto.randomUUID()},${id},${eu},${corpo},${Date.now()},${p.spoiler === true ? 1 : 0}
   where exists(select 1 from clube_membros where titulo_id=${id} and usuario_id=${eu}) returning id`]);
  if (!r.results?.length) throw new ErroApi('Entre no clube para conversar.', 403);
 } else throw new ErroApi('Operação inválida.');
 return { ok: true };
}

const XP_BOLAO = { primeiro: 100, podio: 40 };
/** Vence quem mais entrou em listas e favoritos na temporada, contando pessoas e não cliques. */
const podio = (inicio: number, fim: number) => sql`select titulo_id,count(distinct usuario_id) total from
 (select titulo_id,usuario_id from lista where criado_em>=${inicio} and criado_em<${fim} union all select titulo_id,usuario_id from favoritos where criado_em>=${inicio} and criado_em<${fim}) x
 where ${contaReal(sql`x.usuario_id`)} group by titulo_id order by total desc,titulo_id limit 3`;
async function apurar(db: Db, eu: string) {
 const atual = temporadaDe(Date.now()).chave;
 const abertas = await db.all<{ temporada: string }>(sql`select distinct temporada from bolao_palpites p where temporada<${atual} and not exists(select 1 from bolao_resultados r where r.temporada=p.temporada) limit 4`);
 for (const { temporada } of abertas) { const t = temporadaPor(temporada);
  await loteAtomico(db, [sql`insert or ignore into bolao_resultados(temporada,posicao,titulo_id,total) select ${temporada},row_number() over (order by total desc,titulo_id),titulo_id,total from (${podio(t.inicio, t.fim)})`]); }
 const premios = await db.all<{ temporada: string; xp: number }>(sql`select p.temporada,case r.posicao when 1 then ${XP_BOLAO.primeiro} else ${XP_BOLAO.podio} end xp from bolao_palpites p
  join bolao_resultados r on r.temporada=p.temporada and r.titulo_id=p.titulo_id where p.usuario_id=${eu} and not exists(select 1 from bolao_premios b where b.temporada=p.temporada and b.usuario_id=${eu})`);
 for (const { temporada, xp } of premios) await loteAtomico(db, [
  sql`insert or ignore into bolao_premios(temporada,usuario_id,xp,criado_em) values(${temporada},${eu},${xp},${Date.now()})`,
  sql`update usuarios set xp=xp+${xp} where id=${eu} and changes()>0`, registrarNivelAlcancado(eu, xp, '/?p=descobrir&aba=bolao')]);
}
export const lerBolao: Leitura = async (db, usuario) => {
 const eu = usuario?.id || '', aberta = temporadaAberta(Date.now()), atual = temporadaDe(Date.now());
 await apurar(db, eu);
 const [meus, palpites, parcial, resultado, premios] = await loteAtomico(db, [
  sql`select temporada,titulo_id tituloId from bolao_palpites where usuario_id=${eu} and temporada in (${aberta.chave},${atual.chave})`,
  sql`select titulo_id tituloId,count(*) total from bolao_palpites b where temporada=${aberta.chave} and (usuario_id=${eu} or ${contaReal(sql`b.usuario_id`)}) group by titulo_id order by total desc,titulo_id limit 5`,
  podio(atual.inicio, atual.fim),
  sql`select temporada,titulo_id tituloId,posicao,total from bolao_resultados where temporada=(select max(temporada) from bolao_resultados) order by posicao`,
  sql`select temporada,xp from bolao_premios where usuario_id=${eu} order by temporada desc limit 1`,
 ]);
 const m = (meus.results || []) as { temporada: string; tituloId: string }[], fim = (resultado.results || []) as { temporada: string }[];
 return { aberta, atual, meu: m.find(x => x.temporada === aberta.chave)?.tituloId || null, meuAtual: m.find(x => x.temporada === atual.chave)?.tituloId || null, xp: XP_BOLAO,
  palpites: palpites.results || [], parcial: ((parcial.results || []) as { titulo_id: string; total: number }[]).map(x => ({ tituloId: x.titulo_id, total: x.total })),
  resultado: fim.length ? { nome: temporadaPor(fim[0].temporada).nome, podio: fim } : null, premio: premios.results?.[0] || null };
};
export const palpitar: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const { id } = await tituloValido(db, p.tituloId), aberta = temporadaAberta(Date.now());
 await loteAtomico(db, [sql`insert into bolao_palpites(temporada,usuario_id,titulo_id,criado_em) values(${aberta.chave},${usuario.id},${id},${Date.now()})
  on conflict(temporada,usuario_id) do update set titulo_id=excluded.titulo_id,criado_em=excluded.criado_em`]);
 return { ok: true };
};

export const lerRetrospectiva: Leitura = async (db, visitante, busca) => {
 const usuario = entrar(visitante), eu = usuario.id, atual = new Date(Date.now() - 3 * 3_600_000).getUTCFullYear();
 const ano = busca.get('ano') ? inteiro(Number(identificador(busca.get('ano'))), 'Ano', 2020, atual) : atual;
 const de = Date.UTC(ano, 0, 1, 3), ate = Date.UTC(ano + 1, 0, 1, 3), no = (coluna: string) => sql`${sql.raw(coluna)}>=${de} and ${sql.raw(coluna)}<${ate}`;
 const [lista, fatos] = await loteAtomico(db, [
  sql`select titulo_id id,situacao,nota,episodios_vistos vistos from lista where usuario_id=${eu} and ${no('atualizado_em')} limit 1000`,
  sql`select (select count(*) from presencas where usuario_id=${eu} and dia like ${ano + '-%'}) dias,(select count(*) from conquistas_usuario where usuario_id=${eu} and ${no('obtida_em')}) emblemas,
   (select coalesce(sum(total),0) from chat_contagem where usuario_id=${eu} and dia like ${ano + '-%'})+(select count(*) from publicacoes where autor_id=${eu} and ${no('criado_em')})
    +(select count(*) from respostas where autor_id=${eu} and ${no('criado_em')})+(select count(*) from comentarios_episodio where autor_id=${eu} and ${no('criado_em')}) conversas,
   (select count(*) from jogos where usuario_id=${eu} and ${no('criado_em')}) jogos`,
 ]);
 const { catalogo } = await obterAcervo(db), titulos = new Map(catalogo.map(t => [t.id, t]));
 const itens = (lista.results || []) as { id: string; situacao: string; nota: number | null; vistos: number }[], generos = new Map<string, number>();
 let minutos = 0, episodios = 0;
 for (const i of itens) { const t = titulos.get(i.id); if (!t) continue; episodios += i.vistos; minutos += i.vistos * t.duracao; for (const g of t.generos) generos.set(g, (generos.get(g) || 0) + 1 + i.vistos); }
 const melhores = itens.filter(i => titulos.has(i.id)).sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0) || b.vistos - a.vistos).slice(0, 5).map(i => i.id);
 return { ano, nome: usuario.nome.includes('@') ? 'Membro Yokira' : usuario.nome, nivel: Math.floor(usuario.xp / 100) + 1, ...(fatos.results?.[0] as object), titulos: itens.length,
  concluidos: itens.filter(i => i.situacao === 'concluido').length, episodios, horas: Math.round(minutos / 60), melhores, generos: [...generos].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g) };
};
