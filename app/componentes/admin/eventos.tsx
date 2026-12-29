'use client';
import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowUp, Check, Merge, RotateCcw, Search, Sparkles, Trash2, X } from 'lucide-react';
import { REGRA_EMPATE, TAMANHOS_CHAVE, faltam, type Chave } from '@/lib/eventos-comunidade';
import { confirmar } from '@/lib/confirmar';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import type { Anime } from '@/lib/catalogo';
import { semAcento } from '../catalogo';
import { QuadroDaChave } from '../mata-mata';
import Modulo from '../modulo';
import Horarios from './horarios';
import type { PropsAdmin } from './tipos';
import './eventos.css';

const ABAS = [['pedidos', 'Pedidos'], ['semana', 'Anime da semana'], ['mata', 'Mata-mata'], ['horarios', 'Horários']] as const;
export default function EventosAdmin(props: PropsAdmin) {
 const [aba, setAba] = useState<string>(ABAS.find(a => a[0] === props.alvo)?.[0] || 'pedidos'), vista = props.administrador ? aba : 'pedidos';
 return <div className="ev">{props.administrador && <div className="segmentos" role="group" aria-label="Eventos">{ABAS.map(([id, nome]) => <button type="button" key={id} aria-pressed={vista === id} onClick={() => setAba(id)}>{nome}</button>)}</div>}
  <Modulo key={vista} area="admin" compacto>{vista === 'semana' ? <Semana {...props}/> : vista === 'mata' ? <Mata {...props}/> : vista === 'horarios' ? <Horarios {...props} escolher={p => <Capas {...p}/>}/> : <Pedidos {...props}/>}</Modulo></div>;
}
/** Leitura com erro à vista e nova tentativa. */
function useLeitura<T>(consulta: string) {
 const [dados, setDados] = useState<T | null>(null), [erro, setErro] = useState('');
 const carregar = useCallback((sinal?: AbortSignal) => requisicaoSocial<T>(Object.fromEntries(new URLSearchParams(consulta)), undefined, sinal).then(d => { setDados(d); setErro(''); }).catch(e => { if (!sinal?.aborted) setErro(mensagemErro(e)); }), [consulta]);
 useEffect(() => { const c = new AbortController(), t = setTimeout(() => void carregar(c.signal), consulta.includes('busca=') ? 250 : 0); return () => { clearTimeout(t); c.abort(); }; }, [carregar, consulta]);
 return { dados, erro, carregar };
}
const Espera = ({ erro, tentar }: { erro: string; tentar: () => void }) => erro ? <div className="administracao-aviso" role="alert"><p>{erro}</p><button type="button" className="button button-subtle" onClick={tentar}>Tentar de novo</button></div> : <p role="status" className="administracao-vazia">Carregando…</p>;
/** Capas para tocar. Com `ordem`, cada escolhida mostra o seu número. */
function Capas({ catalogo, escolhidos, tocar, limite, rotulo, extra }: { catalogo: Anime[]; escolhidos: string[]; tocar: (id: string) => void; limite?: number; rotulo: string; extra?: ReactNode }) {
 const [busca, setBusca] = useState(''), q = semAcento(busca.trim()), lista = catalogo.filter(t => semAcento(t.nome).includes(q)).slice(0, 60);
 return <div className="ev-capas"><div className="ev-capas-topo"><label className="ev-busca"><Search size={17} aria-hidden="true"/><input type="search" aria-label={rotulo} placeholder={rotulo} value={busca} onChange={e => setBusca(e.target.value)}/></label>{extra}</div>
  <div className="ev-grade">{lista.map(t => { const n = escolhidos.indexOf(t.id); return <button type="button" key={t.id} aria-pressed={n >= 0} disabled={n < 0 && limite !== undefined && escolhidos.length >= limite} title={t.nome} onClick={() => tocar(t.id)}><span><img src={t.poster} alt="" loading="lazy"/>{n >= 0 && <b>{limite ? n + 1 : <Check size={16} aria-label="Escolhido"/>}</b>}</span><small>{t.nome}</small></button>; })}{!lista.length && <p>Nada com esse nome.</p>}</div></div>;
}
const alternar = (lista: string[], id: string) => lista.includes(id) ? lista.filter(x => x !== id) : [...lista, id];

