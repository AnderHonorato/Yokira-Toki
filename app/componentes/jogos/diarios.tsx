'use client';
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { ArrowDown, ArrowUp, Check, Crown, Lock, Swords, X } from 'lucide-react';
import { RARIDADE_CARTA } from '@/lib/jornada';
import { jogar, novaPartida, verPartida } from '@/lib/jogos-visitante';
import type { Dica, Pista } from '@/lib/jogos-regras';
import { faiscar, festejar, misturar } from '@/lib/jogos-efeitos';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import { efeitoSom } from '@/lib/som';
import type { Titulo } from '../catalogo';
import AlbumCartas, { CartaAnime } from '../album-cartas';
import { Explosao } from '../explosao';
import { Capa, comCapa, EscolherCapa, estilo, type Navegar } from './base';

export type DiarioProps = { catalogo: Titulo[]; logado: boolean; navegar: Navegar; aoMudar: () => void };
type Dados = { versao?: number; concluido?: boolean; ganhou?: boolean; limite?: number; dica?: Dica; tentativas?: { tituloId: string; acertou: boolean; pista?: Pista }[]; respostaId?: string; indice?: number; pontos?: number; pergunta?: { sinopse: string; opcoes: string[] }; ultima?: { acertou: boolean; respostaId: string }; par?: string[]; rodada?: number; campeaoId?: string; vencedores?: string[]; restantes?: number };
/** A mesma partida para quem tem conta (no servidor) e para quem não tem (no aparelho). */
function usePartida(modo: string, { catalogo, logado, aoMudar }: DiarioProps) {
 const local = useRef<ReturnType<typeof novaPartida> | null>(null), [jogo, setJogo] = useState<Dados | null>(null), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false);
 const abrir = useCallback(async (vivo: () => boolean = () => true) => {
  try { if (!logado) { local.current = novaPartida(modo, catalogo); setJogo(verPartida(local.current) as Dados); return; } const r = await requisicaoSocial<{ jogo: Dados }>(null, { acao: 'jogo', modo }); if (vivo()) { setJogo(r.jogo); setErro(''); } }
  catch (e) { if (vivo()) setErro(mensagemErro(e)); }
 }, [modo, logado, catalogo]);
 useEffect(() => { let vivo = true; const t = setTimeout(() => void abrir(() => vivo), 0); return () => { vivo = false; clearTimeout(t); }; }, [abrir]);
 /** Devolve o estado novo sem mostrá-lo: a tela anima o resultado antes de trocar. */
 async function mandar(tituloId: string, mais: Record<string, unknown> = {}): Promise<Dados | null> {
  if (ocupado) return null; setOcupado(true); setErro('');
  try { if (!logado) { const f = jogar(local.current!, tituloId, catalogo); local.current = f.partida; return f.jogo as Dados; } const r = await requisicaoSocial<{ jogo: Dados }>(null, { acao: 'jogo', modo, tituloId, ...mais, ...(jogo?.versao === undefined ? {} : { versao: jogo.versao }) }); if (r.jogo.concluido || modo === 'duelo') aoMudar(); return r.jogo; }
  catch (e) { setErro(mensagemErro(e)); return null; } finally { setOcupado(false); }
 }
 return { jogo, setJogo, erro, ocupado, mandar, abrir };
}
const Espera = ({ erro, tentar }: { erro: string; tentar: () => void }) => erro ? <div className="jg-erro" role="alert"><p>{erro}</p><button type="button" className="jg-jogar" onClick={tentar}>Tentar de novo</button></div> : <p className="jg-espera" role="status">Preparando…</p>;
const Denovo = ({ logado, abrir }: { logado: boolean; abrir: () => void }) => logado ? <small className="jg-amanha">Tem outro amanhã</small> : <button type="button" className="jg-jogar" onClick={abrir}>Jogar de novo</button>;

