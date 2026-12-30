'use client';
import { usePendencia } from '@/lib/guarda-saida';
import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { Check, FileVideo, Link2, Loader2, Scissors, Search, Trash2, UploadCloud, X } from 'lucide-react';
import { Seletor } from '../seletor';
import BuscarOficiais from './buscar-oficiais';
import { paginaYoutube } from '@/lib/youtube';
import { QUALIDADES } from '@/lib/qualidades';
import { reconhecerVideo, separarLinks } from '@/lib/links-video';
import { precisaConverter } from '@/lib/enviar-video';
import { cabeVersaoLeve, conhecerArquivo, itemDoArquivo, novoItem, publicarMidia, publicarVersaoLeve, tituloDoLink, type Item } from './itens';
import Corte from './corte';
import CapaDoVideo from './capa';

export type Pronto = { numero: number; titulo: string; segundos: number; capa: string; fontes: { id: string; nome: string; tipo: 'direto' | 'drive' | 'incorporado'; url: string; ordem: number; ativo: boolean; audio?: '' | 'dublado' | 'legendado' }[] };
type Props = { filme: boolean; nome: string; proximo: number; usados: number[]; armazenamento: boolean | null; fechar: () => void; salvar: (v: Pronto, publicar: boolean) => Promise<void>; concluir: (quantos: number, publicado: boolean) => void; onOcupado: (sim: boolean) => void };
const FASES: Partial<Record<Item['fase'], string>> = { lendo: 'Lendo o vídeo', convertendo: 'Convertendo', enviando: 'Enviando', salvando: 'Salvando', salvo: 'Pronto' };

