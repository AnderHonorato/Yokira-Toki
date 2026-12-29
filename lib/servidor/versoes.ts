import { sql } from 'drizzle-orm';
import { obterAcervo, salvarAcervo } from './catalogo-administrativo';
import type { Escrita, Leitura } from './comunidade-base';
import { anexarFontesEpisodios } from './fontes-episodio';
import { loteAtomico, podeVideos, type Db, type Usuario } from './permissoes';
import { salvarEpisodio } from './temporadas';
import { ErroApi, identificador, texto } from './validacao';

export type TipoVersao = 'titulo' | 'editorial' | 'episodio';
const TIPOS: TipoVersao[] = ['titulo', 'editorial', 'episodio'], POR_ITEM = 20, JANELA = 90_000;
const tipoValido = (v: unknown) => { if (!TIPOS.includes(v as TipoVersao)) throw new ErroApi('Escolha o que recuperar.'); return v as TipoVersao; };
type LinhaEp = { id: string; tituloId: string; temporadaId: string | null; numero: number; titulo: string; sinopse: string; duracao: number; videoUrl: string; poster: string; publicado: number; estreiaEm: number | null; arquivado: number };
/** O item no formato em que o editor o salva; nulo se ainda não existe. */
async function comoEsta(db: Db, tipo: TipoVersao, id: string): Promise<Record<string, unknown> | null> {
 if (tipo === 'episodio') {
  const [l] = await db.all<LinhaEp>(sql`select id,titulo_id tituloId,temporada_id temporadaId,numero,titulo,sinopse,duracao,video_url videoUrl,poster,publicado,estreia_em estreiaEm,arquivado from episodios where id=${id}`);
  if (!l) return null;
  const [e] = await anexarFontesEpisodios(db, [l]), { videoUrl, ...resto } = e;
  void videoUrl; return { ...resto, publicado: !!l.publicado, arquivado: !!l.arquivado };
 }
 const a = await obterAcervo(db, true), item = (tipo === 'titulo' ? a.catalogo : a.editoriais).find(i => i.id === id);
 if (!item) return null;
 const { id: _id, oculto, ...dados } = item as unknown as Record<string, unknown>; void _id;
 return { dados, oculto };
}
const guardar = (tipo: TipoVersao, id: string, dados: unknown, autor: string) => [
 sql`insert into versoes_conteudo(id,tipo,alvo_id,dados,autor_id,criado_em) select ${crypto.randomUUID()},${tipo},${id},${JSON.stringify(dados)},${autor},${Date.now()} where ${podeVideos(autor)}`,
 sql`delete from versoes_conteudo where tipo=${tipo} and alvo_id=${id} and id not in (select id from versoes_conteudo where tipo=${tipo} and alvo_id=${id} order by criado_em desc,rowid desc limit ${POR_ITEM})`,
];
/** Guarda como estava antes de salvar e recusa quando outra pessoa salvou depois que este editor abriu o item. */
export async function salvarComVersao<T>(db: Db, usuario: Usuario, tipo: TipoVersao, payload: Record<string, unknown>, salvar: (p: Record<string, unknown>) => Promise<T>): Promise<T> {
 const { abertoEm, forcar, ...p } = payload, alvo = tipo === 'episodio' ? p.id : p.alvoId, id = typeof alvo === 'string' && alvo ? identificador(alvo) : '';
 if (id && Number.isSafeInteger(abertoEm) && forcar !== true) {
  const [outra] = await db.all<{ nome: string }>(sql`select case when instr(u.nome,'@')>0 then 'Outra pessoa' else u.nome end nome from versoes_conteudo v left join usuarios u on u.id=v.autor_id where v.tipo=${tipo} and v.alvo_id=${id} and v.criado_em>${abertoEm as number} and v.autor_id is not ${usuario.id} order by v.criado_em desc limit 1`);
  if (outra) throw new ErroApi(`${outra.nome || 'Outra pessoa'} salvou este item depois que você abriu. Salve de novo para ficar com a sua versão, ou volte para ver a dela.`, 412);
 }
 const antes = id ? await comoEsta(db, tipo, id) : null, r = await salvar(p);
 if (antes) { const depois = await comoEsta(db, tipo, id); if (JSON.stringify(antes) !== JSON.stringify(depois)) await loteAtomico(db, guardar(tipo, id, antes, usuario.id)); }
 return r;
}
const listar: Leitura = async (db, _usuario, q) => {
 const tipo = tipoValido(q.get('tipo')), id = identificador(q.get('id'));
 const linhas = await db.all<{ id: string; dados: string; criadoEm: number; autor: string | null }>(sql`select v.id,v.dados,v.criado_em criadoEm,case when instr(u.nome,'@')>0 then 'Equipe' else u.nome end autor from versoes_conteudo v left join usuarios u on u.id=v.autor_id
  where v.tipo=${tipo} and v.alvo_id=${id} order by v.criado_em desc,v.rowid desc limit ${POR_ITEM}`);
 const nome = (d: Record<string, unknown>) => { const x = (d.dados || d) as Record<string, unknown>; return String(x.nome || x.titulo || ''); };
 const resumo = (d: Record<string, unknown>) => tipo === 'episodio' ? `${d.arquivado ? 'Arquivado' : d.publicado ? 'No ar' : 'Rascunho'} · ${(d.fontes as unknown[] | undefined)?.length || 0} vídeo(s)` : d.oculto ? 'Escondido' : 'No site';
 return { versoes: linhas.map(l => { const d = JSON.parse(l.dados) as Record<string, unknown>; return { id: l.id, criadoEm: l.criadoEm, autor: l.autor, nome: nome(d), resumo: resumo(d) }; }) };
};
/** Volta pela mesma porta de quem edita: tudo é validado de novo e o estado atual também vira uma versão. */
const restaurar: Escrita = async (db, usuario, p) => {
 const [v] = await db.all<{ tipo: TipoVersao; alvo: string; dados: string }>(sql`select tipo,alvo_id alvo,dados from versoes_conteudo where id=${identificador(p.id)}`);
 if (!v) throw new ErroApi('Essa versão não está mais guardada.', 404);
 const d = JSON.parse(v.dados) as Record<string, unknown>, motivo = 'Versão anterior de volta';
 if (v.tipo === 'episodio') await salvarComVersao(db, usuario, 'episodio', { ...d, id: v.alvo, motivo }, x => salvarEpisodio(db, usuario, x));
 else {
  const dados = { ...d.dados as Record<string, unknown> }; delete dados.adicionadoEm;
  await salvarComVersao(db, usuario, v.tipo, { acao: 'salvar-acervo', tipo: v.tipo, alvoId: v.alvo, dados, oculto: d.oculto === true, motivo }, x => salvarAcervo(db, usuario, x));
 }
 return { ok: true };
};
/** O editor chama ao abrir e a cada minuto; a resposta diz quem mais está ali. */
const aqui: Escrita = async (db, usuario, p) => {
 const alvo = texto(p.alvo, 'Item', 3, 200), agora = Date.now();
 if (!/^(titulo|editorial|episodio):/.test(alvo)) throw new ErroApi('Item inválido.');
 const lote = await loteAtomico(db, [
  sql`delete from edicoes_abertas where em<${agora - JANELA} ${p.saiu === true ? sql`or (alvo=${alvo} and usuario_id=${usuario.id})` : sql``}`,
  ...(p.saiu === true ? [] : [sql`insert into edicoes_abertas(alvo,usuario_id,em) select ${alvo},${usuario.id},${agora} where ${podeVideos(usuario.id)} on conflict(alvo,usuario_id) do update set em=excluded.em`]),
  sql`select case when instr(u.nome,'@')>0 then 'Outra pessoa' else u.nome end nome from edicoes_abertas e join usuarios u on u.id=e.usuario_id where e.alvo=${alvo} and e.usuario_id<>${usuario.id} limit 3`,
 ]);
 return { agora, outros: (lote[lote.length - 1].results as { nome: string }[]).map(l => l.nome) };
};
export const leiturasEquipe: Record<string, Leitura> = { versoes: listar };
export const escritasEquipe: Record<string, Escrita> = { 'versao-restaurar': restaurar, 'edicao-aqui': aqui };
export const leituras: Record<string, Leitura> = {};
export const escritas: Record<string, Escrita> = {};
export { guardar as guardarVersao, comoEsta };
