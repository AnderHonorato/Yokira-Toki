'use client';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, Ban, Check, Flag, MessageCircleHeart, PenLine, MessageSquareWarning, MicOff, Search, Trash2, Undo2, UserRound, X } from 'lucide-react';
import type { Anime } from '@/lib/catalogo';
import { haQuanto } from '@/lib/comunidade';
import { confirmar } from '@/lib/confirmar';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import type { Mensagem } from '@/lib/servidor/conversas';
import { AvatarComunidade } from '../cartao-perfil';
import { JanelaAcao, PAPEIS, podeSobre, type TipoAcao } from './pessoas';
import type { PropsAdmin } from './tipos';
import { EditarMensagem } from './editar-mensagem';
import './conversas.css';

const LUGARES = [['', 'Tudo'], ['chat', 'Chat'], ['sala', 'Salas'], ['clube', 'Clubes'], ['episodio', 'Episódios'], ['mural', 'Murais'], ['forum', 'Fórum']];
const VOLTAM = new Set(['chat', 'sala', 'publicacao', 'resposta']);
const MAXIMO = 50;
type Alvo = Pick<Mensagem, 'lugar' | 'id'>;
type Fio = { cabeca: Mensagem | null; mensagens: Mensagem[]; antes: string | null; depois: string | null };
type Mudancas = Record<string, 'apagada' | 'visivel'>;
const chaveDe = (m: Alvo) => `${m.lugar}:${m.id}`;
const resumo = (m: Mensagem) => m.titulo && m.lugar === 'publicacao' ? `${m.titulo}: ${m.corpo}` : m.corpo || (m.imagemId ? 'Foto' : 'Convite de sala');
const estaApagada = (m: Mensagem, mudancas: Mudancas) => { const v = mudancas[chaveDe(m)]; return v ? v === 'apagada' : m.oculto; };
const dia = (em: number) => new Date(em).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
const hora = (em: number) => new Date(em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
function lugarDe(m: Mensagem, catalogo: Anime[]) {
 const anime = m.tituloId ? catalogo.find(t => t.id === m.tituloId)?.nome || 'Anime' : '';
 return { chat: 'Chat global', sala: `Sala · ${anime}`, clube: `Clube · ${anime}`, episodio: `${anime} · ep. ${m.numero || '?'}`, mural: `Mural de ${m.dono || 'alguém'}`, publicacao: m.titulo || 'Fórum', resposta: m.titulo || 'Fórum', privada: `Conversa privada com ${m.dono || 'alguém'}` }[m.lugar];
}
/** `alvo` pode ser o id de uma pessoa ou `msg:lugar:id`, que abre a conversa daquela mensagem. */
function lerAlvo(alvo: string): { pessoa: string; mensagem: Alvo | null } {
 const m = /^msg:([a-z]+):(.+)$/.exec(alvo);
 return m ? { pessoa: '', mensagem: { lugar: m[1] as Mensagem['lugar'], id: m[2] } } : { pessoa: alvo, mensagem: null };
}
export default function Conversas({ usuario, administrador, catalogo, notificar, abrir, alvo }: PropsAdmin) {
 const [inicio] = useState(() => lerAlvo(alvo)), [pessoa, setPessoa] = useState(inicio.pessoa), [aberta, setAberta] = useState<Alvo | null>(inicio.mensagem);
 const [lugar, setLugar] = useState(''), [busca, setBusca] = useState(''), [termo, setTermo] = useState(''), [denuncia, setDenuncia] = useState(false), [versao, setVersao] = useState(0);
 const [escolhidas, setEscolhidas] = useState<Mensagem[]>([]), [mudancas, setMudancas] = useState<Mudancas>({}), [ocupado, setOcupado] = useState(false), [janela, setJanela] = useState<TipoAcao | null>(null), [carregandoMais, setCarregandoMais] = useState(false);
 const chave = JSON.stringify({ lugar, pessoa, busca: termo, denuncia: denuncia ? '1' : '' }), pedido = `${chave}:${versao}`;
 const [lista, setLista] = useState<{ pedido: string; itens: Mensagem[]; proximo: string | null; erro: string }>({ pedido: '', itens: [], proximo: null, erro: '' });
 useEffect(() => { const t = setTimeout(() => setTermo(busca.trim()), 350); return () => clearTimeout(t); }, [busca]);
 useEffect(() => {
  const c = new AbortController();
  void requisicaoSocial<{ mensagens: Mensagem[]; proximo: string | null }>({ acao: 'conversas', ...JSON.parse(chave) as Record<string, string> }, undefined, c.signal)
   .then(r => setLista({ pedido, itens: r.mensagens, proximo: r.proximo, erro: '' })).catch(e => { if (!c.signal.aborted) setLista({ pedido, itens: [], proximo: null, erro: mensagemErro(e) }); });
  return () => c.abort();
 }, [chave, pedido]);
 async function verMais() {
  if (!lista.proximo || carregandoMais) return;
  setCarregandoMais(true);
  try { const r = await requisicaoSocial<{ mensagens: Mensagem[]; proximo: string | null }>({ acao: 'conversas', ...JSON.parse(chave) as Record<string, string>, cursor: lista.proximo }); setLista(l => l.pedido === pedido ? { ...l, itens: [...l.itens, ...r.mensagens], proximo: r.proximo } : l); }
  catch (e) { notificar(mensagemErro(e)); } finally { setCarregandoMais(false); }
 }
 const marcadas = new Set(escolhidas.map(chaveDe)), trocando = lista.pedido !== pedido, nomeFiltrado = lista.itens.find(m => m.autor.id === pessoa)?.autor.nome || 'uma pessoa';
 function marcar(m: Mensagem) {
  if (!marcadas.has(chaveDe(m)) && escolhidas.length >= MAXIMO) return notificar(`O limite é de ${MAXIMO} por vez.`);
  setEscolhidas(l => l.some(x => chaveDe(x) === chaveDe(m)) ? l.filter(x => chaveDe(x) !== chaveDe(m)) : [...l, m]);
 }
 const autor = escolhidas.length && escolhidas.every(m => m.autor.id === escolhidas[0].autor.id) ? escolhidas[0].autor : null;
 const apagaveis = escolhidas.filter(m => m.autor.id === usuario.id || podeSobre(m.autor, usuario, administrador));
 async function apagar() {
  const n = apagaveis.length;
  if (!n || ocupado || !await confirmar({ titulo: n === 1 ? 'Apagar esta mensagem?' : `Apagar ${n} mensagens?`, texto: 'Some para todo mundo e fica no histórico da equipe.', acao: 'Apagar', perigo: true })) return;
  setOcupado(true);
  try {
   const r = await requisicaoSocial<{ feitos: string[]; recusados: number }>(null, { acao: 'conversas-apagar', itens: apagaveis.map(({ lugar: l, id }) => ({ lugar: l, id })) }), feitos = new Set(r.feitos);
   setMudancas(antes => ({ ...antes, ...Object.fromEntries(apagaveis.filter(m => feitos.has(m.id)).map(m => [chaveDe(m), 'apagada' as const])) })); setEscolhidas([]);
   notificar(r.recusados ? `${r.feitos.length} apagadas; ${r.recusados} já tinham saído.` : r.feitos.length === 1 ? 'Mensagem apagada!' : `${r.feitos.length} mensagens apagadas!`);
  } catch (e) { notificar(mensagemErro(e)); } finally { setOcupado(false); }
 }
 async function restaurar(m: Mensagem) {
  if (ocupado) return;
  setOcupado(true);
  try { await requisicaoSocial(null, { acao: 'conversas-restaurar', itens: [{ lugar: m.lugar, id: m.id }] }); setMudancas(a => ({ ...a, [chaveDe(m)]: 'visivel' })); notificar('Mensagem de volta!'); }
  catch (e) { notificar(mensagemErro(e)); } finally { setOcupado(false); }
 }
 return <div className="cv" data-aberta={!!aberta} data-barra={escolhidas.length > 0}>
  <section className="cv-lista" aria-label="Mensagens">
   <div className="cv-topo"><label className="cv-busca"><Search size={17} aria-hidden="true"/><span className="sr-only">Buscar mensagem</span><input type="search" value={busca} maxLength={80} placeholder="Texto, nome ou @" onChange={e => setBusca(e.target.value)}/></label>
    <button type="button" className="cv-denuncia" aria-pressed={denuncia} aria-label="Só com denúncia" title="Só com denúncia" onClick={() => { setDenuncia(!denuncia); setLugar(l => ['', 'forum'].includes(l) ? l : ''); }}><Flag size={18}/></button></div>
   <div className="cv-lugares" role="group" aria-label="Lugar">{LUGARES.map(([v, r]) => <button type="button" key={v} aria-pressed={lugar === v} disabled={denuncia && !['', 'forum'].includes(v)} onClick={() => setLugar(v)}>{r}</button>)}</div>
   {pessoa && <button type="button" className="cv-pessoa" onClick={() => setPessoa('')}><UserRound size={15} aria-hidden="true"/>Só de {nomeFiltrado}<X size={15} aria-label="Tirar filtro"/></button>}
   <div className="cv-rolagem">
    {lista.erro ? <div className="cv-vazio" role="alert"><p>{lista.erro}</p><button type="button" className="button button-subtle" onClick={() => setVersao(v => v + 1)}>Tentar de novo</button></div>
     : trocando && !lista.itens.length ? <div aria-busy="true">{Array.from({ length: 6 }, (_, i) => <i key={i} className="cv-fantasma"/>)}</div>
     : !lista.itens.length ? <div className="cv-vazio"><MessageCircleHeart size={36} aria-hidden="true"/><p>{denuncia ? 'Nenhuma denúncia pendente. Que paz!' : 'Nada por aqui.'}</p></div>
     : <ul data-trocando={trocando}>{lista.itens.map((m, i) => { const k = chaveDe(m), apagada = estaApagada(m, mudancas); return <li key={k} data-marcada={marcadas.has(k)} data-aberta={!!aberta && chaveDe(aberta) === k} data-apagada={apagada} style={{ '--i': i % 30 } as CSSProperties}>
      <button type="button" className="cv-marcar" aria-pressed={marcadas.has(k)} aria-label={`Selecionar mensagem de ${m.autor.nome}`} disabled={apagada} onClick={() => marcar(m)}><AvatarComunidade nome={m.autor.nome} avatar={m.autor.avatar} pequeno/><i aria-hidden="true"><Check size={15}/></i></button>
      <button type="button" className="cv-item" onClick={() => setAberta({ lugar: m.lugar, id: m.id })}><span><b>{m.autor.nome}</b><time dateTime={new Date(m.criadoEm).toISOString()}>{haQuanto(m.criadoEm)}</time></span><p>{resumo(m)}</p><small>{m.denuncias.length > 0 && <em><Flag size={11} aria-hidden="true"/>{m.denuncias.length}<span className="sr-only"> denúncias</span></em>}{apagada && 'Apagada · '}{lugarDe(m, catalogo)}</small></button></li>; })}</ul>}
    {lista.proximo && !trocando && <button type="button" className="button button-subtle cv-mais" disabled={carregandoMais} onClick={() => void verMais()}>{carregandoMais ? 'Carregando…' : 'Ver mais antigas'}</button>}
   </div>
  </section>
  {aberta ? <Janela key={chaveDe(aberta)} alvo={aberta} eu={usuario.id} catalogo={catalogo} marcadas={marcadas} mudancas={mudancas} ocupado={ocupado} aoMarcar={marcar} aoRestaurar={m => void restaurar(m)} aoVoltar={() => setAberta(null)} aoVerPessoa={id => abrir('usuarios', id)} notificar={notificar} administrador={administrador}/>
   : <section className="cv-janela cv-convite" aria-hidden="true"><MessageCircleHeart size={54}/><p>Toque numa mensagem para ver a conversa inteira</p></section>}
  {escolhidas.length > 0 && <div className="cv-barra" role="toolbar" aria-label="Ações para as mensagens escolhidas">
   <button type="button" aria-label="Limpar seleção" onClick={() => setEscolhidas([])}><X size={18}/></button><b role="status">{escolhidas.length}<span className="sr-only"> escolhidas</span></b>
   <button type="button" data-tom="ruim" disabled={ocupado || !apagaveis.length} onClick={() => void apagar()}><Trash2 size={18}/><span>Apagar</span></button>
   {autor && <><button type="button" onClick={() => abrir('usuarios', autor.id)}><UserRound size={18}/><span>Ficha</span></button>
    {podeSobre(autor, usuario, administrador) && <>{autor.papel !== 'administrador' && <button type="button" onClick={() => setJanela('silenciar')}><MicOff size={18}/><span>Silenciar</span></button>}<button type="button" onClick={() => setJanela('advertir')}><MessageSquareWarning size={18}/><span>Advertir</span></button><button type="button" onClick={() => setJanela('suspender')}><Ban size={18}/><span>Suspender</span></button></>}</>}
  </div>}
  {janela && autor && <JanelaAcao tipo={janela} alvo={autor} notificar={notificar} aoFechar={() => setJanela(null)} aoConcluir={() => setEscolhidas([])}/>}
 </div>;
}
type PropsJanela = { alvo: Alvo; eu: string; catalogo: Anime[]; marcadas: Set<string>; mudancas: Mudancas; ocupado: boolean; aoMarcar: (m: Mensagem) => void; aoRestaurar: (m: Mensagem) => void; aoVoltar: () => void; aoVerPessoa: (id: string) => void; notificar: (m: string) => void; administrador: boolean };
function Janela({ alvo, eu, catalogo, marcadas, mudancas, ocupado, aoMarcar, aoRestaurar, aoVoltar, aoVerPessoa, notificar, administrador }: PropsJanela) {
 const [fio, setFio] = useState<Fio | null>(null), [erro, setErro] = useState(''), [vez, setVez] = useState(0), [buscando, setBuscando] = useState(false), [editando, setEditando] = useState<Mensagem | null>(null);
 const caixa = useRef<HTMLDivElement>(null), distancia = useRef<number | null>(null), posicionada = useRef(false), { lugar, id } = alvo;
 useEffect(() => {
  const c = new AbortController();
  void requisicaoSocial<Fio>({ acao: 'conversa', lugar, id }, undefined, c.signal).then(r => { setFio(r); setErro(''); }).catch(e => { if (!c.signal.aborted) setErro(mensagemErro(e)); });
  return () => c.abort();
 }, [lugar, id, vez]);
 // Abre com a mensagem no meio; ao trazer as antigas, a leitura fica onde estava.
 useLayoutEffect(() => {
  const el = caixa.current; if (!fio || !el) return;
  if (distancia.current !== null) { el.scrollTop = el.scrollHeight - distancia.current; distancia.current = null; return; }
  if (posicionada.current) return;
  posicionada.current = true;
  const m = el.querySelector<HTMLElement>('[data-alvo=true]'); if (m) el.scrollTop = m.offsetTop - (el.clientHeight - m.offsetHeight) / 2;
  if (window.matchMedia('(max-width:980px)').matches) el.focus({ preventScroll: true });
 }, [fio]);
 async function crescer(sentido: 'antes' | 'depois') {
  const cursor = fio?.[sentido]; if (!cursor || buscando) return;
  setBuscando(true);
  try {
   const r = await requisicaoSocial<Fio>({ acao: 'conversa', lugar, id, sentido, cursor });
   if (sentido === 'antes' && caixa.current) distancia.current = caixa.current.scrollHeight - caixa.current.scrollTop;
   setFio(f => f && { ...f, mensagens: sentido === 'antes' ? [...r.mensagens, ...f.mensagens] : [...f.mensagens, ...r.mensagens], [sentido]: r[sentido] });
  } catch (e) { notificar(mensagemErro(e)); } finally { setBuscando(false); }
 }
 const base = fio?.cabeca || fio?.mensagens[0], comum = { alvo: chaveDe(alvo), eu, marcadas, mudancas, ocupado, aoMarcar, aoRestaurar, aoVerPessoa, aoEditar: administrador ? setEditando : undefined };
 return <section className="cv-janela" aria-label="Conversa" aria-busy={!fio && !erro}>
  <header><button type="button" aria-label="Voltar para a lista" onClick={aoVoltar}><ArrowLeft size={19}/></button><h2>{base ? lugarDe(base, catalogo) : 'Conversa'}</h2></header>
  <div className="cv-fio" ref={caixa} tabIndex={-1}>
   {erro ? <div className="cv-vazio" role="alert"><p>{erro}</p><button type="button" className="button button-subtle" onClick={() => setVez(v => v + 1)}>Tentar de novo</button></div>
    : !fio ? Array.from({ length: 5 }, (_, i) => <i key={i} className="cv-fantasma cv-fantasma-balao"/>)
     : <>{fio.cabeca && <ul><Balao m={fio.cabeca} novoDia primeira {...comum}/></ul>}
     {fio.antes && <button type="button" className="cv-crescer" disabled={buscando} onClick={() => void crescer('antes')}>Ver o que veio antes</button>}
     <ul>{fio.mensagens.map((m, i) => { const ant = fio.mensagens[i - 1], novoDia = !ant || dia(ant.criadoEm) !== dia(m.criadoEm); return <Balao key={chaveDe(m)} m={m} novoDia={novoDia} primeira={novoDia || ant.autor.id !== m.autor.id} {...comum}/>; })}</ul>
     {fio.cabeca && !fio.mensagens.length && <p className="cv-vazio">Ninguém respondeu ainda.</p>}
     {fio.depois && <button type="button" className="cv-crescer" disabled={buscando} onClick={() => void crescer('depois')}>Ver o que veio depois</button>}</>}
  </div>
  {editando && <EditarMensagem mensagem={editando} aoFechar={() => setEditando(null)} aoSalvar={corpo => { const k = chaveDe(editando); setFio(f => f && { ...f, mensagens: f.mensagens.map(m => chaveDe(m) === k ? { ...m, corpo } : m) }); setEditando(null); notificar('Texto corrigido.'); }}/>}
 </section>;
}
type PropsBalao = { aoEditar?: (m: Mensagem) => void; m: Mensagem; novoDia: boolean; primeira: boolean; alvo: string } & Pick<PropsJanela, 'eu' | 'marcadas' | 'mudancas' | 'ocupado' | 'aoMarcar' | 'aoRestaurar' | 'aoVerPessoa'>;
function Balao({ m, novoDia, primeira, alvo, eu, marcadas, mudancas, ocupado, aoMarcar, aoRestaurar, aoVerPessoa, aoEditar }: PropsBalao) {
 const k = chaveDe(m), apagada = estaApagada(m, mudancas), [semFoto, setSemFoto] = useState(false);
 return <>{novoDia && <li className="cv-dia"><span>{dia(m.criadoEm)}</span></li>}
  <li className="cv-msg" data-alvo={k === alvo} data-minha={m.autor.id === eu} data-primeira={primeira} data-apagada={apagada} data-cabeca={m.lugar === 'publicacao'}>
   {primeira ? <button type="button" className="cv-foto" aria-label={`Ficha de ${m.autor.nome}`} onClick={() => aoVerPessoa(m.autor.id)}><AvatarComunidade nome={m.autor.nome} avatar={m.autor.avatar} pequeno/></button> : <span className="cv-foto"/>}
   <div><button type="button" className="cv-balao" aria-pressed={marcadas.has(k)} disabled={apagada} onClick={() => aoMarcar(m)}>
    {primeira && <b>{m.autor.nome}{m.autor.papel !== 'membro' && <em>{PAPEIS[m.autor.papel]}</em>}{m.autor.suspenso && <em data-tom="ruim">Suspensa</em>}</b>}
    {m.lugar === 'publicacao' && <strong>{m.titulo}</strong>}{m.spoiler && <small>Marcada como spoiler</small>}
    {m.corpo && <span>{m.corpo}</span>}{m.imagemId && (semFoto ? <small>A foto não está mais disponível.</small> : <img src={'/api/comunidade/imagens/' + encodeURIComponent(m.imagemId)} alt={`Foto enviada por ${m.autor.nome}`} loading="lazy" onError={() => setSemFoto(true)}/>)}{m.convite && <span>Convite para uma sala</span>}
    <time dateTime={new Date(m.criadoEm).toISOString()}>{hora(m.criadoEm)}</time><i aria-hidden="true"><Check size={13}/></i></button>
    {m.denuncias.length > 0 && <p className="cv-motivos"><Flag size={13} aria-hidden="true"/>{m.denuncias.join(' · ')}</p>}
    {aoEditar && !apagada && ['chat', 'sala'].includes(m.lugar) && <button type="button" className="cv-editar" aria-label={`Editar texto de ${m.autor.nome}`} title="Editar texto" onClick={() => aoEditar(m)}><PenLine size={15}/></button>}
    {apagada && <p className="cv-apagada">Apagada para todos{VOLTAM.has(m.lugar) && <button type="button" disabled={ocupado} onClick={() => aoRestaurar(m)}><Undo2 size={14}/>Trazer de volta</button>}</p>}
   </div></li></>;
}
