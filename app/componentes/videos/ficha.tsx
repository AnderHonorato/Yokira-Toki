'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, ChevronDown, Loader2, Plus, Trash2, UploadCloud } from 'lucide-react';
import type { Episodio, Temporada } from '../../../lib/servidor/temporadas';
import type { FonteEpisodio } from '../../../lib/servidor/fontes-episodio';
import { Seletor } from '../seletor';
import Player from '../player';
import PlayerYoutube from '../player-youtube';
import PlayerExterno from '../player-externo';
import { enviarImagem } from '@/lib/enviar-video';
import { reconhecerVideo } from '@/lib/links-video';
import { QUALIDADES } from '@/lib/qualidades';
import { idYoutube } from '@/lib/youtube';
import { useEdicaoAberta } from '@/lib/edicao-aberta';
import { usePendencia } from '@/lib/guarda-saida';
import { EdicaoDupla } from '../admin/edicao-dupla';
import Versoes from '../admin/versoes';
import CapaDoVideo from './capa';
import Legendas from './legendas';
import { conhecerArquivo, itemDoArquivo, publicarMidia, type Item } from './itens';

export type DadosFicha = Pick<Episodio, 'numero' | 'titulo' | 'sinopse' | 'duracao' | 'poster' | 'publicado' | 'estreiaEm' | 'arquivado' | 'temporadaId'> & { fontes: FonteEpisodio[] };
type Props = { episodio: Episodio & { fontes?: FonteEpisodio[] }; filme: boolean; temporadas: Temporada[]; armazenamento: boolean | null; fechar: () => void; salvar: (d: DadosFicha, abertoEm?: number) => Promise<void>; aoVoltarVersao: () => void; onOcupado: (sim: boolean) => void };
const local = (v: number | null) => v ? new Date(v - new Date(v).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
const origem = (f: FonteEpisodio) => { const r = reconhecerVideo(f.url); return f.url.startsWith('/api/midia/') ? 'Arquivo enviado' : 'video' in r ? r.video.origem : 'Link'; };

export default function Ficha({ episodio, filme, temporadas, armazenamento, fechar, salvar, aoVoltarVersao, onOcupado }: Props) {
 const [d, setD] = useState<DadosFicha>(() => ({ numero: episodio.numero, titulo: episodio.titulo, sinopse: episodio.sinopse, duracao: episodio.duracao, poster: episodio.poster, publicado: episodio.publicado, estreiaEm: episodio.estreiaEm, arquivado: episodio.arquivado, temporadaId: episodio.temporadaId, fontes: episodio.fontes || [] }));
 const [vendo, setVendo] = useState(d.fontes[0]?.id || ''), [link, setLink] = useState(''), [erro, setErro] = useState(''), [salvando, setSalvando] = useState(false), [envio, setEnvio] = useState<Item | null>(null), [capa, setCapa] = useState<{ url: string; arquivo: Blob } | null>(null);
 const [inicial] = useState(d), edicao = useEdicaoAberta(`episodio:${episodio.id}`), semDuracao = (x: DadosFicha) => JSON.stringify({ ...x, duracao: 0 });
 usePendencia(envio ? 'Um vídeo está sendo enviado e o envio será cancelado.' : !salvando && (!!capa || !!link.trim() || semDuracao(d) !== semDuracao(inicial)) && 'As mudanças neste vídeo não foram salvas.');
 const campo = useRef<HTMLInputElement>(null), parar = useRef<AbortController | null>(null); useEffect(() => () => parar.current?.abort(), []);
 const mudar = (m: Partial<DadosFicha>) => setD(a => ({ ...a, ...m })), mudarFonte = (id: string, m: Partial<FonteEpisodio>) => setD(a => ({ ...a, fontes: a.fontes.map(f => f.id === id ? { ...f, ...m } : f) }));
 const por = (f: Pick<FonteEpisodio, 'tipo' | 'url' | 'nome'>) => { const id = crypto.randomUUID(); setD(a => a.fontes.length >= 12 ? a : { ...a, fontes: [...a.fontes, { ...f, id, ordem: a.fontes.length + 1, ativo: true }] }); setVendo(id); };
 const lerLink = (t: string) => { const r = reconhecerVideo(t); if ('erro' in r) { setLink(t); setErro(r.erro); return; } setErro(''); setLink(''); por({ tipo: r.video.tipo, url: r.video.url, nome: 'Automática' }); if (!d.poster && r.video.capa) mudar({ poster: r.video.capa }); };
 const mover = (i: number, para: number) => setD(a => { const l = [...a.fontes]; [l[i], l[para]] = [l[para], l[i]]; return { ...a, fontes: l }; });
 async function enviar(f?: File) {
  if (!f || envio) return; let item = itemDoArquivo(f); if (item.erro) { setErro(item.erro); return; }
  const c = new AbortController(); parar.current = c; setErro(''); setEnvio(item); onOcupado(true);
  try { item = { ...item, ...await conhecerArquivo(item) }; setEnvio(item); if (d.poster) item = { ...item, capa: d.poster, capaBlob: undefined }; const r = await publicarMidia(item, m => setEnvio(e => e && { ...e, ...m }), c.signal); por({ tipo: 'direto', url: r.url, nome: item.qualidade }); if (!d.poster && r.capa) mudar({ poster: r.capa }); }
  catch (e) { if (!c.signal.aborted) setErro(e instanceof Error ? e.message : 'O envio falhou.'); }
  finally { parar.current = null; setEnvio(null); onOcupado(false); if (campo.current) campo.current.value = ''; }
 }
 async function guardar(publicado: boolean) {
  if (salvando || envio) return; if (publicado && !d.fontes.length) { setErro('Adicione um vídeo antes de publicar.'); return; }
  setSalvando(true); setErro('');
  try { const poster = capa ? await enviarImagem(capa.arquivo, new AbortController().signal) : d.poster; await salvar({ ...d, poster, publicado, titulo: d.titulo.trim() || (filme ? 'Filme' : `Episódio ${d.numero}`), fontes: d.fontes.map((f, i) => ({ ...f, ordem: i + 1 })) }, edicao.base()); }
  catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); setSalvando(false); }
 }
 const fonte = d.fontes.find(f => f.id === vendo) || d.fontes[0], yt = idYoutube(fonte?.url), so = { opcoes: [], atual: '', escolher: () => {} };
 return <section className="vd-ficha" aria-label="Editar vídeo">
  <header><button type="button" className="vd-icone" aria-label="Voltar aos vídeos" onClick={fechar}><ArrowLeft size={20}/></button><h3>{filme ? d.titulo : `${d.numero}. ${d.titulo}`}</h3><span className="vd-selo" data-tipo={d.publicado ? 'no-ar' : 'rascunho'}>{d.publicado ? 'No ar' : 'Rascunho'}</span><Versoes tipo="episodio" id={episodio.id} disabled={salvando || !!envio} aoVoltar={aoVoltarVersao}/></header>
  <EdicaoDupla nomes={edicao.outros}/>
  <div className="vd-duas">
   <div className="vd-previa">{!fonte ? <div className="vd-vazia">Sem vídeo ainda</div> : yt ? <PlayerYoutube key={fonte.id} id={yt} titulo={d.titulo} poster={capa?.url || d.poster} aoConhecer={v => { if (v.duracao) mudar({ duracao: Math.max(1, Math.min(600, Math.round(v.duracao / 60))) }); }}/> : fonte.tipo === 'direto' ? <Player key={fonte.id} url={fonte.url} titulo={d.titulo} poster={capa?.url || d.poster}/> : <PlayerExterno key={fonte.id} url={fonte.url} titulo={d.titulo} poster={capa?.url || d.poster} qualidades={so} aoAbrir={() => {}}/>}</div>
   <div className="vd-dados">
    <div className="vd-campos">{!filme && <label className="vd-num"><span>Nº</span><input type="number" min={1} max={100000} value={d.numero || ''} onChange={e => mudar({ numero: Number(e.target.value) })}/></label>}<label className="vd-titulo"><span>Título</span><input maxLength={200} value={d.titulo} onChange={e => mudar({ titulo: e.target.value })}/></label></div>
    <div className="vd-bloco"><h4>Vídeo e qualidades</h4>
     <ul className="vd-qualidades">{d.fontes.map((f, i) => <li key={f.id} data-vendo={fonte?.id === f.id}>
      <button type="button" className="vd-ver" onClick={() => setVendo(f.id)} title="Ver este vídeo">{origem(f)}</button>
      <Seletor aria-label="Qualidade" value={f.nome} onChange={e => mudarFonte(f.id, { nome: e.target.value })}>{[...(QUALIDADES.includes(f.nome) ? [] : [f.nome]), ...QUALIDADES].map(q => <option key={q}>{q}</option>)}</Seletor>
      <Seletor aria-label="Áudio" value={f.audio || ''} onChange={e => mudarFonte(f.id, { audio: e.target.value as FonteEpisodio['audio'] })}><option value="">Áudio</option><option value="legendado">Legendado</option><option value="dublado">Dublado</option></Seletor>
      {d.fontes.length > 1 && <><button type="button" className="vd-icone" aria-label="Subir" disabled={!i} onClick={() => mover(i, i - 1)}><ArrowUp size={16}/></button><button type="button" className="vd-icone" aria-label="Descer" disabled={i === d.fontes.length - 1} onClick={() => mover(i, i + 1)}><ArrowDown size={16}/></button></>}
      <button type="button" className="vd-icone" aria-label="Remover este vídeo" onClick={() => mudar({ fontes: d.fontes.filter(x => x.id !== f.id) })}><Trash2 size={16}/></button></li>)}</ul>
     {envio ? <span className="vd-progresso" role="status"><Loader2 size={15}/>{envio.fase === 'convertendo' ? 'Convertendo' : 'Enviando'} {Math.round(envio.parte * 100)}%<i style={{ width: `${envio.parte * 100}%` }}/><button type="button" onClick={() => parar.current?.abort()}>Cancelar</button></span>
      : d.fontes.length < 12 && <div className="vd-mais"><Plus size={17}/><input aria-label="Colar link de outro vídeo" placeholder="Colar link" value={link} onChange={e => setLink(e.target.value)} onPaste={e => { e.preventDefault(); lerLink(e.clipboardData.getData('text')); }} onKeyDown={e => { if (e.key === 'Enter' && link.trim()) { e.preventDefault(); lerLink(link); } }}/><button type="button" className="button button-subtle" disabled={armazenamento === false} title={armazenamento === false ? 'Ative o R2 na Cloudflare para enviar arquivos' : undefined} onClick={() => campo.current?.click()}><UploadCloud size={16}/>Arquivo</button><input ref={campo} type="file" hidden accept="video/*,.mkv,.mov,.m4v,.ts" onChange={e => void enviar(e.target.files?.[0])}/></div>}
    </div>
    {d.fontes.some(f => f.tipo === 'direto') && <Legendas episodioId={episodio.id}/>}
    <details className="vd-bloco vd-opcoes"><summary>Capa, sinopse e estreia<ChevronDown size={17}/></summary>
     <div className="vd-capa-linha"><CapaDoVideo capa={capa?.url || d.poster} mudar={(url, arquivo) => setCapa({ url, arquivo })}/><label><span>Endereço da capa</span><input maxLength={2048} value={capa ? '' : d.poster} placeholder={capa ? 'Imagem escolhida' : 'https://…'} onChange={e => { setCapa(null); mudar({ poster: e.target.value }); }}/></label></div>
     <label><span>Sinopse</span><textarea rows={3} maxLength={5000} value={d.sinopse} onChange={e => mudar({ sinopse: e.target.value })}/></label>
     <div className="vd-lado"><label><span>Estreia</span><input type="datetime-local" value={local(d.estreiaEm)} onChange={e => mudar({ estreiaEm: e.target.value ? new Date(e.target.value).getTime() : null })}/></label><label><span>Minutos</span><input type="number" min={1} max={600} value={d.duracao || ''} onChange={e => mudar({ duracao: Number(e.target.value) })}/></label></div>
     {!filme && temporadas.length > 1 && <label><span>Temporada</span><Seletor value={d.temporadaId || ''} onChange={e => mudar({ temporadaId: e.target.value })}>{temporadas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}</Seletor></label>}
     <label className="vd-marcar"><input type="checkbox" checked={d.arquivado} onChange={e => mudar({ arquivado: e.target.checked })}/>Arquivar (some do site, o progresso das pessoas fica guardado)</label>
    </details>
   </div>
  </div>
  {erro && <p className="vd-erro" role="alert">{erro}</p>}
  <footer className="vd-final"><button type="button" className="button button-subtle" disabled={salvando || !!envio} onClick={() => void guardar(false)}>{d.publicado ? 'Tirar do ar' : 'Salvar rascunho'}</button><button type="button" className="button button-primary" disabled={salvando || !!envio} onClick={() => void guardar(true)}>{salvando ? 'Salvando…' : d.publicado ? 'Salvar' : 'Publicar'}</button></footer>
 </section>;
}