export default function AdicionarVideos({ filme, nome, proximo, usados, armazenamento, fechar, salvar, concluir, onOcupado }: Props) {
 const [aba, setAba] = useState<'links' | 'arquivos' | 'buscar'>('links'), [texto, setTexto] = useState(''), [recusados, setRecusados] = useState<string[]>([]);
 const [itens, setItens] = useState<Item[]>([]), [juntos, setJuntos] = useState(filme), [ocupado, setOcupado] = useState(false), [aberto, setAberto] = useState(''), [sobre, setSobre] = useState(false);
 const [leve, setLeve] = useState(false);
 const arquivos = useRef<HTMLInputElement>(null), parar = useRef<AbortController | null>(null), atuais = useRef(itens);
 useEffect(() => { atuais.current = itens; }, [itens]);
 useEffect(() => () => { parar.current?.abort(); atuais.current.forEach(i => { if (i.capa.startsWith('blob:')) URL.revokeObjectURL(i.capa); }); }, []);
 usePendencia(ocupado ? 'Os vídeos ainda estão sendo enviados e o envio será cancelado.' : itens.some(i => i.fase !== 'salvo') && 'Os vídeos escolhidos ainda não foram salvos.');
 const mudar = (id: string, m: Partial<Item>) => setItens(l => l.map(i => i.id === id ? { ...i, ...m } : i));
 /** Usa o número do nome do arquivo quando está livre; senão, o próximo da fila. */
 const entrar = (novos: Item[]) => {
  const ocupados = new Set([...usados, ...atuais.current.map(i => i.numero)]); let livre = Math.max(proximo, ...atuais.current.map(i => i.numero + 1));
  const lista = novos.map(i => { let n = i.numero; if (!n || ocupados.has(n)) { while (ocupados.has(livre)) livre++; n = livre; } ocupados.add(n); return { ...i, numero: n, titulo: i.titulo || (filme ? nome : '') }; });
  atuais.current = [...atuais.current, ...lista]; setItens(atuais.current);
  for (const i of lista) {
   if (i.arquivo && i.fase === 'lendo') void conhecerArquivo(i).then(m => mudar(i.id, m));
   if (i.video && !i.titulo) void tituloDoLink(i.video.url).then(t => { if (t) setItens(l => l.map(x => x.id === i.id && !x.titulo ? { ...x, titulo: t } : x)); });
  }
 };
 const lerLinks = (t: string) => {
  const novos: Item[] = [], ruins: string[] = [], ja = new Set(atuais.current.map(i => i.video?.url));
  for (const l of separarLinks(t)) { const r = reconhecerVideo(l); if ('erro' in r) ruins.push(`${l.slice(0, 60)}: ${r.erro}`); else if (!ja.has(r.video.url)) { ja.add(r.video.url); novos.push(novoItem({ video: r.video, origem: r.video.origem, capa: r.video.capa || '', numero: 0 })); } }
  setRecusados(ruins); if (novos.length) { entrar(novos); setTexto(''); } else setTexto(t);
 };
 const colar = (e: ClipboardEvent) => { const t = e.clipboardData.getData('text'); if (t.trim()) { e.preventDefault(); lerLinks(texto + '\n' + t); } };
 const receber = (l: FileList | null) => { const videos = [...(l || [])].filter(f => f.type.startsWith('video/') || /\.(mkv|avi|mov|ts|m4v|flv|wmv|mp4|webm|ogv|mpe?g|3gp)$/i.test(f.name)); if (videos.length) { setAba('arquivos'); entrar(videos.sort((a, b) => a.name.localeCompare(b.name, 'pt', { numeric: true })).map(itemDoArquivo)); } if (arquivos.current) arquivos.current.value = ''; };
 const soltar = (e: DragEvent) => { e.preventDefault(); setSobre(false); if (!ocupado) { if (e.dataTransfer.files.length) receber(e.dataTransfer.files); else { const t = e.dataTransfer.getData('text'); if (t) lerLinks(t); } } };
 const tirar = (i: Item) => { if (i.capa.startsWith('blob:')) URL.revokeObjectURL(i.capa); setItens(l => l.filter(x => x.id !== i.id)); };
 const validos = itens.filter(i => i.fase !== 'salvo' && !(i.fase === 'erro' && i.arquivo && !i.segundos)), temArquivo = validos.some(i => i.arquivo), lendo = itens.some(i => i.fase === 'lendo');
 async function salvarTudo(publicar: boolean) {
  if (ocupado || !validos.length) return; const controle = new AbortController(); parar.current = controle; setOcupado(true); onOcupado(true);
  const fonte = (i: Item, r: { tipo: 'direto' | 'drive' | 'incorporado'; url: string }, ordem: number, nome = i.qualidade) => ({ id: crypto.randomUUID(), nome, tipo: r.tipo, url: r.url, ordem, ativo: true, audio: i.audio });
  // Se a cópia leve falhar, o episódio sai mesmo assim com o original.
  const comLeve = async (i: Item, lista: Pronto['fontes']) => { if (!leve || !cabeVersaoLeve(i) || validos.some(x => x !== i && juntos && x.qualidade === '480p')) return; try { const url = await publicarVersaoLeve(i, m => mudar(i.id, m), controle.signal); lista.push(fonte(i, { tipo: 'direto', url }, lista.length + 1, '480p')); } catch (e) { if (controle.signal.aborted) throw e; } };
  const tituloDe = (i: Item) => i.titulo.trim() || (filme ? nome : `Episódio ${i.numero}`);
  let feitos = 0, falhou = false;
  const falha = (id: string, e: unknown) => { falhou = true; mudar(id, { fase: 'erro', erro: controle.signal.aborted ? 'Cancelado.' : e instanceof Error ? e.message : 'Não deu certo.' }); };
  if (juntos) {
   const fontes: Pronto['fontes'] = []; let capa = '', segundos = 0;
   for (const i of validos) { try { const r = await publicarMidia(i, m => mudar(i.id, m), controle.signal); fontes.push(fonte(i, r, fontes.length + 1)); await comLeve(i, fontes); capa ||= r.capa; segundos ||= r.segundos; mudar(i.id, { fase: 'salvando', erro: '', video: { tipo: r.tipo, url: r.url, origem: i.origem }, arquivo: undefined }); } catch (e) { falha(i.id, e); break; } }
   if (!falhou) try { await salvar({ numero: filme ? 1 : validos[0].numero, titulo: tituloDe(validos[0]), segundos, capa, fontes }, publicar); feitos = 1; validos.forEach(i => mudar(i.id, { fase: 'salvo' })); } catch (e) { falha(validos[0].id, e); }
  } else for (const i of validos) {
   if (controle.signal.aborted) break;
   try { const r = await publicarMidia(i, m => mudar(i.id, m), controle.signal), fontes: Pronto['fontes'] = [fonte(i, r, 1)]; await comLeve(i, fontes); mudar(i.id, { fase: 'salvando', erro: '' }); await salvar({ numero: i.numero, titulo: tituloDe(i), segundos: r.segundos, capa: r.capa, fontes }, publicar); mudar(i.id, { fase: 'salvo' }); feitos++; } catch (e) { falha(i.id, e); }
  }
  parar.current = null; setOcupado(false); onOcupado(false); if (feitos && !falhou) concluir(feitos, publicar);
 }
 return <section className="vd-adicionar" aria-label="Adicionar vídeos" data-sobre={sobre} onDragOver={e => { e.preventDefault(); setSobre(true); }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setSobre(false); }} onDrop={soltar}>
  <header><h3>Adicionar {filme ? 'o filme' : 'vídeos'}</h3><button type="button" className="vd-icone" aria-label="Fechar" disabled={ocupado} onClick={fechar}><X size={19}/></button></header>
  <div className="vd-fontes" role="tablist" aria-label="De onde vem o vídeo">{([['links', 'Links', Link2], ['arquivos', 'Do aparelho', UploadCloud], ['buscar', 'Canais oficiais', Search]] as const).map(([id, rotulo, Icone]) => <button key={id} type="button" role="tab" aria-selected={aba === id} disabled={ocupado} onClick={() => setAba(id)}><Icone size={20}/>{rotulo}</button>)}</div>
  {aba === 'links' && <div className="vd-entrada"><label className="sr-only" htmlFor="vd-links">Links dos vídeos</label>
   <textarea id="vd-links" rows={3} disabled={ocupado} value={texto} onChange={e => setTexto(e.target.value)} onPaste={colar} placeholder={'Cole um ou vários links, um por linha'}/>
   <div className="vd-pe"><small>YouTube, Drive, Vimeo, Dailymotion, OK.ru, Streamable, Bunny, Dropbox, Archive, MP4, HLS ou código de incorporar</small><button type="button" className="button button-primary" disabled={ocupado || !texto.trim()} onClick={() => lerLinks(texto)}>Adicionar</button></div>
   {!!recusados.length && <ul className="vd-recusados" role="alert">{recusados.map(r => <li key={r}>{r}</li>)}</ul>}</div>}
  {aba === 'arquivos' && <div className="vd-entrada">{armazenamento === false && <p className="vd-aviso" role="status"><b>Falta ativar o armazenamento.</b> Entre no painel da Cloudflare, abra <b>R2</b> e ative. Até lá, use links.</p>}
   <button type="button" className="vd-soltar" disabled={ocupado} onClick={() => arquivos.current?.click()}><FileVideo size={34}/><b>Solte os vídeos aqui ou toque para escolher</b><small>MP4, WebM, MKV, MOV, M4V e TS · até 5 GB cada</small></button>
   <input ref={arquivos} hidden type="file" multiple accept="video/*,.mkv,.mov,.m4v,.ts,.avi" aria-label="Escolher vídeos" onChange={e => receber(e.target.files)}/></div>}
  {aba === 'buscar' && <div className="vd-entrada"><BuscarOficiais nome={nome} preso={ocupado} adicionar={(o, canal) => { const v = reconhecerVideo(paginaYoutube(o.id)); if ('video' in v) entrar([novoItem({ video: v.video, origem: canal, titulo: '', numero: 0, capa: v.video.capa || '' })]); }}/></div>}
  {!!itens.length && <>
   {itens.length > 1 && !filme && <div className="vd-modo" role="group" aria-label="O que são estes vídeos"><button type="button" aria-pressed={!juntos} disabled={ocupado} onClick={() => setJuntos(false)}>São episódios</button><button type="button" aria-pressed={juntos} disabled={ocupado} onClick={() => setJuntos(true)}>São qualidades do mesmo episódio</button></div>}
   <ol className="vd-fila">{itens.map((i, n) => { const preso = ocupado || i.fase === 'salvo', principal = !juntos || !n; return <li key={i.id} data-fase={i.fase}>
    <CapaDoVideo capa={i.capa} travada={preso} mudar={(capa, capaBlob) => mudar(i.id, { capa, capaBlob })}/>
    <div className="vd-campos">
     {!filme && principal && <label className="vd-num"><span>Nº</span><input type="number" min={1} max={100000} disabled={preso} value={i.numero || ''} onChange={e => mudar(i.id, { numero: Number(e.target.value) })}/></label>}
     {principal && <label className="vd-titulo"><span>Título</span><input maxLength={200} disabled={preso} value={i.titulo} placeholder={filme ? nome : `Episódio ${i.numero}`} onChange={e => mudar(i.id, { titulo: e.target.value })}/></label>}
     <label className="vd-qual"><span>Qualidade</span><Seletor aria-label="Qualidade" disabled={preso} value={i.qualidade} onChange={e => mudar(i.id, { qualidade: e.target.value })}>{QUALIDADES.map(q => <option key={q}>{q}</option>)}</Seletor></label>
     <label className="vd-qual"><span>Áudio</span><Seletor aria-label="Áudio" disabled={preso} value={i.audio} onChange={e => mudar(i.id, { audio: e.target.value as Item['audio'] })}><option value="">Não informar</option><option value="legendado">Legendado</option><option value="dublado">Dublado</option></Seletor></label>
     <small className="vd-origem">{i.origem}{i.segundos > 0 && ` · ${minutos(i.segundos)}`}{i.arquivo && i.fase === 'pronto' && (precisaConverter(i.arquivo.name) || !i.toca) && ' · será convertido para MP4'}</small>
     {FASES[i.fase] && <span className="vd-progresso" role="status">{i.fase === 'salvo' ? <Check size={15}/> : <Loader2 size={15}/>}{FASES[i.fase]}{(i.fase === 'enviando' || i.fase === 'convertendo') && ` ${Math.round(i.parte * 100)}%`}{(i.fase === 'enviando' || i.fase === 'convertendo') && <i style={{ width: `${i.parte * 100}%` }}/>}</span>}
     {i.erro && <p className="vd-erro" role="alert">{i.erro}</p>}
    </div>
    <div className="vd-item-acoes">{i.arquivo && i.toca && i.segundos > 0 && <button type="button" className="vd-icone" aria-label="Cortar e escolher capa" title="Cortar e escolher capa" aria-expanded={aberto === i.id} disabled={preso} onClick={() => setAberto(a => a === i.id ? '' : i.id)}><Scissors size={18}/></button>}<button type="button" className="vd-icone" aria-label="Tirar da lista" title="Tirar da lista" disabled={ocupado} onClick={() => tirar(i)}><Trash2 size={18}/></button></div>
    {aberto === i.id && i.arquivo && <Corte arquivo={i.arquivo} segundos={i.segundos} corte={i.corte} mudar={corte => mudar(i.id, { corte })} capa={b => mudar(i.id, { capa: URL.createObjectURL(b), capaBlob: b })}/>}
   </li>; })}</ol>
   {validos.some(cabeVersaoLeve) && <label className="vd-marcar vd-leve"><input type="checkbox" checked={leve} disabled={ocupado} onChange={e => setLeve(e.target.checked)}/>Criar também uma versão leve em 480p, para dados móveis (demora mais)</label>}
   <footer className="vd-final">{ocupado ? <><span role="status">Não feche esta página até terminar.</span><button type="button" className="button button-subtle" onClick={() => parar.current?.abort()}>Cancelar</button></> : <>
    <button type="button" className="button button-subtle" disabled={!validos.length || lendo || (temArquivo && armazenamento === false)} onClick={() => void salvarTudo(false)}>Salvar rascunho</button>
    <button type="button" className="button button-primary" disabled={!validos.length || lendo || (temArquivo && armazenamento === false)} onClick={() => void salvarTudo(true)}>Publicar{!juntos && validos.length > 1 ? ` ${validos.length} episódios` : ''}</button></>}</footer>
  </>}
 </section>;
}
const minutos = (s: number) => s < 60 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`;
