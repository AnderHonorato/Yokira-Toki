import { sql, type SQL } from 'drizzle-orm';
import { FORMATOS, LIMITES_AVISO, TONS, soAdministrador, type Comunicado, type ComunicadoAdmin, type ComunicadoVigente, type Formato, type Tom } from '../comunicados';
import { origemNotificacao } from '../notificacoes';
import { lerDestino, montarDestino, sitePublico } from '../site-config';
import { obterAparencia } from './aparencia';
import { avisar, DIA, entrar, preparar, textoPublico, type Dados, type Escrita, type Leitura } from './comunidade-base';
import { equipeAtiva, loteAtomico, type Db, type Usuario } from './permissoes';
import { conferirImagemAcervo, lerSiteOuFalhar } from './site';
import { ErroApi, identificador, texto } from './validacao';

/** Linhas por ida ao banco: cabe com folga no plano grátis do D1. */
export const LOTE_SINO = 400;
type Linha = Comunicado & { publico: string; inicioEm: number; fimEm: number | null; ativo: number; autorId: string; criadoEm: number };
const evento = (id: string) => `comunicado:${id}`;
const colunas = sql`c.id,c.titulo,c.corpo,c.formato,c.tom,c.publico,c.destino,c.rotulo,c.imagem,c.inicio_em inicioEm,c.fim_em fimEm,c.ativo,c.autor_id autorId,c.criado_em criadoEm`;
const vigente = (agora: number) => sql`c.ativo=1 and c.inicio_em<=${agora} and (c.fim_em is null or c.fim_em>${agora})`;
const descricaoSino = (c: Pick<Linha, 'corpo' | 'titulo'>) => c.corpo || c.titulo;

/** As faixas no ar e as janelas que a pessoa ainda não fechou. O sino agendado chega aqui, na primeira visita depois da hora marcada. */
export async function listarVigentes(db: Db, usuario: Usuario | null, agora = Date.now()): Promise<ComunicadoVigente[]> {
 const id = usuario?.id || '', linhas = await db.all<Linha & { feito: number; visto: number }>(sql`select ${colunas},case when c.formato='sino'
   then exists(select 1 from avisos a where a.usuario_id=${id} and a.evento='comunicado:'||c.id)
   when c.formato='faixa' then 0
   else exists(select 1 from comunicados_vistos v where v.comunicado_id=c.id and v.usuario_id=${id} and v.fechado_em is not null) end feito,
   exists(select 1 from comunicados_vistos v where v.comunicado_id=c.id and v.usuario_id=${id}) visto
  from comunicados c where ${vigente(agora)} and (c.publico='todos' or (${id}<>'' and c.publico in ('logados',${'pessoa:' + id}))) order by c.inicio_em desc limit 40`);
 const novos = linhas.filter(l => !l.feito);
 if (usuario && !usuario.suspenso) {
  const sinos = novos.filter(l => l.formato === 'sino');
  if (sinos.length) await loteAtomico(db, sinos.map(s => avisar(id, evento(s.id), s.titulo, descricaoSino(s), s.destino, null)));
 }
 return novos.filter(l => l.formato !== 'sino').slice(0, 10).map(c => ({ id: c.id, titulo: c.titulo, corpo: c.corpo, formato: c.formato, tom: c.tom, destino: c.destino, rotulo: c.rotulo, imagem: c.imagem, visto: !!c.visto }));
}
/** Uma consulta só para manter o site aberto em dia: cenário, configuração e avisos. */
const vivo: Leitura = async (db, usuario, busca) => {
 const [aparencia, site, avisos] = await Promise.all([obterAparencia(db).catch(() => null), lerSiteOuFalhar(db).catch(() => null), listarVigentes(db, usuario).catch(() => null)]);
 return { ...(aparencia ? { aparencia } : {}), ...(site && busca.get('v') !== String(site.atualizadoEm) ? { site: sitePublico(site) } : {}), ...(avisos ? { comunicados: avisos } : {}) };
};
const ver: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario, 60);
 const id = identificador(p.id), agora = Date.now(), fechou = p.fechar === true ? agora : null;
 await loteAtomico(db, [sql`insert into comunicados_vistos(comunicado_id,usuario_id,visto_em,fechado_em) select c.id,${usuario.id},${agora},${fechou} from comunicados c where c.id=${id} and c.formato<>'sino'
  on conflict(comunicado_id,usuario_id) do update set fechado_em=coalesce(comunicados_vistos.fechado_em,excluded.fechado_em)`]);
 return { ok: true };
};