export function Adivinhe(p: DiarioProps) {
 const { jogo: j, setJogo, erro, ocupado, mandar, abrir } = usePartida('adivinhe', p), achar = (id?: string) => p.catalogo.find(t => t.id === id), carta = useRef<HTMLDivElement>(null);
 if (!j) return <Espera erro={erro} tentar={() => void abrir()}/>;
 const feitas = j.tentativas || [], limite = j.limite || 6, resposta = j.concluido ? achar(j.respostaId) : undefined, d = j.dica;
 async function palpitar(t: Titulo) { const r = await mandar(t.id); if (!r) return; setJogo(r); if (r.concluido) carta.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); if (r.ganhou) { efeitoSom('premio'); festejar(); faiscar(carta.current, '#ffd36b', 50); } else efeitoSom(r.concluido ? 'aviso' : 'toque'); }
 return <div className="jg-adivinhe"><div className="jg-misterio" ref={carta} data-aberta={!!resposta} data-ganhou={!!j.ganhou}><span><i className="jg-costas"><img src="/marca/emblema-192.webp" alt=""/><b>?</b></i><i className="jg-frente">{resposta && <button type="button" onClick={() => p.navegar('titulo', { id: resposta.id })}><Capa t={resposta} vezes={resposta.nome}/></button>}</i></span>
   <div className="jg-selos" role="img" aria-label={`${limite - feitas.length} tentativas restantes`}>{Array.from({ length: limite }, (_, i) => <i key={i} data-usado={i < feitas.length} data-certo={!!feitas[i]?.acertou}/>)}</div></div>
  <div className="jg-adivinhe-lado">{d && <div className="jg-pistas"><span><small>Formato</small>{d.tipo}</span>{Array.from({ length: d.totalGeneros }, (_, i) => <span key={i} data-fechada={!d.generos[i]}><small>Gênero</small>{d.generos[i] || <Lock size={16} aria-label="Fechada"/>}</span>)}<span data-fechada={!d.ano}><small>Ano</small>{d.ano || <Lock size={16} aria-label="Fechada"/>}</span></div>}
   {resposta && <div className="jg-fim-diario"><h3>{j.ganhou ? 'Você acertou!' : 'Não foi dessa vez'}</h3><strong>{resposta.nome}</strong><Denovo logado={p.logado} abrir={() => void abrir()}/></div>}
   {feitas.length > 0 && <ol className="jg-palpites">{[...feitas].reverse().map(x => { const t = achar(x.tituloId); return t ? <li key={x.tituloId} data-certo={x.acertou}><Capa t={t}/><span><strong>{t.nome}</strong>{x.acertou ? <em data-bom="true"><Check size={14}/>É esse!</em> : x.pista && <span>{x.pista.ano ? <em>{x.pista.ano > 0 ? <ArrowUp size={14}/> : <ArrowDown size={14}/>}{x.pista.ano > 0 ? 'Mais novo que' : 'Mais antigo que'} {t.ano}</em> : <em data-bom="true"><Check size={14}/>{t.ano}</em>}{x.pista.generos.map(g => <em key={g} data-bom="true"><Check size={14}/>{g}</em>)}{!x.pista.generos.length && <em><X size={14}/>Nenhum gênero igual</em>}</span>}</span></li> : null; })}</ol>}
   {erro && <p className="jg-aviso" role="alert">{erro}</p>}
   {!j.concluido && <EscolherCapa catalogo={p.catalogo} fora={new Set(feitas.map(x => x.tituloId))} ocupado={ocupado} escolher={t => void palpitar(t)}/>}</div></div>;
}

