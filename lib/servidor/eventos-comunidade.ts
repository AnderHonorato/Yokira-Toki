import { porInstantes } from './memoria';
import { sql, type SQL } from 'drizzle-orm';
import { TAMANHOS_CHAVE, LIMITES_PEDIDO, MES_VALIDO, MINIMO_TIER, chavePedido, escolherParecidos, janelasDaChave, mesDe, mesPor, mesSeguinte, montarChave, type EstadoPedido, type Mes, type VotoSomado } from '../eventos-comunidade';
import { semanaDe } from '../temporada';
import { obterAcervo } from './catalogo-administrativo';
import { lerRegras } from './chat-regras';
import { DIA, autorSql, comAutor, preparar, textoPublico, tituloValido, type Escrita, type Leitura } from './comunidade-base';
import { lerConfiguracao } from './configuracoes';
import { equipeAtiva, loteAtomico, podeModerar, type Db, type Usuario } from './permissoes';
import { ErroApi, identificador, inteiro, texto } from './validacao';

const linhas = <T>(r: { results?: unknown[] }) => (r.results || []) as T[];
const visiveis = async (db: Db) => (await obterAcervo(db)).catalogo;
/** Registro da equipe: só entra se a alteração logo antes dele aconteceu mesmo. */
const auditar = (autor: string, acao: string, tipo: string, alvo: string, motivo: string) => sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em)
 select ${crypto.randomUUID()},${autor},${acao},${tipo},${alvo},${motivo},${Date.now()} where changes()>0`;
async function exigir(db: Db, usuario: Usuario | null, apenasAdmin = false): Promise<Usuario> {
 const [ativa] = usuario ? await db.all(sql`select 1 where ${equipeAtiva(usuario.id, apenasAdmin)}`) : [];
 if (!usuario || !podeModerar(usuario) || !ativa) throw new ErroApi(apenasAdmin ? 'Só administradores podem fazer isso.' : 'Acesso à moderação indisponível.', 403);
 return usuario;
}

/* ---------- 1. Pedidos ---------- */
type Pedido = { id: string; nome: string; estado: EstadoPedido; resposta: string; tituloId: string | null; votos: number; meu: number };
const lerPedidos: Leitura = async (db, usuario) => {
 const eu = usuario?.id || '';
 const [abertos, prontos, meus] = await loteAtomico(db, [
  sql`select p.id,p.nome,count(*) votos,max(v.usuario_id=${eu}) meu from pedidos_anime p join pedidos_votos v on v.pedido_id=p.id where p.estado='aberto' group by p.id order by votos desc,p.criado_em limit 30`,
  sql`select id,nome,titulo_id tituloId from pedidos_anime where estado='atendido' order by atualizado_em desc limit 8`,
  sql`select count(*) n from pedidos_anime where autor_id=${eu} and criado_em>${Date.now() - 7 * DIA}`,
 ]);
 const acervo = new Set((await visiveis(db)).map(t => t.id));
 return { pedidos: linhas<Pedido>(abertos).map(p => ({ ...p, meu: !!p.meu })), atendidos: linhas<Pedido>(prontos).filter(p => p.tituloId && acervo.has(p.tituloId)),
  restam: Math.max(0, LIMITES_PEDIDO.porSemana - Number(linhas<{ n: number }>(meus)[0].n)) };
};
/** Um pedido juntado a outro continua valendo como apelido: quem pedir de novo cai no pedido certo. */
async function acharPedido(db: Db, onde: SQL) {
 const busca = (w: SQL) => db.all<{ id: string; nome: string; estado: EstadoPedido; resposta: string; tituloId: string | null }>(sql`select id,nome,estado,resposta,titulo_id tituloId from pedidos_anime where ${w}`);
 const [p] = await busca(onde);
 return p?.estado === 'junto' ? (await busca(sql`id=${p.resposta}`))[0] : p;
}
const votar = (db: Db, eu: string, id: string) => loteAtomico(db, [sql`insert or ignore into pedidos_votos(pedido_id,usuario_id,criado_em) select id,${eu},${Date.now()} from pedidos_anime where id=${id} and estado='aberto'
 and (select count(*) from pedidos_votos v join pedidos_anime p on p.id=v.pedido_id where v.usuario_id=${eu} and p.estado='aberto')<${LIMITES_PEDIDO.votos} returning pedido_id`,
 sql`select 1 from pedidos_votos where pedido_id=${id} and usuario_id=${eu}`]);
async function votarOuFalhar(db: Db, eu: string, id: string) {
 const [, meu] = await votar(db, eu, id);
 if (!meu.results?.length) throw new ErroApi(`Você já apoia ${LIMITES_PEDIDO.votos} pedidos. Tire um voto para dar outro.`, 409);
}
const pedirAnime: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario, 20);
 const nome = textoPublico(p.nome, 'Nome do anime', LIMITES_PEDIDO.nome).replace(/\s+/g, ' '), chave = chavePedido(nome), eu = usuario.id, agora = Date.now();
 if (chave.length < 2 || /https?:|www\.|\.(com|net|org|io|gg|tv)\b/i.test(nome)) throw new ErroApi('Escreva só o nome do anime.');
 const emPalavras = (t: string) => ` ${t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
 if ((await lerRegras(db)).palavras.some(v => emPalavras(nome).includes(emPalavras(v)))) throw new ErroApi('Esse nome tem uma palavra que não entra por aqui.');
 const acervo = await visiveis(db), jaTem = acervo.find(t => chavePedido(t.nome) === chave);
 if (jaTem) return { ok: true, tituloId: jaTem.id };
 const existente = await acharPedido(db, sql`chave=${chave}`);
 if (existente?.estado === 'atendido' && existente.tituloId && acervo.some(t => t.id === existente.tituloId)) return { ok: true, tituloId: existente.tituloId };
 if (existente && existente.estado !== 'aberto') throw new ErroApi(existente.resposta ? `A equipe já respondeu esse pedido: ${existente.resposta}` : 'A equipe já respondeu esse pedido.', 409);
 if (existente) { await votarOuFalhar(db, eu, existente.id); return { ok: true, id: existente.id, novo: false }; }
 // Dois pedidos iguais ao mesmo tempo: o nome é único no banco, então o segundo só vota no primeiro.
 await loteAtomico(db, [sql`insert or ignore into pedidos_anime(id,nome,chave,autor_id,criado_em,atualizado_em) select ${crypto.randomUUID()},${nome},${chave},${eu},${agora},${agora}
  where (select count(*) from pedidos_anime where autor_id=${eu} and criado_em>${agora - 7 * DIA})<${LIMITES_PEDIDO.porSemana}`]);
 const feito = await acharPedido(db, sql`chave=${chave}`);
 if (!feito) throw new ErroApi(`São até ${LIMITES_PEDIDO.porSemana} pedidos novos por semana. Você ainda pode votar nos que já existem.`, 429);
 await votarOuFalhar(db, eu, feito.id);
 return { ok: true, id: feito.id, novo: true };
};
const votarPedido: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const pedido = await acharPedido(db, sql`id=${identificador(p.id)}`);
 if (pedido?.estado !== 'aberto') throw new ErroApi('Esse pedido já foi respondido.', 409);
 if (p.votar === false) await loteAtomico(db, [sql`delete from pedidos_votos where pedido_id=${pedido.id} and usuario_id=${usuario.id}`]);
 else await votarOuFalhar(db, usuario.id, pedido.id);
 return { ok: true };
};
const lerPedidosEquipe: Leitura = async (db, quem, busca) => {
 await exigir(db, quem);
 const estado = ['aberto', 'atendido', 'recusado'].includes(busca.get('estado') || '') ? busca.get('estado')! : 'aberto', chave = chavePedido((busca.get('busca') || '').slice(0, 80));
 const [lista, totais] = await loteAtomico(db, [
  sql`select p.id,p.nome,p.estado,p.resposta,p.titulo_id tituloId,p.criado_em criadoEm,(select count(*) from pedidos_votos v where v.pedido_id=p.id) votos,
   (select count(*) from pedidos_anime j where j.estado='junto' and j.resposta=p.id) juntos,${autorSql}
   from pedidos_anime p left join usuarios u on u.id=p.autor_id where p.estado=${estado} and (${chave}='' or instr(p.chave,${chave})>0) order by votos desc,p.criado_em limit 60`,
  sql`select estado,count(*) n from pedidos_anime where estado<>'junto' group by estado`,
 ]);
 return { pedidos: linhas<{ autor: string }>(lista).map(comAutor).map(p => ({ ...p, autor: p.autor.id ? p.autor : null })), totais: Object.fromEntries(linhas<{ estado: string; n: number }>(totais).map(t => [t.estado, t.n])) };
};
const responderPedido: Escrita = async (db, usuario, p) => {
 await exigir(db, usuario);
 const id = identificador(p.id), agora = Date.now(), pode = equipeAtiva(usuario.id);
 const mudou = (r: { results?: unknown[] }) => { if (!r.results?.length) throw new ErroApi('Esse pedido já foi respondido ou não existe mais.', 409); return { ok: true }; };
 /** Um aviso por pessoa que votou, e só se a resposta valeu. Quem da equipe respondeu não aparece. */
 const avisarQuemVotou = (estado: EstadoPedido, titulo: string, descricao: string, destino: string) => sql`insert or ignore into avisos(id,usuario_id,evento,titulo,descricao,destino,autor_id,criado_em)
  select lower(hex(randomblob(16))),v.usuario_id,${`pedido:${id}:${agora}`},${titulo},${descricao},${destino},null,${agora} from pedidos_votos v join pedidos_anime p on p.id=v.pedido_id
  where v.pedido_id=${id} and p.estado=${estado} and p.atualizado_em=${agora}`;
 const responder = (estado: EstadoPedido, resposta: string, tituloId: string | null) => sql`update pedidos_anime set estado=${estado},resposta=${resposta},titulo_id=${tituloId},atualizado_em=${agora} where id=${id} and estado='aberto' and ${pode} returning id`;
 if (p.op === 'atender') {
  const titulo = await tituloValido(db, p.tituloId);
  const [r] = await loteAtomico(db, [responder('atendido', '', titulo.id), auditar(usuario.id, 'pedido-atender', 'pedido', id, `Atendido com ${titulo.nome}.`),
   avisarQuemVotou('atendido', 'Seu pedido chegou!', `${titulo.nome} já está no acervo.`, `/?p=titulo&id=${encodeURIComponent(titulo.id)}`)]);
  return mudou(r);
 }
 if (p.op === 'recusar') {
  const resposta = texto(p.resposta, 'Resposta', 3, 200), [pedido] = await db.all<{ nome: string }>(sql`select nome from pedidos_anime where id=${id}`);
  const [r] = await loteAtomico(db, [responder('recusado', resposta, null), auditar(usuario.id, 'pedido-recusar', 'pedido', id, resposta),
   avisarQuemVotou('recusado', `Sobre o pedido de ${pedido?.nome || 'anime'}`, resposta, '/?p=descobrir&aba=pedidos')]);
  return mudou(r);
 }
 if (p.op === 'reabrir') {
  const [r] = await loteAtomico(db, [sql`update pedidos_anime set estado='aberto',resposta='',titulo_id=null,atualizado_em=${agora} where id=${id} and estado in ('atendido','recusado') and ${pode} returning id`,
   auditar(usuario.id, 'pedido-reabrir', 'pedido', id, 'Pedido aberto de novo.')]);
  return mudou(r);
 }
 if (p.op === 'juntar') {
  const destino = identificador(p.destinoId), aberto = (qual: string) => sql`exists(select 1 from pedidos_anime where id=${qual} and estado='aberto')`;
  if (destino === id) throw new ErroApi('Escolha outro pedido para juntar.');
  const [r] = await loteAtomico(db, [
   sql`update pedidos_anime set estado='junto',resposta=${destino},atualizado_em=${agora} where id=${id} and estado='aberto' and ${aberto(destino)} and ${pode} returning id`,
   auditar(usuario.id, 'pedido-juntar', 'pedido', id, `Juntado ao pedido ${destino}.`),
   sql`insert or ignore into pedidos_votos(pedido_id,usuario_id,criado_em) select ${destino},usuario_id,criado_em from pedidos_votos where pedido_id=${id} and exists(select 1 from pedidos_anime where id=${id} and estado='junto' and resposta=${destino})`,
   sql`delete from pedidos_votos where pedido_id=${id} and exists(select 1 from pedidos_anime where id=${id} and estado='junto' and resposta=${destino})`,
   sql`update pedidos_anime set resposta=${destino} where estado='junto' and resposta=${id} and exists(select 1 from pedidos_anime where id=${id} and estado='junto' and resposta=${destino})`,
  ]);
  return mudou(r);
 }
 if (p.op === 'excluir') {
  const [r] = await loteAtomico(db, [sql`delete from pedidos_anime where id=${id} and estado<>'junto' and ${pode} returning id`, auditar(usuario.id, 'pedido-excluir', 'pedido', id, 'Pedido excluído.'),
   sql`delete from pedidos_anime where estado='junto' and resposta=${id} and not exists(select 1 from pedidos_anime p where p.id=${id})`]);
  return mudou(r);
 }
 throw new ErroApi('Ação desconhecida.');
};

