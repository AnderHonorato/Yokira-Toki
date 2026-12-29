'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Film, Pencil, Plus, Search } from 'lucide-react';
import type { Episodio, Temporada } from '../../../lib/servidor/temporadas';
import type { FonteEpisodio } from '../../../lib/servidor/fontes-episodio';
import { confirmar } from '@/lib/confirmar';
import { salvarSemAtropelar } from '@/lib/edicao-aberta';
import { confirmarSaida } from '@/lib/guarda-saida';
import { rotularQualidades } from '@/lib/qualidades';
import AdicionarVideos, { type Pronto } from './adicionar';
import Agendar from './agendar';
import Ficha, { type DadosFicha } from './ficha';
import { acaoAcervo, minutos } from './itens';
import './videos.css';

type Ep = Episodio & { fontes?: FonteEpisodio[] };
type Acervo = { temporadas: Temporada[]; episodios: Ep[] };
type Props = { tituloId: string; nome: string; tipo: 'Série' | 'Filme'; duracao: number; oculto: boolean; bloqueado?: boolean; notificar: (m: string) => void; onOcupado: (sim: boolean) => void; aoMostrar: () => void };

export default function PainelVideos({ tituloId, nome, tipo, duracao, oculto, bloqueado = false, notificar, onOcupado, aoMostrar }: Props) {
 const filme = tipo === 'Filme';
 const [acervo, setAcervo] = useState<Acervo | null>(null), [erro, setErro] = useState(''), [versao, setVersao] = useState(0), [agora, setAgora] = useState(0), [armazenamento, setArmazenamento] = useState<boolean | null>(null);
 const [temporadaId, setTemporadaId] = useState(''), [modo, setModo] = useState<'lista' | 'adicionar'>('lista'), [fichaId, setFichaId] = useState(''), [marcados, setMarcados] = useState<string[]>([]), [agendando, setAgendando] = useState(false), [ocupado, setOcupado] = useState(false), [busca, setBusca] = useState('');
 const [nomeTemporada, setNomeTemporada] = useState<{ id?: string; nome: string; numero: number; arquivado: boolean } | null>(null), topo = useRef<HTMLDivElement>(null);
 useEffect(() => {
  const c = new AbortController();
  void (async () => { try { const r = await fetch('/api/yokira?acao=temporadas-admin&tituloId=' + encodeURIComponent(tituloId), { cache: 'no-store', signal: c.signal }), j = await r.json() as Acervo & { erro?: string }; if (!r.ok) throw new Error(j.erro || 'Não foi possível carregar os vídeos.'); setAgora(Date.now()); setErro(''); setAcervo(j); setTemporadaId(a => j.temporadas.some(t => t.id === a) ? a : (j.temporadas.find(t => !t.arquivado) || j.temporadas[0])?.id || ''); } catch (e) { if (!c.signal.aborted) setErro(e instanceof Error ? e.message : 'Não foi possível carregar os vídeos.'); } })();
  return () => c.abort();
 }, [tituloId, versao]);
 useEffect(() => { const c = new AbortController(); void fetch('/api/midia', { signal: c.signal }).then(async r => { if (r.ok) setArmazenamento((await r.json() as { pronto: boolean }).pronto); }).catch(() => {}); return () => c.abort(); }, []);
 const temporadas = acervo?.temporadas || [], atual = temporadas.find(t => t.id === temporadaId), episodios = (acervo?.episodios || []).filter(e => filme ? e.temporadaId === null : e.temporadaId === temporadaId).sort((a, b) => a.numero - b.numero);
 const visiveis = busca.trim() ? episodios.filter(e => `${e.numero} ${e.titulo}`.toLowerCase().includes(busca.trim().toLowerCase())) : episodios, preso = bloqueado || ocupado, ficha = episodios.find(e => e.id === fichaId);
 const ocupar = (sim: boolean) => { setOcupado(sim); onOcupado(sim); }, recarregar = () => setVersao(v => v + 1), subir = () => requestAnimationFrame(() => topo.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
 const gravar = (e: Partial<Ep>, d: DadosFicha, motivo: string, abertoEm?: number) => salvarSemAtropelar<{ id: string }>({ acao: 'salvar-episodio', ...(abertoEm ? { abertoEm } : {}), ...(e.id ? { id: e.id } : {}), tituloId, ...d, temporadaId: filme ? null : d.temporadaId, numero: filme ? 1 : d.numero, motivo });
 const novaTemporada = useRef<Promise<string> | null>(null);
 async function destino() {
  if (filme) return null; if (temporadaId) return temporadaId;
  novaTemporada.current ??= acaoAcervo({ acao: 'salvar-temporada', tituloId, numero: 1, nome: 'Temporada 1', ordem: 1, arquivado: false, motivo: 'Temporada criada com o primeiro vídeo' }).then(r => r.id);
  try { const id = await novaTemporada.current; setTemporadaId(id); return id; } catch (e) { novaTemporada.current = null; throw e; }
 }
 async function adicionar(v: Pronto, publicar: boolean) {
  const existente = filme ? episodios[0] : undefined;
  if (!filme && episodios.some(e => e.numero === v.numero)) throw new Error(`O episódio ${v.numero} já existe. Mude o número ou abra ele para pôr outra qualidade.`);
  const juntas = [...(existente?.fontes || []), ...v.fontes].slice(0, 12).map((f, i) => ({ ...f, ordem: i + 1 }));
  await gravar(existente || {}, { numero: v.numero, titulo: existente?.titulo || v.titulo, sinopse: existente?.sinopse || '', duracao: minutos(v.segundos, existente?.duracao || duracao || 24), poster: existente?.poster || v.capa, publicado: publicar, estreiaEm: existente?.estreiaEm ?? null, arquivado: false, temporadaId: await destino(), fontes: juntas }, 'Vídeo adicionado');
 }
 async function emGrupo(rotulo: string, m: Partial<DadosFicha>) {
  const alvos = episodios.filter(e => marcados.includes(e.id)).filter(e => !m.publicado || e.fontes?.length); if (!alvos.length) { notificar('Nenhum dos escolhidos tem vídeo para publicar.'); return; }
  if (m.arquivado && !await confirmar({ titulo: `Arquivar ${alvos.length} ${alvos.length > 1 ? 'episódios' : 'episódio'}?`, texto: 'Eles saem do site. Dá para trazer de volta depois.', acao: 'Arquivar', perigo: true })) return;
  ocupar(true); let feitos = 0;
  try { for (const e of alvos) { await gravar(e, { numero: e.numero, titulo: e.titulo, sinopse: e.sinopse, duracao: e.duracao, poster: e.poster, publicado: e.publicado, estreiaEm: e.estreiaEm, arquivado: e.arquivado, temporadaId: e.temporadaId, fontes: e.fontes || [], ...m }, rotulo); feitos++; } notificar(`${rotulo}: ${feitos}`); setMarcados([]); } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível concluir.'); } finally { ocupar(false); recarregar(); }
 }
 async function salvarTemporada() {
  if (!nomeTemporada) return; ocupar(true); setErro('');
  try { const r = await acaoAcervo({ acao: 'salvar-temporada', tituloId, ...nomeTemporada, nome: nomeTemporada.nome.trim() || `Temporada ${nomeTemporada.numero}`, ordem: temporadas.find(t => t.id === nomeTemporada.id)?.ordem || nomeTemporada.numero, motivo: nomeTemporada.id ? 'Temporada editada' : 'Temporada criada' }); setTemporadaId(r.id); setNomeTemporada(null); setMarcados([]); recarregar(); } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); } finally { ocupar(false); }
 }
 const estado = (e: Ep) => e.arquivado ? ['Arquivado', 'arquivado'] : !e.publicado ? ['Rascunho', 'rascunho'] : e.estreiaEm && e.estreiaEm > agora ? ['Agendado', 'agendado'] : ['No ar', 'no-ar'];
 if (!acervo) return <div className="vd" aria-busy={!erro}>{erro ? <p className="vd-erro" role="alert">{erro} <button type="button" className="button button-subtle" onClick={recarregar}>Tentar de novo</button></p> : <p role="status" className="vd-carregando">Carregando vídeos…</p>}</div>;
 if (ficha) return <div className="vd" ref={topo}><Ficha key={ficha.id} episodio={ficha} filme={filme} temporadas={temporadas} armazenamento={armazenamento} onOcupado={ocupar} fechar={() => void confirmarSaida().then(ok => { if (ok) setFichaId(''); })} aoVoltarVersao={() => { setFichaId(''); recarregar(); notificar('Versão de volta!'); }} salvar={async (d, abertoEm) => { await gravar(ficha, d, 'Vídeo editado', abertoEm); notificar(d.publicado ? 'Vídeo salvo e no ar.' : 'Rascunho salvo.'); setFichaId(''); recarregar(); }}/></div>;
 return <div className="vd" ref={topo}>
  {oculto && <p className="vd-aviso" role="status"><span><b>Este título está escondido.</b> Os vídeos só aparecem quando ele estiver no site.</span><button type="button" className="button button-subtle" disabled={preso} onClick={aoMostrar}>Mostrar no site</button></p>}
  {!filme && <div className="vd-temporadas"><div role="tablist" aria-label="Temporadas">{temporadas.map(t => <button key={t.id} type="button" role="tab" aria-selected={t.id === temporadaId} disabled={preso} onClick={() => { setTemporadaId(t.id); setMarcados([]); setNomeTemporada(null); }}>{t.nome}{t.arquivado && ' · arquivada'}</button>)}
   <button type="button" className="vd-nova" disabled={preso} onClick={() => { const n = Math.max(0, ...temporadas.map(t => t.numero)) + 1; setNomeTemporada({ nome: `Temporada ${n}`, numero: n, arquivado: false }); }}><Plus size={16}/>Temporada</button></div>
   {atual && <button type="button" className="vd-icone" aria-label="Editar temporada" title="Editar temporada" disabled={preso} onClick={() => setNomeTemporada({ id: atual.id, nome: atual.nome, numero: atual.numero, arquivado: atual.arquivado })}><Pencil size={17}/></button>}</div>}
  {nomeTemporada && <form className="vd-temporada" onSubmit={e => { e.preventDefault(); void salvarTemporada(); }}><label className="vd-num"><span>Nº</span><input type="number" min={1} max={10000} required value={nomeTemporada.numero || ''} onChange={e => setNomeTemporada({ ...nomeTemporada, numero: Number(e.target.value) })}/></label><label className="vd-titulo"><span>Nome</span><input autoFocus maxLength={200} value={nomeTemporada.nome} onChange={e => setNomeTemporada({ ...nomeTemporada, nome: e.target.value })}/></label>{nomeTemporada.id && <label className="vd-marcar"><input type="checkbox" checked={nomeTemporada.arquivado} onChange={e => setNomeTemporada({ ...nomeTemporada, arquivado: e.target.checked })}/>Arquivar</label>}<button type="button" className="button button-subtle" onClick={() => setNomeTemporada(null)}>Cancelar</button><button className="button button-primary" disabled={preso}>Salvar</button></form>}
  {erro && <p className="vd-erro" role="alert">{erro}</p>}
  {modo === 'adicionar' ? <AdicionarVideos filme={filme} nome={nome} proximo={Math.max(0, ...episodios.map(e => e.numero)) + 1} usados={episodios.map(e => e.numero)} armazenamento={armazenamento} onOcupado={ocupar} fechar={() => { setModo('lista'); recarregar(); }} salvar={adicionar} concluir={(n, publicado) => { setModo('lista'); recarregar(); subir(); notificar(`${n} ${n > 1 ? 'vídeos' : 'vídeo'} ${publicado ? 'no ar' : 'em rascunho'}.`); }}/>
  : <button type="button" className="vd-grande" disabled={preso} onClick={() => setModo('adicionar')}><Plus size={22}/>{filme && episodios.length ? 'Adicionar outra qualidade' : filme ? 'Adicionar o filme' : 'Adicionar vídeos'}</button>}
  {marcados.length > 0 && <div className="vd-grupo" role="toolbar" aria-label="Ações nos escolhidos"><b>{marcados.length} {marcados.length > 1 ? 'escolhidos' : 'escolhido'}</b><button type="button" disabled={preso} onClick={() => void emGrupo('Publicados', { publicado: true, arquivado: false })}>Publicar</button><button type="button" disabled={preso} onClick={() => setAgendando(true)}>Agendar</button><button type="button" disabled={preso} onClick={() => void emGrupo('Em rascunho', { publicado: false })}>Tirar do ar</button><button type="button" disabled={preso} onClick={() => void emGrupo('Arquivados', { arquivado: true })}>Arquivar</button><button type="button" onClick={() => setMarcados([])}>Limpar</button></div>}
  {agendando && <Agendar episodios={episodios.filter(e => marcados.includes(e.id))} fechar={() => setAgendando(false)} pronto={n => { setAgendando(false); setMarcados([]); notificar(`${n} ${n > 1 ? 'episódios agendados' : 'episódio agendado'}!`); recarregar(); }}/>}
  {episodios.length > 12 && <label className="vd-busca"><Search size={16}/><input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Número ou título" aria-label="Buscar episódio"/></label>}
  {!!episodios.length && !filme && <button type="button" className="vd-todos" onClick={() => setMarcados(m => m.length === visiveis.length ? [] : visiveis.map(e => e.id))}>{marcados.length === visiveis.length ? 'Desmarcar todos' : 'Escolher todos'}</button>}
  <ul className="vd-lista">{visiveis.map(e => { const [rotulo, tom] = estado(e), marcado = marcados.includes(e.id); return <li key={e.id} data-marcado={marcado}>
   {!filme && <button type="button" className="vd-check" role="checkbox" aria-checked={marcado} aria-label={`Escolher episódio ${e.numero}`} disabled={preso} onClick={() => setMarcados(m => marcado ? m.filter(x => x !== e.id) : [...m, e.id])}>{marcado && <Check size={15}/>}</button>}
   <button type="button" className="vd-ep" disabled={preso} onClick={() => { setFichaId(e.id); subir(); }}>{e.poster ? <img src={e.poster} alt="" loading="lazy" referrerPolicy="no-referrer" onError={x => { x.currentTarget.style.visibility = 'hidden'; }}/> : <span className="vd-sem"><Film size={20}/></span>}<span><b>{!filme && `${e.numero}. `}{e.titulo}</b><small>{e.duracao} min · {e.fontes?.length ? rotularQualidades(e.fontes).map(q => q.nome).join(', ') : 'sem vídeo'}</small></span><span className="vd-selo" data-tipo={tom}>{rotulo}</span><ChevronRight size={18}/></button></li>; })}</ul>
 </div>;
}