export function Quiz(p: DiarioProps) {
 const { jogo: j, setJogo, erro, ocupado, mandar, abrir } = usePartida('quiz', p), [visto, setVisto] = useState<{ escolha: string; certa: string } | null>(null), [historia, setHistoria] = useState<boolean[]>([]);
 if (!j) return <Espera erro={erro} tentar={() => void abrir()}/>;
 const achar = (id: string) => p.catalogo.find(t => t.id === id), i = Number(j.indice || 0), q = j.pergunta;
 async function responder(id: string, alvo: Element) {
  if (visto) return; const r = await mandar(id); if (!r) return; const u = r.ultima!; setVisto({ escolha: id, certa: u.respostaId }); setHistoria([...historia, u.acertou]); efeitoSom(u.acertou ? 'mensagem' : 'aviso'); if (u.acertou) faiscar(alvo, '#8ff0b0', 34);
  setTimeout(() => { setVisto(null); setJogo(r); if (r.concluido) { efeitoSom('premio'); if ((r.pontos || 0) >= 3) festejar(); } }, 1700);
 }
 const passos = <div className="jg-passos" role="img" aria-label={`Pergunta ${Math.min(i + 1, 5)} de 5`}>{[0, 1, 2, 3, 4].map(k => <i key={k} data-agora={k === i && !j.concluido} data-certo={historia.length > k ? historia[k] : k < i ? 'sim' : ''}/>)}</div>;
 if (j.concluido || !q) return <div className="jg-quiz">{passos}<div className="jg-nota" style={estilo({ '--p': Number(j.pontos || 0) / 5 })}><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle cx="60" cy="60" r="52" pathLength="1"/></svg><strong>{j.pontos || 0}<small>/5</small></strong></div><div className="jg-fim-diario"><h3>{(j.pontos || 0) === 5 ? 'Perfeito!' : (j.pontos || 0) >= 3 ? 'Mandou bem!' : 'Quase lá!'}</h3><Denovo logado={p.logado} abrir={() => { setHistoria([]); void abrir(); }}/></div></div>;
 return <div className="jg-quiz">{passos}<blockquote className="jg-pergaminho" key={i}><p>{q.sinopse.split(' ').map((w, k) => <span key={k} style={estilo({ '--i': k })}>{w} </span>)}</p></blockquote>
  <div className="jg-respostas" key={`r${i}`}>{q.opcoes.map((id, k) => { const t = achar(id); return t && <button type="button" key={id} disabled={ocupado && !visto} style={estilo({ '--i': k })} data-estado={visto ? id === visto.certa ? 'certa' : id === visto.escolha ? 'errada' : 'fora' : ''} onClick={e => void responder(id, e.currentTarget)}><Capa t={t}/><span>{t.nome}</span>{visto && id === visto.certa && <i><Check size={30}/></i>}{visto && id === visto.escolha && id !== visto.certa && <i><X size={30}/></i>}</button>; })}</div>{erro && <p className="jg-aviso" role="alert">{erro}</p>}</div>;
}

/** Duas capas frente a frente. A escolhida cresce; a outra é cortada ao meio. */
function Ringue({ a, b, coroa, travado, escolher }: { a: Titulo; b: Titulo; coroa?: string; travado: boolean; escolher: (t: Titulo, outro: Titulo) => Promise<boolean> }) {
 const [foi, setFoi] = useState('');
 async function ir(t: Titulo, outro: Titulo, el: Element) { if (foi || travado) return; setFoi(t.id); efeitoSom('toque'); setTimeout(() => faiscar(el, '#ffb84d', 30), 260); if (!await escolher(t, outro)) setFoi(''); }
 const lado = (t: Titulo, outro: Titulo, l: string) => <button type="button" className="jg-lutador" data-lado={l} data-foi={foi ? foi === t.id ? 'venceu' : 'caiu' : ''} disabled={travado && !foi} onClick={e => void ir(t, outro, e.currentTarget)} aria-label={`Escolher ${t.nome}`}><span className="jg-metade"><Capa t={t}/></span><span className="jg-metade" aria-hidden="true"><Capa t={t}/></span>{coroa === t.id && <Crown className="jg-coroa" size={38} fill="currentColor" aria-label="Campeão atual"/>}<strong>{t.nome}</strong></button>;
 return <div className="jg-ringue" data-foi={!!foi}>{lado(a, b, 'a')}<span className="jg-vs" aria-hidden="true"><Swords size={40}/></span>{lado(b, a, 'b')}</div>;
}
function Campeao({ t, texto, children, abrir }: { t: Titulo; texto: string; children?: React.ReactNode; abrir: () => void }) { return <div className="jg-campeao"><i aria-hidden="true"/><Crown size={46} fill="currentColor" aria-hidden="true"/><small>{texto}</small><button type="button" onClick={abrir}><Capa t={t} vezes={t.nome}/></button><strong>{t.nome}</strong>{children}</div>; }