/* ---------- 2. Anime da semana ---------- */
type Concorrentes = { semanas: Record<string, string[]> };
const semanaVizinha = (passo: number) => { const s = semanaDe(Date.now()); return passo ? semanaDe(s.inicio + passo * 7 * DIA + DIA) : s; };
/** Sem escolha da equipe, o acervo visível inteiro concorre. */
const concorrentesDe = (c: Concorrentes, semana: string, acervo: string[]) => { const lista = c.semanas[semana], ok = lista && acervo.filter(id => lista.includes(id)); return ok?.length ? ok : null; };
/** Empate: vence quem chegou primeiro ao total. */
const somarSemana = (semana: string) => sql`select titulo_id tituloId,count(*) total from semana_votos where semana=${semana} group by titulo_id order by total desc,max(criado_em),titulo_id`;
type Soma = { tituloId: string; total: number };
async function semana(db: Db, eu: string) {
 const atual = semanaVizinha(0), passada = semanaVizinha(-1);
 const [acervo, config, [agora, antes, meu]] = await Promise.all([visiveis(db), lerConfiguracao<Concorrentes>(db, 'anime-semana', { semanas: {} }),
  loteAtomico(db, [somarSemana(atual.chave), somarSemana(passada.chave), sql`select titulo_id tituloId from semana_votos where semana=${atual.chave} and usuario_id=${eu}`])]);
 const ids = acervo.map(t => t.id), valem = (lista: Soma[], chave: string) => { const ok = new Set(concorrentesDe(config, chave, ids) || ids); return lista.filter(l => ok.has(l.tituloId)); };
 const parcial = valem(linhas<Soma>(agora), atual.chave), anterior = valem(linhas<Soma>(antes), passada.chave), voto = linhas<Soma>(meu)[0]?.tituloId, concorrentes = concorrentesDe(config, atual.chave, ids);
 return { termina: atual.fim, concorrentes, parcial, anterior, meu: voto && (concorrentes || ids).includes(voto) ? voto : null, votos: parcial.reduce((s, l) => s + l.total, 0), ids, config, atual };
}
const lerSemana: Leitura = async (db, usuario) => {
 const s = await semana(db, usuario?.id || '');
 return { termina: s.termina, concorrentes: s.concorrentes, parcial: s.parcial.slice(0, 6), votos: s.votos, meu: s.meu, campeao: s.anterior[0] || null };
};
const votarSemana: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 const { id } = await tituloValido(db, p.tituloId), atual = semanaVizinha(0), config = await lerConfiguracao<Concorrentes>(db, 'anime-semana', { semanas: {} });
 const lista = config.semanas[atual.chave];
 if (lista && !lista.includes(id) && concorrentesDe(config, atual.chave, (await visiveis(db)).map(t => t.id))) throw new ErroApi('Esse anime não concorre nesta semana.', 409);
 await loteAtomico(db, [sql`insert into semana_votos(semana,usuario_id,titulo_id,criado_em) values(${atual.chave},${usuario.id},${id},${Date.now()})
  on conflict(semana,usuario_id) do update set titulo_id=excluded.titulo_id,criado_em=excluded.criado_em where titulo_id<>excluded.titulo_id`]);
 return { ok: true };
};
const lerSemanaEquipe: Leitura = async (db, quem) => {
 await exigir(db, quem, true);
 const s = await semana(db, ''), proxima = semanaVizinha(1);
 const historico = await db.all<{ semana: string; votos: number }>(sql`select semana,count(*) votos from semana_votos where semana>=${semanaVizinha(-8).chave} group by semana order by semana desc`);
 return { termina: s.termina, atual: s.atual.chave, proxima: proxima.chave, parcial: s.parcial, votos: s.votos, campeao: s.anterior[0] || null, historico,
  concorrentes: { [s.atual.chave]: s.concorrentes || [], [proxima.chave]: concorrentesDe(s.config, proxima.chave, s.ids) || [] } };
};
const escolherConcorrentes: Escrita = async (db, usuario, p) => {
 await exigir(db, usuario, true);
 const chave = texto(p.semana, 'Semana', 10, 10), aceitas = [semanaVizinha(0).chave, semanaVizinha(1).chave];
 if (!aceitas.includes(chave)) throw new ErroApi('Escolha esta semana ou a próxima.');
 const titulos = await listaDeTitulos(db, p.titulos, 0, 60);
 if (titulos.length === 1) throw new ErroApi('Escolha pelo menos dois animes, ou nenhum para liberar o acervo todo.');
 const config = await lerConfiguracao<Concorrentes>(db, 'anime-semana', { semanas: {} }), corte = semanaVizinha(-2).chave;
 const semanas = Object.fromEntries(Object.entries({ ...config.semanas, [chave]: titulos }).filter(([s, l]) => s >= corte && l.length));
 const [r] = await loteAtomico(db, [sql`insert into configuracoes(chave,valor,atualizado_em) select 'anime-semana',${JSON.stringify({ semanas })},${Date.now()} where ${equipeAtiva(usuario.id, true)}
   on conflict(chave) do update set valor=excluded.valor,atualizado_em=excluded.atualizado_em returning chave`,
  auditar(usuario.id, 'semana-concorrentes', 'semana', chave, titulos.length ? `${titulos.length} animes escolhidos para a votação.` : 'Acervo inteiro liberado para a votação.')]);
 if (!r.results?.length) throw new ErroApi('Só administradores podem fazer isso.', 403);
 return { ok: true };
};
async function listaDeTitulos(db: Db, valor: unknown, min: number, max: number) {
 if (!Array.isArray(valor) || valor.length < min || valor.length > max) throw new ErroApi('Lista de animes inválida.');
 const ids = valor.map(identificador), acervo = new Set((await visiveis(db)).map(t => t.id));
 if (new Set(ids).size !== ids.length) throw new ErroApi('Tem anime repetido na lista.');
 if (ids.some(id => !acervo.has(id))) throw new ErroApi('Um dos animes não está mais no acervo.', 404);
 return ids;
}