type Pedido = { id: string; nome: string; estado: string; resposta: string; tituloId: string | null; criadoEm: number; votos: number; juntos: number; autor: { nome: string } | null };
const ESTADOS = [['aberto', 'Abertos'], ['atendido', 'Atendidos'], ['recusado', 'Recusados']] as const;
function Pedidos({ catalogo, notificar }: PropsAdmin) {
 const [estado, setEstado] = useState('aberto'), [busca, setBusca] = useState(''), [aberto, setAberto] = useState<{ id: string; modo: 'atender' | 'recusar' | 'juntar' } | null>(null), [resposta, setResposta] = useState(''), [ocupado, setOcupado] = useState(false);
 const { dados, erro, carregar } = useLeitura<{ pedidos: Pedido[]; totais: Record<string, number> }>(new URLSearchParams({ acao: 'pedidos-equipe', estado, busca }).toString());
 const visiveis = catalogo.filter(t => !(t as Anime & { oculto?: boolean }).oculto);
 async function enviar(p: Pedido, dadosAcao: Record<string, unknown>, pronto: string) {
  setOcupado(true);
  try { await requisicaoSocial(null, { acao: 'pedido-responder', id: p.id, ...dadosAcao }); setAberto(null); setResposta(''); notificar(pronto); await carregar(); } catch (e) { notificar(mensagemErro(e)); } finally { setOcupado(false); }
 }
 const abrir = (id: string, modo: 'atender' | 'recusar' | 'juntar') => { setResposta(''); setAberto(a => a?.id === id && a.modo === modo ? null : { id, modo }); };
 const avisados = (n: number) => `${n} ${n === 1 ? 'pessoa será avisada' : 'pessoas serão avisadas'}.`;
 return <section className="geral-bloco"><div className="ev-barra"><div className="segmentos" role="group" aria-label="Situação">{ESTADOS.map(([id, nome]) => <button type="button" key={id} aria-pressed={estado === id} onClick={() => { setEstado(id); setAberto(null); }}>{nome}{dados?.totais[id] ? ` (${dados.totais[id]})` : ''}</button>)}</div>
   <label className="ev-busca"><Search size={17} aria-hidden="true"/><input type="search" aria-label="Buscar pedido" placeholder="Buscar pedido" value={busca} maxLength={80} onChange={e => setBusca(e.target.value)}/></label></div>
  {!dados || erro ? <Espera erro={erro} tentar={() => void carregar()}/> : !dados.pedidos.length ? <p className="administracao-vazia">{busca ? 'Nenhum pedido com esse nome.' : estado === 'aberto' ? 'Tudo respondido por aqui.' : 'Nada por aqui ainda.'}</p> :
   <ul className="ev-pedidos">{dados.pedidos.map(p => { const t = catalogo.find(x => x.id === p.tituloId), modo = aberto?.id === p.id ? aberto.modo : null; return <li key={p.id} data-aberto={!!modo}><div className="ev-linha"><span className="ev-votos" aria-label={`${p.votos} votos`}><ArrowUp size={15} aria-hidden="true"/>{p.votos}</span>
     <div><strong>{p.nome}</strong><small>{p.autor?.nome || 'Conta removida'} · {new Date(p.criadoEm).toLocaleDateString('pt-BR')}{p.juntos > 0 && ` · ${p.juntos} ${p.juntos === 1 ? 'junto' : 'juntos'}`}</small>{t && <small>Atendido com {t.nome}</small>}{p.resposta && <small>“{p.resposta}”</small>}</div>
     <div className="ev-acoes">{p.estado === 'aberto' ? <><button type="button" className="button button-primary" aria-expanded={modo === 'atender'} onClick={() => abrir(p.id, 'atender')}><Check size={16}/>Atender</button><button type="button" className="button button-subtle" aria-expanded={modo === 'recusar'} onClick={() => abrir(p.id, 'recusar')}>Recusar</button><button type="button" className="ev-icone" aria-label={`Juntar ${p.nome} a outro pedido`} title="Juntar" aria-expanded={modo === 'juntar'} onClick={() => abrir(p.id, 'juntar')}><Merge size={18}/></button></>
       : <button type="button" className="button button-subtle" disabled={ocupado} onClick={() => void enviar(p, { op: 'reabrir' }, 'Pedido aberto de novo.')}><RotateCcw size={16}/>Reabrir</button>}
      <button type="button" className="ev-icone" aria-label={`Excluir ${p.nome}`} title="Excluir" disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: `Excluir “${p.nome}”?`, texto: 'Os votos vão junto e ninguém é avisado.', acao: 'Excluir', perigo: true })) await enviar(p, { op: 'excluir' }, 'Pedido excluído.'); }}><Trash2 size={18}/></button></div></div>
    {modo === 'atender' && <Capas catalogo={visiveis} escolhidos={[]} rotulo="Qual título atende?" tocar={async id => { const escolhido = catalogo.find(x => x.id === id); if (!ocupado && escolhido && await confirmar({ titulo: `Atender com ${escolhido.nome}?`, texto: avisados(p.votos), acao: 'Atender' })) await enviar(p, { op: 'atender', tituloId: id }, 'Pedido atendido!'); }}/>}
    {modo === 'recusar' && <form className="ev-resposta" onSubmit={e => { e.preventDefault(); void enviar(p, { op: 'recusar', resposta }, 'Resposta enviada.'); }}><label>Resposta para quem votou<input autoFocus maxLength={200} value={resposta} placeholder="Ainda não temos esse, mas anotamos!" onChange={e => setResposta(e.target.value)}/></label><button type="submit" className="button button-primary" disabled={ocupado || resposta.trim().length < 3}>Enviar</button></form>}
    {modo === 'juntar' && <div className="ev-juntar"><p>Juntar com qual?</p>{dados.pedidos.filter(x => x.id !== p.id).map(x => <button type="button" key={x.id} disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: `Juntar em “${x.nome}”?`, texto: `Os votos de “${p.nome}” passam para lá.`, acao: 'Juntar' })) await enviar(p, { op: 'juntar', destinoId: x.id }, 'Pedidos juntados.'); }}>{x.nome}<b>{x.votos}</b></button>)}{dados.pedidos.length < 2 && <small>Não há outro pedido nesta lista.</small>}</div>}
   </li>; })}</ul>}
 </section>;
}

