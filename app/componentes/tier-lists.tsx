'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Share2, ArrowDown, ArrowUp, ChevronLeft, Globe, Lock, Pencil, Plus, Search, Star, Trash2, Undo2, Users, X } from 'lucide-react';
import { confirmar } from '@/lib/confirmar';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import { diferencaTier } from '@/lib/eventos-comunidade';
import { CORES_TIER, FAIXAS_PADRAO, LIMITES_TIER, type FaixaTier, type TierList } from '@/lib/tier';
import { semAcento, type Titulo } from './catalogo';
import { LegendaDiferenca, SeloDiferenca, TierComunidade, textoDiferenca, useMediaTier, type Medias } from './media-tier';
import ImagemPronta from './imagem-pronta';
import { desenharTier } from '@/lib/cartao-imagem';
import './tier-lists.css';

const RASCUNHO = 'yokira-tier-rascunho';
const lerRascunho = (): TierList | null => { try { const l = JSON.parse(localStorage.getItem(RASCUNHO) || 'null') as TierList | null; return l && Array.isArray(l.faixas) && l.faixas.every(f => Array.isArray(f.itens)) ? { ...l, id: '' } : null; } catch { return null; } };
const NOVA: TierList = { id: '', nome: 'Meus favoritos', faixas: FAIXAS_PADRAO, publica: true, destaque: false, atualizadoEm: 0 };
/** Botão que transforma a lista em imagem. */
function ImagemTier({ lista, catalogo }: { lista: TierList; catalogo: Titulo[] }) {
 const [aberta, setAberta] = useState(false);
 return <><button type="button" className="tier-redondo" aria-label={`Compartilhar ${lista.nome} como imagem`} title="Compartilhar como imagem" onClick={() => setAberta(true)}><Share2 size={17}/></button>
  {aberta && <ImagemPronta titulo={lista.nome} arquivo="yokira-tier-list" fechar={() => setAberta(false)} desenhar={tela => desenharTier(tela, lista.nome, lista.faixas.map(f => ({ nome: f.nome, cor: f.cor, capas: f.itens.flatMap(id => catalogo.find(t => t.id === id)?.poster || []) })))}/>}</>;
}
type Navegar = (pagina: string, params?: Record<string, string>) => void;
const cor = (c: string) => ({ '--f-cor': c }) as CSSProperties;
/** Quadro só de leitura, usado no perfil e na página da lista. */
export function QuadroTier({ faixas, catalogo, abrir, limite, medias }: { faixas: FaixaTier[]; catalogo: Titulo[]; abrir?: (id: string) => void; limite?: number; medias?: Medias }) {
 return <div className="tier-quadro">{faixas.map((f, i) => { const itens = f.itens.flatMap(id => catalogo.find(t => t.id === id) || []), vistos = limite ? itens.slice(0, limite) : itens; return <div className="tier-faixa" key={i} style={cor(f.cor)}><b>{f.nome}</b><div>{vistos.map((t, j) => { const d = diferencaTier(i, faixas.length, medias?.get(t.id)); return <button type="button" key={t.id} title={t.nome + textoDiferenca(d)} aria-label={t.nome + textoDiferenca(d)} style={{ '--j': i * 3 + j } as CSSProperties} disabled={!abrir} onClick={() => abrir?.(t.id)}><img src={t.poster} alt="" loading="lazy"/>{d && <SeloDiferenca d={d}/>}</button>; })}{itens.length > vistos.length && <span>+{itens.length - vistos.length}</span>}</div></div>; })}</div>;
}
/** Listas de alguém no perfil: uma aberta por vez, para não esticar a página. */
export function TiersPerfil({ handle, proprio, catalogo, navegar }: { handle: string; proprio: boolean; catalogo: Titulo[]; navegar: Navegar }) {
 const [listas, setListas] = useState<TierList[] | null>(null), [erro, setErro] = useState(''), [atual, setAtual] = useState(''), medias = useMediaTier();
 useEffect(() => { const c = new AbortController(); void requisicaoSocial<{ listas: TierList[] }>({ acao: 'tierlists', handle }, undefined, c.signal).then(r => setListas(r.listas)).catch(e => { if (!c.signal.aborted) setErro(mensagemErro(e)); }); return () => c.abort(); }, [handle]);
 if (erro) return <p role="alert" className="tier-vazio">{erro}</p>;
 if (!listas) return <p role="status" className="tier-vazio">Carregando…</p>;
 const lista = listas.find(l => l.id === atual) || listas[0];
 if (!lista) return <div className="tier-vazio"><p>{proprio ? 'Monte sua primeira tier list e mostre aqui.' : 'Nenhuma tier list pública ainda.'}</p>{proprio && <button type="button" className="button button-primary" onClick={() => navegar('tier', { id: 'nova' })}><Plus size={18}/>Criar tier list</button>}</div>;
 return <div className="tier-perfil"><div className="tier-perfil-topo">{listas.length > 1 ? <div className="segmentos">{listas.map(l => <button type="button" key={l.id} aria-pressed={l === lista} onClick={() => setAtual(l.id)}>{l.nome}</button>)}</div> : <h2>{lista.nome}</h2>}
   <ImagemTier lista={lista} catalogo={catalogo}/>{proprio && <><button type="button" className="button button-subtle" onClick={() => navegar('tier', { id: lista.id })}><Pencil size={16}/>Editar</button><button type="button" className="button button-subtle" onClick={() => navegar('tier')}>Todas</button></>}</div>
  <QuadroTier key={lista.id} faixas={lista.faixas} catalogo={catalogo} abrir={id => navegar('titulo', { id })} medias={medias}/><LegendaDiferenca faixas={lista.faixas} medias={medias}/></div>;
}
export default function TierLists({ id, catalogo, logado, navegar, notificar }: { id: string; catalogo: Titulo[]; logado: boolean; navegar: Navegar; notificar: (m: string) => void }) {
 if (id === 'comunidade') return <DaComunidade {...{ catalogo, navegar }}/>;
 if (!logado && id === 'nova') return <Abrir key="visita" id={id} visita {...{ catalogo, navegar, notificar }}/>;
 if (!logado) return <section className="tier-pagina"><header className="page-heading"><h1>Tier list</h1></header><div className="tier-vazio"><p>Monte o seu ranking agora. Com conta, ele aparece no seu perfil.</p><button type="button" className="button button-primary" onClick={() => navegar('tier', { id: 'nova' })}><Plus size={18}/>Montar tier list</button><button type="button" className="button button-subtle" onClick={() => navegar('perfil', { voltar: 'tier' })}>Entrar</button><BotaoComunidade navegar={navegar}/></div></section>;
 return id ? <Abrir key={id} id={id} {...{ catalogo, navegar, notificar }}/> : <Minhas {...{ catalogo, navegar, notificar }}/>;
}
const BotaoComunidade = ({ navegar }: { navegar: Navegar }) => <button type="button" className="tier-da-comunidade" onClick={() => navegar('tier', { id: 'comunidade' })}><Users size={18} aria-hidden="true"/>Tier list da comunidade</button>;
function DaComunidade({ catalogo, navegar }: { catalogo: Titulo[]; navegar: Navegar }) {
 return <section className="tier-pagina"><header className="tier-topo"><button type="button" className="tier-redondo" aria-label="Voltar" onClick={() => navegar('tier')}><ChevronLeft size={21}/></button><h1>Tier list da comunidade</h1></header>
  <TierComunidade>{faixas => <QuadroTier faixas={faixas} catalogo={catalogo} abrir={id => navegar('titulo', { id })}/>}</TierComunidade></section>;
}
function Minhas({ catalogo, navegar, notificar }: { catalogo: Titulo[]; navegar: Navegar; notificar: (m: string) => void }) {
 const [listas, setListas] = useState<TierList[] | null>(null), [erro, setErro] = useState(''), medias = useMediaTier(), [rascunho, setRascunho] = useState('');
 useEffect(() => { queueMicrotask(() => setRascunho(lerRascunho()?.nome || '')); }, []);
 const carregar = useCallback(() => requisicaoSocial<{ listas: TierList[] }>({ acao: 'tierlists' }).then(r => { setListas(r.listas); setErro(''); }).catch(e => setErro(mensagemErro(e))), []);
 useEffect(() => { void carregar(); }, [carregar]);
 async function excluir(l: TierList) {
  if (!await confirmar({ titulo: `Excluir “${l.nome}”?`, texto: 'Ela some do seu perfil e não volta.', acao: 'Excluir', perigo: true })) return;
  try { await requisicaoSocial(null, { acao: 'tierlist', op: 'excluir', id: l.id }); setListas(v => v && v.filter(x => x.id !== l.id)); notificar('Tier list excluída.'); } catch (e) { notificar(mensagemErro(e)); }
 }
 return <section className="tier-pagina"><header className="tier-topo"><h1>Minhas tier lists</h1><button type="button" className="button button-primary" onClick={() => navegar('tier', { id: 'nova' })}><Plus size={18}/>Nova</button></header>
  <BotaoComunidade navegar={navegar}/>
  {rascunho && <button type="button" className="tier-da-comunidade" onClick={() => navegar('tier', { id: 'nova' })}><Pencil size={18} aria-hidden="true"/>Continuar “{rascunho}”</button>}
  {erro && <p role="alert" className="tier-vazio">{erro}</p>}
  {listas && !listas.length && <p className="tier-vazio">Nada por aqui ainda. Que tal ranquear os seus favoritos?</p>}
  <div className="tier-minhas">{listas?.map(l => <article key={l.id}><header><h2>{l.destaque && <Star size={16} aria-label="No topo do perfil"/>}{l.nome}</h2>{l.publica ? <Globe size={16} aria-label="Pública"/> : <Lock size={16} aria-label="Só você vê"/>}
    <ImagemTier lista={l} catalogo={catalogo}/><button type="button" aria-label={`Editar ${l.nome}`} onClick={() => navegar('tier', { id: l.id })}><Pencil size={17}/></button><button type="button" aria-label={`Excluir ${l.nome}`} onClick={() => void excluir(l)}><Trash2 size={17}/></button></header><QuadroTier faixas={l.faixas} catalogo={catalogo} limite={6} medias={medias}/></article>)}</div></section>;
}
function Abrir({ id, visita = false, catalogo, navegar, notificar }: { id: string; visita?: boolean; catalogo: Titulo[]; navegar: Navegar; notificar: (m: string) => void }) {
 const [lista, setLista] = useState<TierList | null>(null), [erro, setErro] = useState('');
 useEffect(() => { if (id === 'nova') { queueMicrotask(() => setLista(lerRascunho() || NOVA)); return; } void requisicaoSocial<{ listas: TierList[] }>({ acao: 'tierlists' }).then(r => { const l = r.listas.find(x => x.id === id); if (l) setLista(l); else setErro('Essa tier list não está mais aqui.'); }).catch(e => setErro(mensagemErro(e))); }, [id]);
 if (!lista) return <p className="tier-vazio" role="status">{erro || 'Carregando…'}</p>;
 return <Editor inicial={lista} visita={visita} {...{ catalogo, navegar, notificar }}/>;
}
/** Toque num anime e depois na faixa; ou arraste. No teclado, 1 a 8 escolhe a faixa e 0 devolve. */
function Editor({ inicial, visita, catalogo, navegar, notificar }: { inicial: TierList; visita: boolean; catalogo: Titulo[]; navegar: Navegar; notificar: (m: string) => void }) {
 const [lista, setLista] = useState(inicial), [passado, setPassado] = useState<FaixaTier[][]>([]), [escolhido, setEscolhido] = useState(''), [busca, setBusca] = useState(''), [faixaAberta, setFaixaAberta] = useState(-1), [salvando, setSalvando] = useState(false), [alvo, setAlvo] = useState(-2);
 const [fantasma, setFantasma] = useState<{ id: string; x: number; y: number } | null>(null), arraste = useRef<{ id: string; x: number; y: number; ativo: boolean } | null>(null), arrastou = useRef(false);
 const usados = useMemo(() => new Set(lista.faixas.flatMap(f => f.itens)), [lista.faixas]);
 const banco = catalogo.filter(t => !usados.has(t.id) && semAcento(t.nome).includes(semAcento(busca.trim()))).slice(0, 80);
 const nome = (id: string) => catalogo.find(t => t.id === id)?.nome || '';
 const trocar = (faixas: FaixaTier[]) => { setPassado(p => [...p.slice(-30), lista.faixas]); setLista(l => ({ ...l, faixas })); };
 const mover = (id: string, faixa: number) => {
  if (faixa >= lista.faixas.length) return;
  if (faixa >= 0 && !usados.has(id) && usados.size >= LIMITES_TIER.itens) { notificar(`O limite é de ${LIMITES_TIER.itens} animes por lista.`); return; }
  trocar(lista.faixas.map((f, i) => ({ ...f, itens: [...f.itens.filter(x => x !== id), ...(i === faixa ? [id] : [])] }))); setEscolhido('');
 };
 const desfazer = () => { const antes = passado[passado.length - 1]; if (antes) { setPassado(p => p.slice(0, -1)); setLista(l => ({ ...l, faixas: antes })); } };
 const sobre = (x: number, y: number) => { const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-faixa]'); return el ? Number(el.dataset.faixa) : -2; };
 const pegar = (id: string) => ({
  onPointerDown: (e: PointerEvent<HTMLElement>) => { if (e.button) return; if (e.pointerType === 'mouse') e.currentTarget.setPointerCapture(e.pointerId); arrastou.current = false; arraste.current = { id, x: e.clientX, y: e.clientY, ativo: false }; },
  onPointerMove: (e: PointerEvent<HTMLElement>) => { const a = arraste.current; if (!a || (!a.ativo && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 8)) return; if (!a.ativo) { a.ativo = true; arrastou.current = true; e.currentTarget.setPointerCapture(e.pointerId); } setFantasma({ id, x: e.clientX, y: e.clientY }); setAlvo(sobre(e.clientX, e.clientY)); },
  onPointerUp: (e: PointerEvent) => { const a = arraste.current; arraste.current = null; setFantasma(null); setAlvo(-2); if (a?.ativo) { const f = sobre(e.clientX, e.clientY); if (f > -2) mover(id, f); } },
  onPointerCancel: () => { arraste.current = null; setFantasma(null); setAlvo(-2); },
  onClick: () => { if (!arrastou.current) setEscolhido(v => v === id ? '' : id); },
  onKeyDown: (e: React.KeyboardEvent) => { if (/^[0-8]$/.test(e.key)) { e.preventDefault(); mover(id, Number(e.key) - 1); } },
 });
 const capa = (id: string) => { const t = catalogo.find(x => x.id === id); return t && <button type="button" key={id} className="tier-item" aria-pressed={escolhido === id} aria-label={t.nome} title={t.nome} {...pegar(id)}><img src={t.poster} alt="" draggable={false} loading="lazy"/></button>; };
 const editarFaixa = (i: number, m: Partial<FaixaTier>) => setLista(l => ({ ...l, faixas: l.faixas.map((f, j) => j === i ? { ...f, ...m } : f) }));
 const subir = (i: number, d: number) => { const n = [...lista.faixas]; [n[i], n[i + d]] = [n[i + d], n[i]]; trocar(n); setFaixaAberta(i + d); };
 async function salvar() {
  if (visita) { try { localStorage.setItem(RASCUNHO, JSON.stringify(lista)); } catch { notificar('Este navegador não deixou guardar a lista.'); return; } notificar('Lista guardada neste aparelho. Entre para salvar no perfil.'); navegar('perfil', { voltar: 'tier' }); return; }
  setSalvando(true);
  try { await requisicaoSocial(null, { acao: 'tierlist', op: 'salvar', id: lista.id || undefined, nome: lista.nome, faixas: lista.faixas, publica: lista.publica, destaque: lista.destaque }); if (!lista.id) try { localStorage.removeItem(RASCUNHO); } catch { /* Nada a limpar. */ } notificar('Tier list salva!'); navegar('tier'); }
  catch (e) { notificar(mensagemErro(e)); setSalvando(false); }
 }
 const sair = async () => { if (!passado.length || await confirmar({ titulo: 'Sair sem salvar?', texto: 'As mudanças desta tier list se perdem.', acao: 'Sair', perigo: true })) navegar('tier'); };
 return <section className="tier-pagina tier-editor" data-escolhendo={!!escolhido}>
  <header className="tier-topo"><button type="button" className="tier-redondo" aria-label="Voltar" onClick={() => void sair()}><ChevronLeft size={21}/></button><h1 className="sr-only">Editar tier list</h1><input aria-label="Nome da tier list" maxLength={60} value={lista.nome} onChange={e => setLista(l => ({ ...l, nome: e.target.value }))}/>
   <button type="button" className="tier-redondo" aria-label="Desfazer" disabled={!passado.length} onClick={desfazer}><Undo2 size={19}/></button><button type="button" className="button button-primary" disabled={salvando || !usados.size || lista.nome.trim().length < 1} onClick={() => void salvar()}>{salvando ? 'Salvando…' : 'Salvar'}</button></header>
  <div className="tier-opcoes"><button type="button" aria-pressed={lista.publica} onClick={() => setLista(l => ({ ...l, publica: !l.publica }))}>{lista.publica ? <Globe size={16}/> : <Lock size={16}/>}{lista.publica ? 'Pública' : 'Só eu vejo'}</button><button type="button" aria-pressed={lista.destaque} onClick={() => setLista(l => ({ ...l, destaque: !l.destaque }))}><Star size={16}/>Primeira do perfil</button></div>
  <div className="tier-quadro">{lista.faixas.map((f, i) => <div key={i} className="tier-faixa" data-faixa={i} data-alvo={alvo === i} style={cor(f.cor)}>
    <button type="button" className="tier-letra" aria-expanded={faixaAberta === i} aria-label={escolhido ? `Colocar ${nome(escolhido)} em ${f.nome}` : `Editar a faixa ${f.nome}`} onClick={() => escolhido ? mover(escolhido, i) : setFaixaAberta(v => v === i ? -1 : i)}>{f.nome}</button><div>{f.itens.map(capa)}</div>
    {faixaAberta === i && !escolhido && <div className="tier-ajuste"><input aria-label="Nome da faixa" maxLength={20} value={f.nome} onChange={e => editarFaixa(i, { nome: e.target.value })}/><span>{CORES_TIER.map(c => <button type="button" key={c} aria-label={`Cor ${c}`} aria-pressed={c === f.cor} style={cor(c)} onClick={() => editarFaixa(i, { cor: c })}/>)}</span>
     <button type="button" className="tier-redondo" aria-label="Subir faixa" disabled={!i} onClick={() => subir(i, -1)}><ArrowUp size={17}/></button><button type="button" className="tier-redondo" aria-label="Descer faixa" disabled={i === lista.faixas.length - 1} onClick={() => subir(i, 1)}><ArrowDown size={17}/></button>
     <button type="button" className="tier-redondo" aria-label="Excluir faixa" disabled={lista.faixas.length <= 2} onClick={async () => { if (!f.itens.length || await confirmar({ titulo: `Excluir a faixa ${f.nome}?`, texto: 'Os animes dela voltam para a lista de baixo.', acao: 'Excluir', perigo: true })) { trocar(lista.faixas.filter((_, j) => j !== i)); setFaixaAberta(-1); } }}><Trash2 size={17}/></button></div>}
   </div>)}
   {lista.faixas.length < LIMITES_TIER.faixas && <button type="button" className="tier-nova" onClick={() => trocar([...lista.faixas, { nome: 'Nova', cor: CORES_TIER[lista.faixas.length], itens: [] }])}><Plus size={17}/>Faixa</button>}</div>
  <div className="tier-banco" data-faixa={-1} data-alvo={alvo === -1}><label><Search size={17}/><input type="search" aria-label="Buscar anime" placeholder="Buscar anime" value={busca} onChange={e => setBusca(e.target.value)}/><small>{usados.size}/{LIMITES_TIER.itens}</small></label><div>{banco.map(t => capa(t.id))}{!banco.length && <p>Nenhum anime por aqui.</p>}</div></div>
  {escolhido && <div className="tier-escolha" role="group" aria-label={`Onde colocar ${nome(escolhido)}`}><strong>{nome(escolhido)}</strong><div>{lista.faixas.map((f, i) => <button type="button" key={i} style={cor(f.cor)} onClick={() => mover(escolhido, i)}>{f.nome}</button>)}{usados.has(escolhido) && <button type="button" className="tier-tirar" onClick={() => mover(escolhido, -1)}>Tirar</button>}<button type="button" className="tier-tirar" aria-label="Cancelar" onClick={() => setEscolhido('')}><X size={18}/></button></div></div>}
  {fantasma && <span className="tier-fantasma" style={{ left: fantasma.x, top: fantasma.y }}><img src={catalogo.find(t => t.id === fantasma.id)?.poster} alt=""/></span>}
 </section>;
}