/* ---------- 3. Mata-mata do mês ---------- */
type LinhaMata = { mes: string; nome: string; participantes: string; criadoEm: number; campeaoId: string | null };
const colunasMata = sql`mes,nome,participantes,criado_em criadoEm,campeao_id campeaoId`;
/** Os mais queridos: gente diferente com o anime na lista ou nos favoritos; a nota completa a conta. */
async function maisQueridos(db: Db) {
 const queridos = await db.all<{ id: string; n: number }>(sql`select titulo_id id,count(distinct usuario_id) n from (select titulo_id,usuario_id from lista where situacao<>'abandonado' union all select titulo_id,usuario_id from favoritos) group by titulo_id order by n desc limit 200`);
 const peso = new Map(queridos.map(q => [q.id, q.n]));
 return (await visiveis(db)).filter(t => t.status !== 'Em breve').sort((a, b) => (peso.get(b.id) || 0) - (peso.get(a.id) || 0) || b.nota - a.nota || a.id.localeCompare(b.id)).map(t => t.id);
}
const abrirChave = (linha: LinhaMata, votos: VotoSomado[], agora: number) => {
 const participantes = JSON.parse(linha.participantes) as string[], janelas = janelasDaChave(mesPor(linha.mes), linha.criadoEm, Math.log2(participantes.length));
 return janelas && montarChave(participantes, votos, janelas, agora);
};
const votosDaChave = (mes: string) => sql`select rodada,confronto,titulo_id tituloId,count(*) total from mata_votos where mes=${mes} group by rodada,confronto,titulo_id`;
/** Primeira visita do mês sem chave pronta. O mês é único no banco: duas visitas juntas criam uma chave só. */
async function garantirChave(db: Db, mes: Mes, agora: number) {
 const ler = async () => (await db.all<LinhaMata>(sql`select ${colunasMata} from mata_matas where mes=${mes.chave}`))[0];
 const pronta = await ler();
 if (pronta) return pronta;
 const ids = await maisQueridos(db), tamanho = [16, 8].find(n => ids.length >= n && janelasDaChave(mes, agora, Math.log2(n)));
 if (!tamanho) return null;
 await loteAtomico(db, [sql`insert or ignore into mata_matas(mes,nome,participantes,criado_em) values(${mes.chave},'Mata-mata do mês',${JSON.stringify(ids.slice(0, tamanho))},${agora})`]);
 return ler();
}
/** Guarda o campeão das chaves que já terminaram. */
async function coroar(db: Db, agora: number) {
 const pendentes = await db.all<LinhaMata>(sql`select ${colunasMata} from mata_matas where campeao_id is null and mes<=${mesDe(agora).chave} order by mes limit 3`);
 for (const linha of pendentes) {
  const [r] = await loteAtomico(db, [votosDaChave(linha.mes)]), campeao = abrirChave(linha, linhas<VotoSomado>(r), agora)?.campeao;
  if (campeao) await loteAtomico(db, [sql`update mata_matas set campeao_id=${campeao} where mes=${linha.mes} and campeao_id is null and criado_em=${linha.criadoEm} and participantes=${linha.participantes}`]);
 }
}
const historicoMata = sql`select mes,nome,campeao_id campeaoId from mata_matas where campeao_id is not null order by mes desc limit 12`;
const lerMata: Leitura = async (db, usuario) => {
 const agora = Date.now(), mes = mesDe(agora), linha = await garantirChave(db, mes, agora);
 await coroar(db, agora);
 const [votos, meus, antigos] = await loteAtomico(db, [votosDaChave(mes.chave), sql`select rodada,confronto,titulo_id tituloId from mata_votos where mes=${mes.chave} and usuario_id=${usuario?.id || ''}`, historicoMata]);
 const chave = linha && abrirChave(linha, linhas<VotoSomado>(votos), agora), meu = new Map(linhas<VotoSomado>(meus).map(v => [`${v.rodada}-${v.confronto}`, v.tituloId]));
 // Enquanto a rodada está aberta, a parcial só aparece para quem já votou naquele confronto.
 for (const r of chave?.rodadas || []) if (r.estado !== 'encerrada') r.confrontos.forEach((c, i) => { if (!meu.has(`${r.rodada}-${i}`)) { c.votosA = null; c.votosB = null; } });
 return { mes: mes.nome, nome: linha?.nome || 'Mata-mata do mês', proximoEm: mes.fim, chave: chave || null, meus: Object.fromEntries(meu),
  historico: linhas<{ mes: string; nome: string; campeaoId: string }>(antigos).map(h => ({ ...h, rotulo: mesPor(h.mes).nome })) };
};
const votarMata: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario, 60);
 const agora = Date.now(), mes = mesDe(agora), rodada = inteiro(p.rodada, 'Rodada', 1, 4), confronto = inteiro(p.confronto, 'Confronto', 0, 7), { id } = await tituloValido(db, p.tituloId);
 const [linha] = await db.all<LinhaMata>(sql`select ${colunasMata} from mata_matas where mes=${mes.chave}`), [somados] = await loteAtomico(db, [votosDaChave(mes.chave)]);
 const chave = linha && abrirChave(linha, linhas<VotoSomado>(somados), agora);
 if (!chave || chave.aberta !== rodada) throw new ErroApi('Essa rodada não está aberta agora.', 409);
 const c = chave.rodadas[rodada - 1].confrontos[confronto];
 if (!c || (c.a !== id && c.b !== id)) throw new ErroApi('Esse anime não está nesse confronto.', 409);
 const [r] = await loteAtomico(db, [sql`insert into mata_votos(mes,rodada,confronto,usuario_id,titulo_id,criado_em) select ${mes.chave},${rodada},${confronto},${usuario.id},${id},${agora}
   where exists(select 1 from mata_matas where mes=${mes.chave} and criado_em=${linha.criadoEm} and participantes=${linha.participantes})
   on conflict(mes,rodada,confronto,usuario_id) do update set titulo_id=excluded.titulo_id,criado_em=excluded.criado_em returning titulo_id`, votosDaChave(mes.chave)]);
 if (!r.results?.length) throw new ErroApi('A chave acabou de mudar. Abra de novo para votar.', 409);
 return { ok: true };
};
const lerMataEquipe: Leitura = async (db, quem) => {
 await exigir(db, quem, true);
 const agora = Date.now(), mes = mesDe(agora), proximo = mesSeguinte(mes);
 const [chaves, votos, antigos] = await loteAtomico(db, [sql`select ${colunasMata} from mata_matas where mes in (${mes.chave},${proximo.chave})`, votosDaChave(mes.chave), historicoMata]);
 const ver = (m: Mes) => {
  const linha = linhas<LinhaMata>(chaves).find(c => c.mes === m.chave), somados = m === mes ? linhas<VotoSomado>(votos) : [];
  const tamanhos = TAMANHOS_CHAVE.filter(n => janelasDaChave(m, agora, Math.log2(n)));
  return { mes: m.chave, rotulo: m.nome, tamanhos, nome: linha?.nome || '', participantes: linha ? JSON.parse(linha.participantes) as string[] : [], votos: somados.reduce((s, v) => s + v.total, 0), chave: linha ? abrirChave(linha, somados, agora) : null };
 };
 return { atual: ver(mes), proximo: ver(proximo), sugestao: (await maisQueridos(db)).slice(0, 16), historico: linhas<{ mes: string }>(antigos).map(h => ({ ...h, rotulo: mesPor(h.mes).nome })) };
};
const montarMata: Escrita = async (db, usuario, p) => {
 await exigir(db, usuario, true);
 const agora = Date.now(), atual = mesDe(agora), chave = texto(p.mes, 'Mês', 7, 7), mes = MES_VALIDO.test(chave) ? mesPor(chave) : atual;
 if (chave !== atual.chave && chave !== mesSeguinte(atual).chave) throw new ErroApi('Escolha este mês ou o próximo.');
 const nome = textoPublico(p.nome, 'Nome', 60), pode = equipeAtiva(usuario.id, true);
 if (p.op === 'renomear') {
  const [r] = await loteAtomico(db, [sql`update mata_matas set nome=${nome} where mes=${chave} and ${pode} returning mes`, auditar(usuario.id, 'mata-renomear', 'mata-mata', chave, `Novo nome: ${nome}.`)]);
  if (!r.results?.length) throw new ErroApi('Monte a chave antes de dar um nome.', 404);
  return { ok: true };
 }
 if (p.op !== 'montar') throw new ErroApi('Ação desconhecida.');
 const ids = await listaDeTitulos(db, p.participantes, 8, 16), refazer = p.refazer === true ? 1 : 0, participantes = JSON.stringify(ids);
 if (!TAMANHOS_CHAVE.some(n => n === ids.length)) throw new ErroApi('A chave tem 8 ou 16 animes.');
 if (!janelasDaChave(mes, agora, Math.log2(ids.length))) throw new ErroApi('Faltam poucos dias para essa chave caber no mês. Monte a do próximo.', 409);
 const [antes] = await db.all<LinhaMata>(sql`select ${colunasMata} from mata_matas where mes=${chave}`), aberta = antes && chave === atual.chave ? abrirChave(antes, [], agora)?.aberta : 1;
 if (!refazer && antes && aberta !== 1) throw new ErroApi('Esse mata-mata já começou. Para trocar os animes, use Refazer.', 409);
 // A chave nova começa a contar de agora. Com votos, só troca se a pessoa confirmou que quer refazer.
 const [r] = await loteAtomico(db, [
  sql`insert into mata_matas(mes,nome,participantes,criado_em) select ${chave},${nome},${participantes},${agora} where ${pode}
   on conflict(mes) do update set nome=excluded.nome,participantes=excluded.participantes,criado_em=excluded.criado_em,campeao_id=null
   where ${refazer}=1 or not exists(select 1 from mata_votos v where v.mes=mata_matas.mes) returning mes`,
  auditar(usuario.id, refazer ? 'mata-refazer' : 'mata-montar', 'mata-mata', chave, `${nome}: ${ids.length} animes.`),
  sql`delete from mata_votos where mes=${chave} and exists(select 1 from mata_matas where mes=${chave} and criado_em=${agora} and participantes=${participantes}) and ${refazer}=1 and ${pode}`,
 ]);
 if (!r.results?.length) throw new ErroApi('Esse mata-mata já tem votos. Para trocar os animes, use Refazer.', 409);
 return { ok: true };
};

