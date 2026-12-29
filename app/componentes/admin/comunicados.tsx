'use client';
import { Seletor } from '../seletor';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bell, CircleStop, Eye, Info, PanelTop, PartyPopper, Pencil, Plus, Search, Send, SquareStack, Trash2, TriangleAlert } from 'lucide-react';
import { confirmar } from '@/lib/confirmar';
import { FORMATOS, LIMITES_AVISO, TONS, soAdministrador, type ComunicadoAdmin, type Formato, type SituacaoComunicado, type Tom } from '@/lib/comunicados';
import { origemNotificacao } from '@/lib/notificacoes';
import { PAGINAS, lerDestino, montarDestino } from '@/lib/site-config';
import { semAcento } from '../catalogo';
import { FaixaVisual, ICONES_TOM, JanelaVisual } from '../faixa-comunicado';
import EscolhaImagem from './escolha-imagem';
import type { PropsAdmin } from './tipos';
import './comunicados.css';

type Form = { id: string; titulo: string; corpo: string; formato: Formato; tom: Tom; publico: ComunicadoAdmin['publico']; handle: string; destino: string; rotulo: string; imagem: string; inicio: string; fim: string; repetir: boolean; inicioEm: number | null };
const ICONES = { faixa: PanelTop, janela: SquareStack, sino: Bell }, TOM = ICONES_TOM;
const GRUPOS: Record<SituacaoComunicado, string> = { ativo: 'No ar', agendado: 'Agendados', encerrado: 'Encerrados' };
const VAZIO: Record<SituacaoComunicado, string> = { ativo: 'Nenhum aviso no ar.', agendado: 'Nada agendado.', encerrado: 'Nenhum aviso encerrado.' };
const NOVO: Form = { id: '', titulo: '', corpo: '', formato: 'faixa', tom: 'info', publico: 'todos', handle: '', destino: '', rotulo: '', imagem: '', inicio: '', fim: '', repetir: false, inicioEm: null };
/** Horário do aparelho no formato do campo de data. */
const paraCampo = (ms: number | null) => { if (!ms) return ''; const d = new Date(ms); return new Date(ms - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const curta = (ms: number) => new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
async function mandar<T>(corpo: Record<string, unknown>): Promise<T> {
 const r = await fetch('/api/yokira', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }), d = await r.json() as T & { erro?: string };
 if (!r.ok) throw new Error(d.erro || 'Não foi possível concluir.');
 return d;
}
const mensagem = (e: unknown) => e instanceof Error ? e.message : 'Não foi possível concluir.';

export default function Comunicados({ administrador, catalogo, notificar }: PropsAdmin) {
 const [lista, setLista] = useState<ComunicadoAdmin[] | null>(null), [erro, setErro] = useState(''), [aba, setAba] = useState<SituacaoComunicado>('ativo'), [form, setForm] = useState<Form | null>(null), [ocupado, setOcupado] = useState(''), [versao, setVersao] = useState(0), [envio, setEnvio] = useState<number | null>(null);
 const vivo = useRef(true);
 useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
 useEffect(() => {
  const c = new AbortController();
  void fetch('/api/yokira?acao=comunicados', { signal: c.signal, cache: 'no-store' }).then(async r => { const d = await r.json() as { comunicados: ComunicadoAdmin[]; erro?: string }; if (!r.ok) throw new Error(d.erro || 'Não foi possível abrir os avisos.'); setLista(d.comunicados); setErro(''); }).catch(e => { if (!c.signal.aborted) setErro(mensagem(e)); });
  return () => c.abort();
 }, [versao]);
 const atualizar = useCallback(() => { setVersao(v => v + 1); window.dispatchEvent(new CustomEvent('yokira:site')); }, []);
 /** Entrega o sino em grupos. Se a tela fechar no meio, quem faltou recebe na próxima visita. */
 const entregar = async (id: string) => {
  let cursor: string | null = null, total = 0; setEnvio(0);
  try { do { const r: { enviados: number; proximo: string | null } = await mandar({ acao: 'comunicado-entregar', id, cursor }); total += r.enviados; cursor = r.proximo; if (vivo.current) setEnvio(total); } while (cursor && vivo.current); if (total) notificar(`Aviso entregue no sino de ${total.toLocaleString('pt-BR')} ${total === 1 ? 'conta' : 'contas'}.`); }
  catch { notificar('Parte das contas recebe na próxima visita.'); }
  finally { setEnvio(null); }
 };
 const agir = async (c: ComunicadoAdmin, acao: 'comunicado-encerrar' | 'comunicado-excluir') => {
  const apagar = acao === 'comunicado-excluir';
  if (!await confirmar({ titulo: apagar ? `Apagar “${c.titulo}”?` : `Encerrar “${c.titulo}”?`, texto: apagar ? c.formato === 'sino' ? 'Some também do sino de quem recebeu.' : 'Não dá para desfazer.' : c.formato === 'sino' ? 'Quem já recebeu continua com ele no sino.' : 'Ele sai do site agora.', acao: apagar ? 'Apagar' : 'Encerrar', perigo: true })) return;
  setOcupado(c.id); try { await mandar({ acao, id: c.id }); notificar(apagar ? 'Aviso apagado.' : 'Aviso encerrado.'); atualizar(); } catch (e) { notificar(mensagem(e)); } finally { setOcupado(''); }
 };
 const editar = (c: ComunicadoAdmin) => setForm({ id: c.id, titulo: c.titulo, corpo: c.corpo, formato: c.formato, tom: c.tom, publico: c.publico, handle: c.handle, destino: c.destino, rotulo: c.rotulo, imagem: c.imagem, inicio: c.situacao === 'agendado' ? paraCampo(c.inicioEm) : '', fim: c.situacao === 'encerrado' ? '' : paraCampo(c.fimEm), repetir: false, inicioEm: c.inicioEm });
 if (form) return <Formulario inicial={form} administrador={administrador} catalogo={catalogo} voltar={() => setForm(null)} pronto={async (id, tudo) => { setForm(null); setAba('ativo'); atualizar(); notificar(form.id ? 'Aviso atualizado.' : 'Aviso criado.'); if (tudo) { await entregar(id); atualizar(); } }}/>;
 const itens = lista?.filter(c => c.situacao === aba) || [];
 return <div className="cm">
  <div className="cm-topo"><nav className="segmentos" aria-label="Situação">{(Object.keys(GRUPOS) as SituacaoComunicado[]).map(g => { const n = lista?.filter(c => c.situacao === g).length || 0; return <button type="button" key={g} aria-pressed={aba === g} onClick={() => setAba(g)}>{GRUPOS[g]}{n > 0 && <em>{n}</em>}</button>; })}</nav><button type="button" className="button button-primary" onClick={() => setForm(NOVO)}><Plus size={17}/>Novo aviso</button></div>
  {envio !== null && <p className="cm-envio" role="status"><Send size={16} aria-hidden="true"/>Entregando no sino: {envio.toLocaleString('pt-BR')}</p>}
  {erro ? <div className="administracao-aviso" role="alert"><p>{erro}</p><button type="button" className="button button-subtle" onClick={() => setVersao(v => v + 1)}>Tentar de novo</button></div>
   : !lista ? <div className="cm-lista" aria-busy="true" aria-label="Carregando avisos">{[0, 1, 2].map(i => <span key={i} className="cm-fantasma"/>)}</div>
   : !itens.length ? <div className="cm-vazio"><Bell size={30} aria-hidden="true"/><p>{VAZIO[aba]}</p></div>
   : <ul className="cm-lista" key={aba}>{itens.map(c => { const Icone = ICONES[c.formato]; return <li key={c.id} data-tom={c.tom}><span className="cm-icone" title={FORMATOS[c.formato]}><Icone size={19} aria-label={FORMATOS[c.formato]}/></span><div><h3>{c.titulo}</h3>{c.corpo && <p>{c.corpo}</p>}
     <small>{c.publico === 'pessoa' ? `@${c.handle || 'conta apagada'}` : c.publico === 'todos' ? 'Todos' : 'Só logados'} · {c.situacao === 'agendado' ? `começa ${curta(c.inicioEm)}` : c.fimEm ? `${c.situacao === 'encerrado' ? 'acabou' : 'até'} ${curta(c.fimEm)}` : `desde ${curta(c.inicioEm)}`} · {c.autor}</small>
     {c.situacao !== 'agendado' && <span className="cm-vistos" title={c.formato === 'sino' ? undefined : 'Só pessoas com conta'}><Eye size={15} aria-hidden="true"/>{c.formato === 'sino' ? `${c.vistos} de ${c.fechados} leram` : `${c.vistos} ${c.vistos === 1 ? 'conta viu' : 'contas viram'}${c.fechados ? `, ${c.fechados} ${c.fechados === 1 ? 'fechou' : 'fecharam'}` : ''}`}</span>}</div>
     {c.podeMexer && <span className="cm-acoes">{(administrador || !soAdministrador(c.formato, c.publico)) && <button type="button" disabled={!!ocupado} aria-label={`${c.situacao === 'encerrado' ? 'Reativar' : 'Editar'} ${c.titulo}`} title={c.situacao === 'encerrado' ? 'Reativar' : 'Editar'} onClick={() => editar(c)}><Pencil size={17}/></button>}{c.situacao !== 'encerrado' && <button type="button" disabled={!!ocupado} aria-label={`Encerrar ${c.titulo}`} title="Encerrar" onClick={() => void agir(c, 'comunicado-encerrar')}><CircleStop size={17}/></button>}<button type="button" disabled={!!ocupado} aria-label={`Apagar ${c.titulo}`} title="Apagar" onClick={() => void agir(c, 'comunicado-excluir')}><Trash2 size={17}/></button></span>}</li>; })}</ul>}
 </div>;
}

function Formulario({ inicial, administrador, catalogo, voltar, pronto }: { inicial: Form; administrador: boolean; catalogo: PropsAdmin['catalogo']; voltar: () => void; pronto: (id: string, tudo: boolean) => void | Promise<void> }) {
 const [f, setF] = useState(inicial), [erro, setErro] = useState(''), [enviando, setEnviando] = useState(false), [agendar, setAgendar] = useState(!!inicial.inicio), [terminar, setTerminar] = useState(!!inicial.fim), [busca, setBusca] = useState('');
 const mudar = (p: Partial<Form>) => { setErro(''); setF(a => ({ ...a, ...p })); };
 const sino = f.formato === 'sino', travado = !!f.id && inicial.formato === 'sino', sujo = JSON.stringify(f) !== JSON.stringify(inicial), destino = lerDestino(f.destino), escolha = destino ? destino.pagina : '';
 const escolherFormato = (formato: Formato) => mudar({ formato, publico: formato === 'sino' ? !administrador ? 'pessoa' : f.publico === 'logados' ? 'todos' : f.publico : f.publico === 'pessoa' ? 'todos' : f.publico, destino: formato === 'sino' && origemNotificacao(f.destino).caminho !== f.destino ? '' : f.destino });
 const abre = (d: string) => !sino || origemNotificacao(d).caminho === d, publicos: [Form['publico'], string][] = [...(!sino || administrador ? [['todos', sino ? 'Todas as contas' : 'Todos']] as [Form['publico'], string][] : []), ...(!sino ? [['logados', 'Só logados']] as [Form['publico'], string][] : []), ...(sino ? [['pessoa', 'Uma pessoa']] as [Form['publico'], string][] : [])];
 const titulo = destino?.pagina === 'titulo' ? catalogo.find(t => t.id === destino.params.id) : null, q = semAcento(busca.trim()), achados = q ? catalogo.filter(t => semAcento(t.nome).includes(q)).slice(0, 6) : [];
 const sair = async () => { if (!sujo || await confirmar({ titulo: 'Sair sem salvar?', texto: 'O que você escreveu se perde.', acao: 'Sair', perigo: true })) voltar(); };
 const enviar = async () => {
  if (f.titulo.trim().length < 3) { setErro('Escreva um título com pelo menos 3 letras.'); return; }
  if (f.publico === 'pessoa' && f.handle.replace('@', '').trim().length < 2) { setErro('Informe o @ da pessoa.'); return; }
  if (escolha === 'titulo' && !titulo) { setErro('Escolha o anime que o botão abre.'); return; }
  const inicioEm = agendar && f.inicio ? new Date(f.inicio).getTime() : f.inicioEm && f.inicioEm <= Date.now() ? f.inicioEm : null, fimEm = terminar && f.fim ? new Date(f.fim).getTime() : null;
  if (agendar && !f.inicio) { setErro('Escolha quando o aviso começa.'); return; }
  if (terminar && !f.fim) { setErro('Escolha quando o aviso acaba.'); return; }
  if (soAdministrador(f.formato, f.publico) && !f.id && !await confirmar({ titulo: sino ? 'Avisar todas as contas?' : 'Abrir uma janela no site?', texto: `“${f.titulo.trim()}” ${sino ? 'vai para o sino de todo mundo' : `aparece na frente de tudo para ${f.publico === 'todos' ? 'todos' : 'quem está logado'}`}.`, acao: agendar ? 'Agendar' : 'Enviar', perigo: true })) return;
  setEnviando(true); setErro('');
  try { const r = await mandar<{ id: string; entregar: boolean }>({ acao: 'comunicado-salvar', ...(f.id ? { id: f.id } : {}), titulo: f.titulo, corpo: f.corpo, formato: f.formato, tom: f.tom, publico: f.publico, handle: f.handle, destino: f.destino, rotulo: f.rotulo, imagem: f.imagem, inicioEm, fimEm, repetir: f.repetir }); await pronto(r.id, r.entregar); }
  catch (e) { setErro(mensagem(e)); setEnviando(false); }
 };
 const visual = { id: 'previa', titulo: f.titulo || 'Título do aviso', corpo: f.corpo, formato: f.formato, tom: f.tom, destino: f.destino, rotulo: f.rotulo || 'Ver', imagem: f.imagem }, nada = () => {};
 return <form className="cm cm-form" onKeyDown={e => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault(); }} onSubmit={e => { e.preventDefault(); void enviar(); }}>
  <button type="button" className="cm-voltar" onClick={() => void sair()}><ArrowLeft size={18}/>Avisos</button>
  <div className="cm-colunas"><div className="cm-campos">
   <fieldset disabled={travado}><legend>Onde aparece</legend><div className="cm-opcoes">{(Object.keys(FORMATOS) as Formato[]).filter(x => administrador || x !== 'janela').map(x => { const Icone = ICONES[x]; return <button type="button" key={x} aria-pressed={f.formato === x} disabled={!!f.id && !travado && x === 'sino'} onClick={() => escolherFormato(x)}><Icone size={20}/>{FORMATOS[x]}</button>; })}</div></fieldset>
   <fieldset disabled={travado}><legend>Para quem</legend><div className="cm-opcoes">{publicos.map(([id, nome]) => <button type="button" key={id} aria-pressed={f.publico === id} onClick={() => mudar({ publico: id })}>{nome}</button>)}</div>{f.publico === 'pessoa' && <label><span className="sr-only">@ da pessoa</span><input value={f.handle} maxLength={31} autoCapitalize="none" autoComplete="off" placeholder="@pessoa" onChange={e => mudar({ handle: e.target.value })}/></label>}</fieldset>
   {!sino && <fieldset><legend>Tom</legend><div className="cm-opcoes">{(Object.keys(TONS) as Tom[]).map(x => { const Icone = TOM[x]; return <button type="button" key={x} data-tom={x} aria-pressed={f.tom === x} onClick={() => mudar({ tom: x })}><Icone size={18}/>{TONS[x]}</button>; })}</div></fieldset>}
   <label><span>Título<small aria-hidden="true">{f.titulo.length}/{LIMITES_AVISO.titulo}</small></span><input value={f.titulo} maxLength={LIMITES_AVISO.titulo} onChange={e => mudar({ titulo: e.target.value })}/></label>
   <label><span>Texto<small aria-hidden="true">{f.corpo.length}/{LIMITES_AVISO.corpo}</small></span><textarea rows={3} value={f.corpo} maxLength={LIMITES_AVISO.corpo} onChange={e => mudar({ corpo: e.target.value })}/></label>
   {f.formato === 'faixa' && <p className="se-nota">Fica no topo até você encerrar ou o prazo acabar. Com mais de uma faixa, elas se revezam sozinhas.</p>}
   {f.formato === 'janela' && <EscolhaImagem vazio valor={f.imagem} catalogo={catalogo} mudar={imagem => mudar({ imagem })}/>}
   <div className="cm-dupla"><label><span>{sino ? 'Ao tocar, abre' : 'Botão abre'}</span><Seletor value={escolha} onChange={e => mudar({ destino: e.target.value ? montarDestino(e.target.value) : '' })}><option value="">{sino ? 'O perfil' : 'Sem botão'}</option>{Object.entries(PAGINAS).filter(([id]) => abre(montarDestino(id))).map(([id, p]) => <option key={id} value={id}>{p.nome}</option>)}{abre(montarDestino('titulo', { id: '1' })) && <option value="titulo">Um anime…</option>}{destino && !Object.hasOwn(PAGINAS, destino.pagina) && destino.pagina !== 'titulo' && <option value={destino.pagina}>Endereço atual</option>}</Seletor></label>
    {!sino && f.destino && <label><span>Texto do botão</span><input value={f.rotulo} maxLength={LIMITES_AVISO.rotulo} placeholder="Ver" onChange={e => mudar({ rotulo: e.target.value })}/></label>}</div>
   {escolha === 'titulo' && <div className="cm-anime"><label className="cm-busca"><span className="sr-only">Buscar anime</span><Search size={16} aria-hidden="true"/><input type="search" value={busca} placeholder={titulo?.nome || 'Nome do anime'} onChange={e => setBusca(e.target.value)}/></label>{achados.map(t => <button type="button" key={t.id} onClick={() => { mudar({ destino: montarDestino('titulo', { id: t.id }) }); setBusca(''); }}><img src={t.poster} alt=""/>{t.nome}</button>)}</div>}
   <div className="cm-dupla"><div><label className="chave"><input type="checkbox" role="switch" checked={agendar} onChange={e => setAgendar(e.target.checked)}/>Agendar início</label>{agendar && <label><span className="sr-only">Começa em</span><input type="datetime-local" value={f.inicio} onChange={e => mudar({ inicio: e.target.value })}/></label>}</div>
    <div><label className="chave"><input type="checkbox" role="switch" checked={terminar} onChange={e => setTerminar(e.target.checked)}/>Tem hora para acabar</label>{terminar && <label><span className="sr-only">Acaba em</span><input type="datetime-local" value={f.fim} onChange={e => mudar({ fim: e.target.value })}/></label>}</div></div>
   {f.id && f.formato === 'janela' && <label className="chave"><input type="checkbox" role="switch" checked={f.repetir} onChange={e => mudar({ repetir: e.target.checked })}/>Mostrar de novo para quem fechou</label>}
  </div>
  <aside className="cm-previa" aria-label="Prévia"><div inert>{f.formato === 'faixa' ? <><FaixaVisual comunicado={visual} ir={nada}/><div className="cm-pagina"><i/><i/><i/></div></> : f.formato === 'janela' ? <div className="aviso-janela cm-janela"><JanelaVisual comunicado={visual} fechar={nada} ir={nada}/></div> : <div className="cm-sino"><span className="cm-icone"><Bell size={19}/></span><p><b>{visual.titulo}</b>{f.corpo || visual.titulo}<small>agora</small></p></div>}</div></aside></div>
  <div className="cm-barra">{erro && <p role="alert">{erro}</p>}{(sujo || !f.id || agendar !== !!inicial.inicio || terminar !== !!inicial.fim) && <button className="button button-primary" disabled={enviando}><Send size={16}/>{enviando ? 'Enviando…' : f.id ? 'Salvar' : agendar ? 'Agendar' : 'Publicar'}</button>}</div>
 </form>;
}