type PainelSemana = { termina: number; atual: string; proxima: string; parcial: { tituloId: string; total: number }[]; votos: number; campeao: { tituloId: string; total: number } | null; historico: { semana: string; votos: number }[]; concorrentes: Record<string, string[]> };
function Semana(props: PropsAdmin) {
 const { dados, erro, carregar } = useLeitura<PainelSemana>('acao=semana-equipe'), [proxima, setProxima] = useState(false);
 if (!dados || erro) return <Espera erro={erro} tentar={() => void carregar()}/>;
 const nome = (id: string) => props.catalogo.find(t => t.id === id), maior = Math.max(1, ...dados.parcial.map(p => p.total)), chave = proxima ? dados.proxima : dados.atual, dia = (s: string) => s.split('-').reverse().slice(0, 2).join('/'), campeao = dados.campeao && nome(dados.campeao.tituloId), teto = Math.max(1, ...dados.historico.map(h => h.votos));
 return <div className="ev-duas"><section className="geral-bloco"><h2>Votos desta semana<small> · termina em {faltam(dados.termina)}</small></h2><div className="ev-numeros"><span><strong>{dados.votos.toLocaleString('pt-BR')}</strong>{dados.votos === 1 ? 'voto' : 'votos'}</span>{campeao && <span className="ev-campeao"><img src={campeao.poster} alt=""/><span><small>Semana passada</small><b>{campeao.nome}</b>{dados.campeao!.total} {dados.campeao!.total === 1 ? 'voto' : 'votos'}</span></span>}</div>
   {dados.parcial.length ? <ol className="ev-barras">{dados.parcial.slice(0, 10).map((p, i) => { const t = nome(p.tituloId); return t && <li key={p.tituloId} style={{ '--i': i, '--p': p.total / maior } as CSSProperties}><img src={t.poster} alt=""/><span>{t.nome}</span><b>{p.total}</b></li>; })}</ol> : <p className="administracao-vazia">Ninguém votou ainda.</p>}
   {dados.historico.length > 1 && <ol className="ev-historico" aria-label="Votos por semana">{[...dados.historico].reverse().map(h => <li key={h.semana} style={{ '--h': h.votos / teto } as CSSProperties} title={`Semana de ${dia(h.semana)}: ${h.votos}`}><b>{h.votos}</b><i/><small>{dia(h.semana)}</small></li>)}</ol>}</section>
  <section className="geral-bloco"><h2>Quem concorre</h2><div className="segmentos" role="group" aria-label="Semana"><button type="button" aria-pressed={!proxima} onClick={() => setProxima(false)}>Esta semana</button><button type="button" aria-pressed={proxima} onClick={() => setProxima(true)}>A partir de {dia(dados.proxima)}</button></div>
   <Concorrentes key={chave} {...props} semana={chave} inicial={dados.concorrentes[chave] || []} votados={proxima ? [] : dados.parcial.map(p => p.tituloId)} aoSalvar={carregar}/></section></div>;
}
function Concorrentes({ catalogo, notificar, semana, inicial, votados, aoSalvar }: PropsAdmin & { semana: string; inicial: string[]; votados: string[]; aoSalvar: () => Promise<void> }) {
 const [lista, setLista] = useState(inicial), [salvo, setSalvo] = useState(inicial), [ocupado, setOcupado] = useState(false), mudou = [...lista].sort().join() !== [...salvo].sort().join();
 async function salvar() {
  const fora = lista.length ? votados.filter(id => !lista.includes(id)).length : 0;
  if (fora && !await confirmar({ titulo: 'Tirar quem já tem votos?', texto: `${fora} ${fora === 1 ? 'anime votado sai' : 'animes votados saem'} da disputa. Quem votou neles pode escolher outro.`, acao: 'Salvar', perigo: true })) return;
  setOcupado(true);
  try { await requisicaoSocial(null, { acao: 'semana-concorrentes', semana, titulos: lista }); setSalvo(lista); notificar('Concorrentes salvos.'); await aoSalvar(); } catch (e) { notificar(mensagemErro(e)); } finally { setOcupado(false); }
 }
 return <><Capas catalogo={catalogo.filter(t => !(t as Anime & { oculto?: boolean }).oculto)} escolhidos={lista} tocar={id => setLista(l => alternar(l, id))} rotulo="Buscar título" extra={<span className="ev-conta">{lista.length ? `${lista.length} escolhidos` : 'Todo o acervo'}</span>}/>
  <div className="ev-salvar">{lista.length > 0 && <button type="button" className="button button-subtle" onClick={() => setLista([])}><X size={16}/>Liberar todos</button>}<button type="button" className="button button-primary" disabled={!mudou || ocupado || lista.length === 1} onClick={() => void salvar()}>{ocupado ? 'Salvando…' : 'Salvar'}</button></div></>;
}

