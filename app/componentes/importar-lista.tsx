'use client';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import { Check, FileUp, MessageSquarePlus, X } from 'lucide-react';
import { LIMITE_ARQUIVO, LIMITE_ITENS, casarLista, lerRegistro, type ItemArquivo } from '@/lib/importar-lista';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import type { ItemColecao, SituacaoColecao } from '@/lib/colecao';
import type { Titulo } from './catalogo';
import './importar-lista.css';

const NOMES: Record<SituacaoColecao, string> = { assistindo: 'Assistindo', concluido: 'Concluído', planejado: 'Quero ver', pausado: 'Pausado', abandonado: 'Abandonado' };
const GRANDE = 'Esse arquivo é grande demais. O limite é 12 MB.';
/** Lê o texto do arquivo, abrindo o .gz no próprio aparelho e parando no limite. */
async function textoDoArquivo(arquivo: File) {
 if (arquivo.size > LIMITE_ARQUIVO) throw new Error(GRANDE);
 const inicio = new Uint8Array(await arquivo.slice(0, 2).arrayBuffer()), gz = inicio[0] === 0x1f && inicio[1] === 0x8b;
 if (!gz) return arquivo.text();
 if (typeof DecompressionStream === 'undefined') throw new Error('Abra o arquivo .gz no aparelho e envie o .xml que está dentro.');
 const leitor = arquivo.stream().pipeThrough(new DecompressionStream('gzip')).getReader(), partes: BlobPart[] = [];
 for (let total = 0; ;) {
  const { done, value } = await leitor.read();
  if (done) return new Blob(partes).text();
  total += value.length; if (total > LIMITE_ARQUIVO) { await leitor.cancel(); throw new Error(GRANDE); }
  partes.push(value as BlobPart);
 }
}
function lerItens(texto: string): ItemArquivo[] {
 const xml = new DOMParser().parseFromString(texto, 'application/xml');
 const itens = xml.querySelector('parsererror') ? [] : [...xml.getElementsByTagName('anime')].flatMap(a => { const i = lerRegistro(nome => a.getElementsByTagName(nome)[0]?.textContent || ''); return i ? [i] : []; });
 if (!itens.length) throw new Error('Não achamos animes nesse arquivo. Use o .xml ou .xml.gz que o outro site gera ao exportar a lista.');
 return itens;
}
/** Traz a lista de outro site. O arquivo é lido no aparelho; só o que existe no acervo segue para a conta. */
export default function ImportarLista({ catalogo, colecao, notificar, aoFechar, aoConcluir }: { catalogo: Titulo[]; colecao: ItemColecao[]; notificar: (t: string) => void; aoFechar: () => void; aoConcluir: () => Promise<void> }) {
 const janela = useRef<HTMLDialogElement>(null), campo = useRef<HTMLInputElement>(null), [itens, setItens] = useState<ItemArquivo[] | null>(null), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false), [sobre, setSobre] = useState(false), [substituir, setSubstituir] = useState(false), [pedidos, setPedidos] = useState<Record<string, boolean>>({});
 useEffect(() => { const d = janela.current; if (d && !d.open) d.showModal(); }, []);
 const { achados, faltam } = useMemo(() => casarLista(itens || [], catalogo), [itens, catalogo]), meus = new Set(colecao.map(i => i.tituloId)), repetidos = achados.filter(a => meus.has(a.tituloId)).length, vao = substituir ? achados.length : achados.length - repetidos;
 async function abrir(arquivo?: File | null) {
  if (!arquivo || ocupado) return;
  setOcupado(true); setErro('');
  try { setItens(lerItens(await textoDoArquivo(arquivo))); } catch (e) { setErro(e instanceof Error && !(e instanceof TypeError) ? e.message : 'Esse arquivo parece estar com defeito. Exporte a lista de novo.'); } finally { setOcupado(false); if (campo.current) campo.current.value = ''; }
 }
 async function importar() {
  setOcupado(true); setErro('');
  try { const r = await requisicaoSocial<{ salvos: number }>(null, { acao: 'lista-importar', itens: achados.slice(0, LIMITE_ITENS), substituir }); await aoConcluir(); notificar(r.salvos === 1 ? '1 anime entrou na sua lista!' : `${r.salvos} animes entraram na sua lista!`); janela.current?.close(); }
  catch (e) { setErro(mensagemErro(e)); setOcupado(false); }
 }
 async function pedir(nome: string) {
  setOcupado(true); setErro('');
  try { await requisicaoSocial(null, { acao: 'pedir-anime', nome: nome.slice(0, 80) }); setPedidos(p => ({ ...p, [nome]: true })); } catch (e) { setErro(mensagemErro(e)); } finally { setOcupado(false); }
 }
 const soltar = (e: DragEvent) => { e.preventDefault(); setSobre(false); void abrir(e.dataTransfer.files[0]); };
 return <dialog ref={janela} className="importar" aria-labelledby="importar-titulo" onClose={aoFechar} onCancel={e => { if (ocupado) e.preventDefault(); }} onClick={e => { if (e.target === e.currentTarget && !ocupado) janela.current?.close(); }}><div className="importar-corpo">
  <header><h2 id="importar-titulo">{itens ? 'Confira antes de salvar' : 'Importar lista'}</h2><button type="button" aria-label="Fechar" disabled={ocupado} onClick={() => janela.current?.close()}><X size={19}/></button></header>
  <input ref={campo} type="file" hidden accept=".xml,.gz,text/xml,application/xml,application/gzip" aria-label="Arquivo da lista" onChange={e => void abrir(e.target.files?.[0])}/>
  {!itens ? <><p>Já tem uma lista em outro site? Exporte por lá e traga o arquivo: notas e episódios vêm junto.</p>
   <button type="button" className="importar-solta" data-sobre={sobre} disabled={ocupado} onClick={() => campo.current?.click()} onDragOver={e => { e.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)} onDrop={soltar}><FileUp size={34} aria-hidden="true"/><strong>{ocupado ? 'Lendo…' : 'Escolher arquivo'}</strong><small>.xml ou .xml.gz</small></button></>
   : <><div className="importar-numeros"><span><b>{achados.length}</b>no acervo</span><span><b>{faltam.length}</b>ainda não temos</span></div>
    {achados.length > 0 && <ul className="importar-achados">{achados.map((a, i) => { const t = catalogo.find(x => x.id === a.tituloId)!; return <li key={a.tituloId} data-fica={!substituir && meus.has(a.tituloId)} style={{ '--i': Math.min(i, 14) } as CSSProperties}><img src={t.poster} alt="" loading="lazy" width="40" height="56"/><span><strong>{t.nome}</strong><small>{!substituir && meus.has(a.tituloId) ? 'Já está na sua lista' : `${NOMES[a.situacao]}${a.nota ? ` · nota ${a.nota}` : ''}`}</small></span></li>; })}</ul>}
    {repetidos > 0 && <label className="importar-troca"><input type="checkbox" checked={substituir} onChange={e => setSubstituir(e.target.checked)}/>Trocar também {repetidos === 1 ? 'o que já está' : `os ${repetidos} que já estão`} na minha lista</label>}
    {faltam.length > 0 && <details className="importar-faltam" open={!achados.length}><summary>Pedir os que faltam</summary><ul>{faltam.slice(0, 60).map((n, i) => <li key={n + i}><span>{n}</span>{pedidos[n] ? <em><Check size={15} aria-hidden="true"/>Pedido</em> : <button type="button" disabled={ocupado} aria-label={`Pedir ${n}`} onClick={() => void pedir(n)}><MessageSquarePlus size={16}/>Pedir</button>}</li>)}</ul></details>}
    <div className="importar-acoes"><button type="button" className="button button-subtle" disabled={ocupado} onClick={() => { setItens(null); setErro(''); }}>Outro arquivo</button><button type="button" className="button button-primary" disabled={ocupado || !vao} onClick={() => void importar()}>{ocupado ? 'Salvando…' : vao ? `Importar ${vao}` : 'Nada novo'}</button></div></>}
  {erro && <p className="importar-erro" role="alert">{erro}</p>}
 </div></dialog>;
}