/** Rei da arena: quem vence fica e enfrenta o próximo. */
export function Duelo(p: DiarioProps) {
 const { erro, mandar } = usePartida0(p), [fila, setFila] = useState(() => misturar(comCapa(p.catalogo))), [rei, setRei] = useState<Titulo | null>(null), [serie, setSerie] = useState(0), [rodada, setRodada] = useState(0), [resta, setResta] = useState(20), [fim, setFim] = useState(false);
 const a = rei || fila[0], b = fila[(rodada + 1) % Math.max(1, fila.length)];
 if (!a || !b) return <p>Faltam capas para um duelo.</p>;
 async function escolher(t: Titulo, outro: Titulo) {
  const r = await mandar(t.id, { adversarioId: outro.id }); if (!r) return false; const sobra = r.restantes ?? resta - 1;
  setTimeout(() => { setSerie(rei?.id === t.id ? serie + 1 : 1); setRei(t); setResta(sobra); if (sobra <= 0) { setFim(true); efeitoSom('premio'); festejar(); } else setRodada(rodada + 1); }, 1050); return true;
 }
 if (fim && rei) return <Campeao t={rei} texto={`Rei da arena · ${serie} ${serie === 1 ? 'vitória' : 'vitórias'}`} abrir={() => p.navegar('titulo', { id: rei.id })}>{!p.logado && <button type="button" className="jg-jogar" onClick={() => { setFim(false); setRei(null); setRodada(0); setResta(20); setFila(misturar(fila)); }}>Jogar de novo</button>}</Campeao>;
 const adversario = b.id === a.id ? fila[(rodada + 2) % fila.length] : b;
 return <div className="jg-duelo"><div className="jg-serie"><span role="img" aria-label={`${resta} escolhas restantes`}>{Array.from({ length: 20 }, (_, i) => <i key={i} data-tem={i < resta}/>)}</span>{serie > 1 && <b key={serie}><Crown size={17} fill="currentColor" aria-hidden="true"/>{serie} seguidas</b>}</div><Ringue key={rodada} a={a} b={adversario} coroa={serie > 1 ? rei?.id : undefined} travado={false} escolher={escolher}/>{erro && <p className="jg-aviso" role="alert">{erro}</p>}</div>;
}
/** O duelo não tem partida guardada: cada escolha é uma jogada. */
function usePartida0({ logado, aoMudar }: DiarioProps) {
 const [erro, setErro] = useState('');
 return { erro, mandar: async (tituloId: string, mais: Record<string, unknown>): Promise<Dados | null> => { setErro(''); if (!logado) return {}; try { const r = await requisicaoSocial<{ jogo: Dados }>(null, { acao: 'jogo', modo: 'duelo', tituloId, ...mais }); aoMudar(); return r.jogo; } catch (e) { setErro(mensagemErro(e)); return null; } } };
}
export function Torneio(p: DiarioProps) {
 const { jogo: j, setJogo, erro, mandar, abrir } = usePartida('torneio', p), achar = (id?: string) => p.catalogo.find(t => t.id === id);
 if (!j) return <Espera erro={erro} tentar={() => void abrir()}/>;
 const campeao = achar(j.campeaoId); if (campeao) return <Campeao t={campeao} texto="Campeão do torneio" abrir={() => p.navegar('titulo', { id: campeao.id })}><Denovo logado={p.logado} abrir={() => void abrir()}/></Campeao>;
 const [a, b] = (j.par || []).map(achar), fase = j.rodada || 1;
 if (!a || !b) return <Espera erro="Um dos animes saiu do acervo. Volte amanhã para outro torneio." tentar={() => void abrir()}/>;
 async function escolher(t: Titulo) { const r = await mandar(t.id); if (!r) return false; setTimeout(() => { setJogo(r); if (r.campeaoId) { efeitoSom('premio'); festejar(); } else if (r.rodada !== fase) efeitoSom('aviso'); }, 1050); return true; }
 return <div className="jg-torneio"><ol className="jg-fases">{['Quartas', 'Semifinal', 'Final'].map((n, i) => <li key={n} data-agora={fase === i + 1} data-feita={fase > i + 1}>{n}</li>)}</ol><Ringue key={a.id + b.id + fase} a={a} b={b} travado={false} escolher={t => escolher(t)}/>{erro && <p className="jg-aviso" role="alert">{erro}</p>}</div>;
}