/* ---------- 4. Se gostou de X, veja Y ---------- */
const lerParecidos: Leitura = async (db, _usuario, busca) => {
 const titulo = await tituloValido(db, busca.get('id')), id = titulo.id;
 // Tier list só conta quando é pública e o anime está na metade de cima. Sai daqui apenas a soma, nunca quem.
 const noTopo = sql`json_each(t.faixas) f,json_each(f.value,'$.itens') i where t.publica=1 and f.key*2<json_array_length(t.faixas)`;
 const comum = await porInstantes(`parecidos:${id}`, 600_000, async () => (await loteAtomico(db, [sql`with fas as (select usuario_id from lista where titulo_id=${id} and situacao<>'abandonado' union select usuario_id from favoritos where titulo_id=${id}
   union select t.usuario_id from tier_lists t,${noTopo} and instr(t.faixas,${JSON.stringify(id)})>0 and i.value=${id} limit 300)
  select titulo_id tituloId,count(distinct usuario_id) pessoas from (
   select l.titulo_id,l.usuario_id from lista l join fas on fas.usuario_id=l.usuario_id where l.situacao<>'abandonado' union all select v.titulo_id,v.usuario_id from favoritos v join fas on fas.usuario_id=v.usuario_id
   union all select i.value,t.usuario_id from fas join tier_lists t on t.usuario_id=fas.usuario_id,${noTopo})
  where titulo_id<>${id} group by titulo_id order by pessoas desc limit 60`]))[0]);
 return { parecidos: escolherParecidos(titulo, await visiveis(db), linhas<{ tituloId: string; pessoas: number }>(comum)) };
};