const situacao = (c: Linha, agora: number): ComunicadoAdmin['situacao'] => !c.ativo || (c.fimEm !== null && c.fimEm <= agora) ? 'encerrado' : c.inicioEm > agora ? 'agendado' : 'ativo';
const listar: Leitura = async (db, pessoa) => {
 const usuario = entrar(pessoa), agora = Date.now(), admin = usuario.papel === 'administrador';
 const linhas = await db.all<Linha & { vistos: number; fechados: number; autor: string; handle: string | null }>(sql`select ${colunas},
   (select count(*) from comunicados_vistos v where v.comunicado_id=c.id) vistos,(select count(*) from comunicados_vistos v where v.comunicado_id=c.id and v.fechado_em is not null) fechados,
   coalesce((select case when instr(nome,'@')>0 then 'Equipe' else nome end from usuarios where id=c.autor_id),'Equipe') autor,
   (select handle from perfis_sociais where usuario_id=substr(c.publico,8)) handle
  from comunicados c order by c.ativo desc,c.inicio_em desc limit 60`);
 const sinos = linhas.filter(l => l.formato === 'sino').map(l => evento(l.id));
 const lidos = new Map(sinos.length ? (await db.all<{ evento: string; total: number; lidos: number }>(sql`select evento,count(*) total,count(lida_em) lidos from avisos where evento in (${sql.join(sinos.map(s => sql`${s}`), sql`,`)}) group by evento`)).map(l => [l.evento, l]) : []);
 return { comunicados: linhas.map((linha): ComunicadoAdmin => {
  const sino = linha.formato === 'sino' ? lidos.get(evento(linha.id)) : null, meu = linha.autorId === usuario.id;
  return { id: linha.id, titulo: linha.titulo, corpo: linha.corpo, formato: linha.formato, tom: linha.tom, destino: linha.destino, rotulo: linha.rotulo, imagem: linha.imagem, inicioEm: linha.inicioEm, fimEm: linha.fimEm, criadoEm: linha.criadoEm,
   publico: linha.publico.startsWith('pessoa:') ? 'pessoa' : linha.publico as 'todos', handle: linha.handle || '', situacao: situacao(linha, agora), vistos: sino ? sino.lidos : linha.vistos, fechados: sino ? sino.total : linha.fechados, autor: linha.autor, meu, podeMexer: admin || meu };
 }) };
};
/** Moderador só mexe no que ele mesmo criou. */
const podeMexer = (id: string): SQL => sql`${equipeAtiva(id)} and (autor_id=${id} or ${equipeAtiva(id, true)})`;
const registrar = (autor: string, acao: string, alvo: string, motivo: string) => sql`insert into registros_moderacao(id,autor_id,acao,alvo_tipo,alvo_id,motivo,criado_em) select ${crypto.randomUUID()},${autor},${acao},'comunicado',${alvo},${motivo.slice(0, 500)},${Date.now()} where changes()>0`;
async function recusar(db: Db, id: string): Promise<never> {
 const [existe] = await db.all(sql`select 1 from comunicados where id=${id}`);
 throw existe ? new ErroApi('Só quem criou ou um administrador mexe neste aviso.', 403) : new ErroApi('Esse aviso não existe mais.', 404);
}
async function publicoDe(db: Db, p: Dados, formato: Formato) {
 if (p.publico === 'todos' || p.publico === 'logados') return p.publico;
 if (p.publico !== 'pessoa' || formato !== 'sino') throw new ErroApi('Avisar uma pessoa só funciona pelo sino.');
 const handle = texto(p.handle, 'O @ da pessoa', 2, 30).replace(/^@/, '').toLowerCase(), [alvo] = await db.all<{ id: string }>(sql`select u.id from perfis_sociais s join usuarios u on u.id=s.usuario_id where s.handle=${handle} and u.suspenso=0`);
 if (!alvo) throw new ErroApi(`Não encontramos @${handle}.`, 404);
 return `pessoa:${alvo.id}`;
}
function quando(v: unknown, nome: string) {
 if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 1_600_000_000_000 || v > Date.now() + 730 * DIA) throw new ErroApi(`${nome} inválido.`);
 return v;
}
function destinoDe(valor: unknown, formato: Formato) {
 if (!valor) return '';
 const d = lerDestino(valor);
 if (!d) throw new ErroApi('Escolha uma página do próprio site.');
 const caminho = montarDestino(d.pagina, d.params);
 if (formato === 'sino' && origemNotificacao(caminho).caminho !== caminho) throw new ErroApi('O sino ainda não abre essa página. Escolha outra.');
 return caminho;
}
const salvar: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 if (!Object.hasOwn(FORMATOS, String(p.formato)) || !Object.hasOwn(TONS, String(p.tom))) throw new ErroApi('Escolha o formato e o tom do aviso.');
 const formato = p.formato as Formato, tom = p.tom as Tom, publico = await publicoDe(db, p, formato), soAdmin = soAdministrador(formato, publico.startsWith('pessoa:') ? 'pessoa' : publico);
 if (soAdmin && usuario.papel !== 'administrador') throw new ErroApi(formato === 'janela' ? 'Só administradores mandam janela.' : 'Só administradores avisam todo mundo no sino.', 403);
 const titulo = textoPublico(p.titulo, 'Título', LIMITES_AVISO.titulo), corpo = p.corpo ? textoPublico(p.corpo, 'Texto', LIMITES_AVISO.corpo) : '';
 const destino = destinoDe(p.destino, formato), rotulo = destino && formato !== 'sino' ? textoPublico(p.rotulo || 'Ver', 'Botão', LIMITES_AVISO.rotulo) : '', imagem = p.imagem && formato !== 'faixa' ? texto(p.imagem, 'Imagem', 1, 1500) : '';
 if (imagem) await conferirImagemAcervo(db, [imagem]);
 const agora = Date.now(), inicio = p.inicioEm == null ? agora : quando(p.inicioEm, 'Início'), pedido = p.fimEm == null ? null : quando(p.fimEm, 'Fim');
 // O sino sem fim para de chegar a contas novas depois de duas semanas.
 const fim = pedido ?? (formato === 'sino' ? Math.max(inicio, agora) + 14 * DIA : null);
 if (fim !== null && fim <= Math.max(inicio, agora)) throw new ErroApi('O fim precisa ser depois do início e de agora.');
 const criando = !p.id, id = criando ? crypto.randomUUID() : identificador(p.id), resumo = `${FORMATOS[formato]}: ${titulo}`;
 if (criando) {
  const [r] = await loteAtomico(db, [
   sql`insert into comunicados(id,titulo,corpo,formato,tom,publico,destino,rotulo,imagem,inicio_em,fim_em,ativo,autor_id,criado_em,atualizado_em)
    select ${id},${titulo},${corpo},${formato},${tom},${publico},${destino},${rotulo},${imagem},${inicio},${fim},1,${usuario.id},${agora},${agora} where ${equipeAtiva(usuario.id, soAdmin)} returning id`,
   registrar(usuario.id, 'criar-comunicado', id, resumo),
  ]);
  if (!r.results.length) throw new ErroApi('Seu acesso à equipe mudou. Atualize a página.', 403);
 } else {
  const [r] = await loteAtomico(db, [
   // Trocar para sino (ou sair dele) deixaria avisos já entregues sem dono.
   sql`update comunicados set titulo=${titulo},corpo=${corpo},formato=${formato},tom=${tom},publico=${publico},destino=${destino},rotulo=${rotulo},imagem=${imagem},inicio_em=${inicio},fim_em=${fim},ativo=1,atualizado_em=${agora}
    where id=${id} and ${podeMexer(usuario.id)} and ${equipeAtiva(usuario.id, soAdmin)} and (formato='sino')=${formato === 'sino' ? 1 : 0} and (formato<>'sino' or publico=${publico}) returning id`,
   registrar(usuario.id, 'editar-comunicado', id, resumo),
   ...(formato === 'sino' ? [sql`update avisos set titulo=${titulo},descricao=${corpo || titulo},destino=${origemNotificacao(destino).caminho} where evento=${evento(id)} and exists(select 1 from comunicados where id=${id} and atualizado_em=${agora})`]
    : p.repetir === true ? [sql`delete from comunicados_vistos where comunicado_id=${id} and exists(select 1 from comunicados where id=${id} and atualizado_em=${agora})`,
     // Identificador novo: assim reaparece também em quem fechou sem ter conta.
     sql`update comunicados set id=${crypto.randomUUID()} where id=${id} and atualizado_em=${agora}`] : []),
  ]);
  if (!r.results.length) {
   const [igual] = await db.all<{ formato: string; publico: string }>(sql`select formato,publico from comunicados where id=${id} and ${podeMexer(usuario.id)}`);
   if (igual) throw new ErroApi('Um aviso do sino não muda de formato nem de público. Crie outro.');
   await recusar(db, id);
  }
 }
 if (formato === 'sino' && publico.startsWith('pessoa:') && inicio <= agora) await loteAtomico(db, [avisar(publico.slice(7), evento(id), titulo, corpo || titulo, destino, null)]);
 return { ok: true, id, entregar: formato === 'sino' && !publico.startsWith('pessoa:') && inicio <= agora };
};
/** Leva o sino a um grupo de contas por vez; a tela chama até `proximo` vir vazio. */
const entregar: Escrita = async (db, usuario, p) => {
 if (usuario.papel !== 'administrador') throw new ErroApi('Só administradores avisam todo mundo no sino.', 403);
 const id = identificador(p.id), cursor = p.cursor ? identificador(p.cursor) : '', agora = Date.now();
 const [c] = await db.all<Linha>(sql`select ${colunas} from comunicados c where c.id=${id} and c.formato='sino' and c.publico in ('todos','logados') and ${vigente(agora)}`);
 if (!c) throw new ErroApi('Esse aviso não está mais ativo.', 409);
 const [ultimo] = await db.all<{ id: string }>(sql`select id from usuarios where id>${cursor} order by id limit 1 offset ${LOTE_SINO - 1}`);
 const [r] = await loteAtomico(db, [sql`insert or ignore into avisos(id,usuario_id,evento,titulo,descricao,destino,autor_id,criado_em)
  select lower(hex(randomblob(16))),u.id,${evento(id)},${c.titulo},${descricaoSino(c)},${origemNotificacao(c.destino).caminho},null,${agora} from usuarios u
  where u.id>${cursor} ${ultimo ? sql`and u.id<=${ultimo.id}` : sql``} and u.suspenso=0 and ${equipeAtiva(usuario.id, true)} returning 1 ok`]);
 return { ok: true, enviados: r.results.length, proximo: ultimo?.id || null };
};
const encerrar: Escrita = async (db, usuario, p) => {
 const id = identificador(p.id), agora = Date.now();
 const [r] = await loteAtomico(db, [sql`update comunicados set ativo=0,fim_em=${agora},atualizado_em=${agora} where id=${id} and ${podeMexer(usuario.id)} returning id`, registrar(usuario.id, 'encerrar-comunicado', id, 'Aviso encerrado antes da hora.')]);
 if (!r.results.length) await recusar(db, id);
 return { ok: true };
};
const excluir: Escrita = async (db, usuario, p) => {
 const id = identificador(p.id);
 const [r] = await loteAtomico(db, [
  sql`delete from comunicados where id=${id} and ${podeMexer(usuario.id)} returning id`, registrar(usuario.id, 'excluir-comunicado', id, 'Aviso apagado, também do sino das pessoas.'),
  sql`delete from avisos where evento=${evento(id)} and not exists(select 1 from comunicados where id=${id})`,
 ]);
 if (!r.results.length) await recusar(db, id);
 return { ok: true };
};
/** Ações da equipe. Quem não é da equipe recebe a mesma resposta de uma ação que não existe. */
export const leiturasEquipe: Record<string, Leitura> = { comunicados: listar };
export const escritasEquipe: Record<string, Escrita> = { 'comunicado-salvar': salvar, 'comunicado-entregar': entregar, 'comunicado-encerrar': encerrar, 'comunicado-excluir': excluir };
/** Ações abertas a visitantes ou membros. */
export const leituras: Record<string, Leitura> = { vivo };
export const escritas: Record<string, Escrita> = { 'comunicado-ver': ver };