type MesMata = { mes: string; rotulo: string; tamanhos: number[]; nome: string; participantes: string[]; votos: number; chave: Chave | null };
type PainelMata = { atual: MesMata; proximo: MesMata; sugestao: string[] };
function Mata(props: PropsAdmin) {
 const { dados, erro, carregar } = useLeitura<PainelMata>('acao=mata-equipe'), [proximo, setProximo] = useState(false);
 if (!dados || erro) return <Espera erro={erro} tentar={() => void carregar()}/>;
 const m = proximo ? dados.proximo : dados.atual, achar = (id: string | null) => props.catalogo.find(t => t.id === id), campeao = achar(m.chave?.campeao || null);
 return <><div className="ev-barra"><div className="segmentos" role="group" aria-label="Mês">{[dados.atual, dados.proximo].map((x, i) => <button type="button" key={x.mes} aria-pressed={proximo === !!i} onClick={() => setProximo(!!i)}>{x.rotulo}</button>)}</div>{m.chave && <span className="ev-conta">{campeao ? `Campeão: ${campeao.nome}` : `${m.votos} ${m.votos === 1 ? 'voto' : 'votos'}`}</span>}</div>
  {m.chave ? <section className="geral-bloco ev-chave"><QuadroDaChave key={m.mes + m.chave.aberta} chave={m.chave} achar={achar}/><p className="administracao-ajuda">{REGRA_EMPATE}</p></section> : <p className="administracao-vazia">{proximo ? 'Sem chave ainda. Se ninguém montar, o site cria com os mais queridos.' : 'Este mês está sem chave.'}</p>}
  <Montar key={`${m.mes}|${m.nome}|${m.participantes.join()}|${m.votos}`} {...props} m={m} sugestao={dados.sugestao} aoSalvar={carregar}/></>;
}
function Montar({ catalogo, notificar, m, sugestao, aoSalvar }: PropsAdmin & { m: MesMata; sugestao: string[]; aoSalvar: () => Promise<void> }) {
 const [nome, setNome] = useState(m.nome || 'Mata-mata do mês'), [lista, setLista] = useState(m.participantes), [tamanho, setTamanho] = useState(m.participantes.length || m.tamanhos[m.tamanhos.length - 1] || 8), [ocupado, setOcupado] = useState(false);
 // O mês seguinte ainda não começou: lá sempre dá para trocar sem apagar nada.
 const comecou = !!m.chave && (m.votos > 0 || (m.chave.aberta ?? 1) > 1 || !!m.chave.campeao), mudouLista = lista.join() !== m.participantes.join(), visiveis = catalogo.filter(t => !(t as Anime & { oculto?: boolean }).oculto);
 async function enviar(dados: Record<string, unknown>, pronto: string) {
  setOcupado(true);
  try { await requisicaoSocial(null, { acao: 'mata-montar', mes: m.mes, nome, ...dados }); notificar(pronto); await aoSalvar(); } catch (e) { notificar(mensagemErro(e)); } finally { setOcupado(false); }
 }
 async function montar() {
  if (comecou && !await confirmar({ titulo: 'Refazer o mata-mata?', texto: `Os ${m.votos} votos somem e as rodadas começam de novo hoje.`, acao: 'Refazer', perigo: true, frase: 'REFAZER' })) return;
  await enviar({ op: 'montar', participantes: lista, refazer: comecou }, comecou ? 'Mata-mata refeito!' : 'Chave salva!');
 }
 return <section className="geral-bloco"><h2>{m.chave ? 'Ajustar' : 'Montar a chave'}</h2><form className="ev-nome" onSubmit={e => { e.preventDefault(); void enviar({ op: 'renomear' }, 'Nome salvo.'); }}><label>Nome<input maxLength={60} value={nome} onChange={e => setNome(e.target.value)}/></label>{m.chave && <button type="submit" className="button button-subtle" disabled={ocupado || !nome.trim() || nome === m.nome}>Salvar nome</button>}</form>
  {m.tamanhos.length ? <><Capas catalogo={visiveis} escolhidos={lista} limite={tamanho} tocar={id => setLista(l => alternar(l, id))} rotulo="Buscar participante" extra={<><div className="segmentos" role="group" aria-label="Tamanho da chave">{TAMANHOS_CHAVE.map(n => <button type="button" key={n} aria-pressed={tamanho === n} disabled={!m.tamanhos.includes(n)} onClick={() => { setTamanho(n); setLista(l => l.slice(0, n)); }}>{n} animes</button>)}</div><button type="button" className="button button-subtle" disabled={sugestao.length < tamanho} onClick={() => setLista(sugestao.slice(0, tamanho))}><Sparkles size={16}/>Mais queridos</button></>}/>
   <div className="ev-salvar"><span className="ev-conta">{lista.length}/{tamanho}</span>{lista.length > 0 && <button type="button" className="button button-subtle" onClick={() => setLista([])}><X size={16}/>Limpar</button>}<button type="button" className="button button-primary" disabled={ocupado || lista.length !== tamanho || (!mudouLista && !comecou)} onClick={() => void montar()}>{ocupado ? 'Salvando…' : comecou ? 'Refazer' : 'Salvar chave'}</button></div></> : <p className="administracao-ajuda">Faltam poucos dias para outra chave neste mês. Monte a do próximo.</p>}</section>;
}