/* ---------- 5. Média das tier lists ---------- */
/** Cada pessoa vale um, mesmo com várias listas; faixas de tamanhos diferentes entram na mesma régua de 0 a 1. */
const lerMediaTier: Leitura = async db => {
 const r = await porInstantes('tier-media', 600_000, async () => (await loteAtomico(db, [sql`select titulo_id id,avg(posicao) media,count(*) pessoas from (
   select t.usuario_id,i.value titulo_id,avg(f.key*1.0/(json_array_length(t.faixas)-1)) posicao from (select t.usuario_id,t.faixas from tier_lists t join usuarios u on u.id=t.usuario_id where t.publica=1 and u.suspenso=0 order by t.atualizado_em desc limit 500) t,
    json_each(t.faixas) f,json_each(f.value,'$.itens') i group by t.usuario_id,i.value)
  group by titulo_id having count(*)>=${MINIMO_TIER} order by media limit 300`]))[0]);
 const acervo = new Set((await visiveis(db)).map(t => t.id));
 return { minimo: MINIMO_TIER, medias: linhas<{ id: string; media: number; pessoas: number }>(r).filter(m => acervo.has(m.id)).map(m => ({ ...m, media: Math.round(m.media * 1000) / 1000 })) };
};

/** Ações da equipe. Quem não é da equipe recebe a mesma resposta de uma ação que não existe. */
export const leiturasEquipe: Record<string, Leitura> = { 'pedidos-equipe': lerPedidosEquipe, 'semana-equipe': lerSemanaEquipe, 'mata-equipe': lerMataEquipe };
export const escritasEquipe: Record<string, Escrita> = { 'pedido-responder': responderPedido, 'semana-concorrentes': escolherConcorrentes, 'mata-montar': montarMata };
/** Ações abertas a visitantes ou membros. */
export const leituras: Record<string, Leitura> = { pedidos: lerPedidos, 'anime-semana': lerSemana, 'mata-mata': lerMata, parecidos: lerParecidos, 'tier-media': lerMediaTier };
export const escritas: Record<string, Escrita> = { 'pedir-anime': pedirAnime, 'pedido-votar': votarPedido, 'semana-votar': votarSemana, 'mata-votar': votarMata };