const COR = { comum: '#a9b8d4', rara: '#5cb8ff', epica: '#b57bff', lendaria: '#ffc65c', mitica: '#ff6fa8' } as const;
/** O pacote: puxe a tira (ou toque) para rasgar; a carta sai girando com a luz da raridade. */
export function Pacote(p: DiarioProps) {
 const [rasgo, setRasgo] = useState(0), [estado, setEstado] = useState<'fechado' | 'rasgando' | 'aberto'>('fechado'), [carta, setCarta] = useState<Titulo | null>(null), [vez, setVez] = useState(0), [resta, setResta] = useState<number | null>(null), [erro, setErro] = useState(''), dedo = useRef<number | null>(null), rasgoAgora = useRef(0);
 async function abrir() {
  if (estado !== 'fechado') return; setEstado('rasgando'); setRasgo(1); setErro(''); efeitoSom('toque');
  try {
   let t: Titulo | undefined; if (p.logado) { const r = await requisicaoSocial<{ jogo: { tituloId: string; restantes: number } }>(null, { acao: 'jogo', modo: 'gacha' }); t = p.catalogo.find(x => x.id === r.jogo.tituloId); setResta(r.jogo.restantes); p.aoMudar(); } else t = misturar(p.catalogo)[0];
   if (!t) throw new Error('Esta carta saiu do acervo.'); setTimeout(() => { setCarta(t); setVez(v => v + 1); setEstado('aberto'); efeitoSom('premio'); if ((Number(t.nota) || 0) >= 8.8) festejar(90); }, 620);
  } catch (e) { setErro(mensagemErro(e)); setEstado('fechado'); setRasgo(0); }
 }
 const mexe = (e: PointerEvent<HTMLElement>) => { if (dedo.current === null) return; rasgoAgora.current = Math.max(0, Math.min(1, (e.clientX - dedo.current) / (e.currentTarget.clientWidth * .72))); setRasgo(rasgoAgora.current); }, solta = () => { if (dedo.current === null) return; dedo.current = null; if (rasgoAgora.current > .55) void abrir(); else setRasgo(0); };
 const cor = carta ? COR[RARIDADE_CARTA(Number(carta.nota) || 0) as keyof typeof COR] : '#8a5cff';
 return <div className="jg-pacote"><div className="jg-pacote-palco" style={estilo({ '--c': cor })}>{estado === 'aberto' && carta ? <><Explosao key={vez} cor={cor} absorve={false}/><div className="sorteio-carta"><CartaAnime key={vez} titulo={carta} virando abrir={() => p.navegar('titulo', { id: carta.id })}/></div></>
   : <button type="button" className="jg-envelope" data-estado={estado} style={estilo({ '--r': rasgo })} aria-label="Abrir pacote" onPointerDown={e => { dedo.current = e.clientX; rasgoAgora.current = 0; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={mexe} onPointerUp={solta} onPointerCancel={solta} onClick={() => { if (rasgoAgora.current < .06) void abrir(); }}><span className="jg-tira"/><span className="jg-bolsa"><img src="/marca/emblema-192.webp" alt=""/><b>YOKIRA</b></span></button>}</div>
  {estado === 'aberto' && carta ? <><h3>{carta.nome}</h3>{resta === 0 ? <small className="jg-amanha">Mais três pacotes amanhã</small> : <button type="button" className="jg-jogar" onClick={() => { setCarta(null); setRasgo(0); setEstado('fechado'); }}>Abrir outro{resta !== null && ` · ${resta}`}</button>}</> : <p className="jg-puxe">Puxe para rasgar</p>}
  {erro && <p className="jg-aviso" role="alert">{erro}</p>}{p.logado && <AlbumCartas catalogo={p.catalogo} versao={vez} abrir={t => p.navegar('titulo', { id: t.id })}/>}</div>;
}
