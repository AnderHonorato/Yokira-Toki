'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ArrowDown, ArrowUp, Check, Star, X } from 'lucide-react';
import { efeitoSom } from '@/lib/som';
import { faiscar, misturar, semMovimento } from '@/lib/jogos-efeitos';
import { corrida, ninja, type Motor, type Placar as Estado } from '@/lib/jogos-canvas';
import type { Titulo } from '../catalogo';
import { Capa, comCapa, estilo, Placar, useRelogio, type JogoProps } from './base';

/** Corte ninja e Corrida do gato: a tela é um desenho só; o placar fica por cima. */
export function JogoAcao({ qual, fim }: { qual: 'ninja' | 'corrida'; fim: JogoProps['fim'] }) {
 const tela = useRef<HTMLCanvasElement>(null), motor = useRef<Motor | null>(null), aoFim = useRef(fim), [p, setP] = useState<Estado>({ pontos: 0, vidas: 3, combo: 0 }), [conta, setConta] = useState(3);
 useEffect(() => { aoFim.current = fim; });
 useEffect(() => { if (!conta) return; const t = setTimeout(() => { efeitoSom('toque'); setConta(c => c - 1); }, 620); return () => clearTimeout(t); }, [conta]);
 useEffect(() => {
  if (!tela.current) return; const m = (qual === 'ninja' ? ninja : corrida)(tela.current, { placar: setP, fim: n => aoFim.current(n), som: efeitoSom, calma: semMovimento() }); motor.current = m; m.pausar(true); return m.parar;
 }, [qual]);
 // A partida nasce parada e anda quando a contagem termina.
 useEffect(() => { if (!conta) motor.current?.pausar(false); }, [conta]);
 return <div className="jg-acao" data-qual={qual}><canvas ref={tela} aria-label={qual === 'ninja' ? 'Corte os itens com o dedo ou o mouse' : 'Toque para pular'}/>
  <Placar pontos={p.pontos} vidas={p.vidas} tempo={p.tempo} total={p.tempo === undefined ? undefined : 60} combo={qual === 'corrida' ? p.combo : 0}/>
  {conta > 0 && <b className="jg-contagem" key={conta}>{conta}</b>}
  {!conta && <span className="jg-dica">{qual === 'ninja' ? 'Deslize para cortar. Fuja das bombas.' : 'Toque para pular. No ar, toque de novo.'}</span>}</div>;
}

type Carta = { chave: number; t: Titulo };
const NIVEIS = [6, 8, 10, 12];
const baralho = (c: Titulo[], pares: number): Carta[] => { const t = misturar(comCapa(c)).slice(0, pares); return misturar([...t, ...t]).map((t, chave) => ({ chave, t })); };
export function Memoria({ catalogo, fim }: JogoProps) {
 const [nivel, setNivel] = useState(0), [cartas, setCartas] = useState(() => baralho(catalogo, NIVEIS[0])), [abertas, setAbertas] = useState<number[]>([]), [feitas, setFeitas] = useState<Set<string>>(new Set()), [pontos, setPontos] = useState(0), [combo, setCombo] = useState(0), [espiando, setEspiando] = useState(true), [saindo, setSaindo] = useState(false);
 const total = 60, [tempo, setTempo] = useRelogio(total, !espiando && !saindo, () => fim(pontos)), caixa = useRef<HTMLDivElement>(null);
 useEffect(() => { if (!espiando) return; const t = setTimeout(() => setEspiando(false), 1500 + nivel * 350); return () => clearTimeout(t); }, [espiando, nivel]);
 useEffect(() => { if (abertas.length < 2) return; const t = setTimeout(() => setAbertas([]), 720); return () => clearTimeout(t); }, [abertas]);
 const alvo = (k: number) => caixa.current?.querySelector(`[data-k="${k}"]`) || null;
 function virar(c: Carta) {
  if (espiando || saindo || abertas.length > 1 || abertas.includes(c.chave) || feitas.has(c.t.id) || tempo <= 0) return;
  efeitoSom('toque'); const outra = abertas.length ? cartas.find(x => x.chave === abertas[0]) : null; setAbertas([...abertas, c.chave]); if (!outra) return;
  if (outra.t.id !== c.t.id) { setCombo(0); return; }
  const n = new Set(feitas).add(c.t.id), ganhou = 50 * (combo + 1); setFeitas(n); setCombo(combo + 1); setPontos(pontos + ganhou); setTempo(r => Math.min(total, r + 2)); setTimeout(() => { faiscar(alvo(c.chave)); faiscar(alvo(outra.chave)); efeitoSom('mensagem'); }, 330);
  if (n.size < cartas.length / 2) return;
  setSaindo(true); setPontos(pontos + ganhou + Math.round(tempo) * 5); setTimeout(() => { efeitoSom('premio'); const prox = Math.min(nivel + 1, NIVEIS.length - 1), novo = baralho(catalogo, NIVEIS[prox]); setNivel(nivel + 1); setCartas(novo); setFeitas(new Set()); setAbertas([]); setTempo(total); setSaindo(false); setEspiando(true); }, 1500);
 }
 return <div className="jg-memoria"><Placar pontos={pontos} combo={combo} tempo={tempo} total={total} extra={<span className="jg-nivel">Fase {nivel + 1}</span>}/>
  <div className="jg-mesa" ref={caixa} key={nivel} data-saindo={saindo} style={estilo({ '--n': cartas.length })}>{cartas.map((c, i) => { const fez = feitas.has(c.t.id), vista = espiando || fez || abertas.includes(c.chave); return <button type="button" key={c.chave} data-k={c.chave} className="jg-virar" data-vista={vista} data-feita={fez} data-erro={abertas.length > 1 && abertas.includes(c.chave) && !fez} style={estilo({ '--i': i })} onClick={() => virar(c)} aria-label={vista ? c.t.nome : `Carta ${i + 1}`}><span><i className="jg-costas"><img src="/marca/emblema-192.webp" alt=""/></i><i className="jg-frente"><Capa t={c.t}/></i></span></button>; })}</div></div>;
}

const COL = 5, LIN = 7, PEDACOS = COL * LIN;
type Rodada = { certa: Titulo; opcoes: Titulo[]; abertas: Set<number> };
function novaCapa(c: Titulo[], vistas: Set<string>): Rodada { const l = comCapa(c), livres = l.filter(t => !vistas.has(t.id)), certa = misturar(livres.length ? livres : l)[0]; return { certa, opcoes: misturar([certa, ...misturar(l.filter(t => t.id !== certa.id)).slice(0, 3)]), abertas: new Set(misturar(Array.from({ length: PEDACOS }, (_, i) => i)).slice(0, 2)) }; }
export function CapaEscondida({ catalogo, fim }: JogoProps) {
 const [r, setR] = useState(() => novaCapa(catalogo, new Set())), [vistas, setVistas] = useState<Set<string>>(new Set()), [pontos, setPontos] = useState(0), [vidas, setVidas] = useState(3), [combo, setCombo] = useState(0), [resposta, setResposta] = useState(''), quadro = useRef<HTMLDivElement>(null);
 const vale = Math.max(10, 100 - (r.abertas.size - 2) * 7);
 function responder(t: Titulo) {
  if (resposta) return; setResposta(t.id); const certo = t.id === r.certa.id, novosPontos = pontos + (certo ? vale + combo * 10 : 0), restam = vidas - Number(!certo), ja = new Set(vistas).add(r.certa.id);
  if (certo) { setPontos(novosPontos); setCombo(combo + 1); efeitoSom('mensagem'); setTimeout(() => faiscar(quadro.current, '#8ff0b0', 40), 250); } else { setCombo(0); setVidas(restam); efeitoSom('aviso'); }
  setTimeout(() => { if (!restam) { fim(novosPontos); return; } setVistas(ja.size >= comCapa(catalogo).length ? new Set() : ja); setR(novaCapa(catalogo, ja)); setResposta(''); }, 1900);
 }
 return <div className="jg-capa"><Placar pontos={pontos} vidas={vidas} combo={combo}/>
  <div className="jg-capa-corpo"><div className="jg-oculta" ref={quadro} key={r.certa.id} data-revelada={!!resposta} data-certo={resposta === r.certa.id} style={estilo({ '--col': COL, '--lin': LIN })}><Capa t={r.certa}/><div>{Array.from({ length: PEDACOS }, (_, i) => <button type="button" key={i} data-aberta={r.abertas.has(i) || !!resposta} style={estilo({ '--i': i, '--d': `${(Math.abs(i % COL - 2) + Math.abs(Math.floor(i / COL) - 3)) * 55}ms` })} aria-label={`Abrir pedaço ${i + 1}`} disabled={!!resposta || r.abertas.has(i)} onClick={() => { efeitoSom('toque'); setR({ ...r, abertas: new Set(r.abertas).add(i) }); }}/>)}</div></div>
   <div className="jg-capa-lado"><span className="jg-vale" key={vale}><Star size={19} fill="currentColor" aria-hidden="true"/>{vale}</span><div className="jg-opcoes">{r.opcoes.map((t, i) => <button type="button" key={t.id} disabled={!!resposta} data-estado={resposta ? t.id === r.certa.id ? 'certa' : t.id === resposta ? 'errada' : 'fora' : ''} style={estilo({ '--i': i })} onClick={() => responder(t)}>{t.nome}{resposta && (t.id === r.certa.id ? <Check size={19}/> : t.id === resposta ? <X size={19}/> : null)}</button>)}</div></div></div></div>;
}

const FASES = [[3, 3], [3, 4], [4, 5], [5, 7]] as const;
/** Peças embaralhadas de um jeito em que nenhuma começa certa. */
function embaralhar(n: number) { for (;;) { const l = misturar(Array.from({ length: n }, (_, i) => i)); if (l.every((v, i) => v !== i)) return l; } }
export function QuebraCabeca({ catalogo, fim }: JogoProps) {
 const [ordem] = useState(() => misturar(comCapa(catalogo))), [fase, setFase] = useState(0), [c, l] = FASES[Math.min(fase, FASES.length - 1)], [pecas, setPecas] = useState(() => embaralhar(9)), [presa, setPresa] = useState<number | null>(null), [pontos, setPontos] = useState(0), [pronto, setPronto] = useState(false), total = 90;
 const [tempo, setTempo] = useRelogio(total, !pronto, () => fim(pontos)), caixa = useRef<HTMLDivElement>(null), dedo = useRef<{ i: number; x: number; y: number; el: HTMLElement; andou: boolean } | null>(null), t = ordem[fase % ordem.length];
 function trocar(a: number, b: number) {
  setPresa(null); if (a === b || pecas[a] === a || pecas[b] === b || pronto) return; const n = [...pecas]; [n[a], n[b]] = [n[b], n[a]]; setPecas(n); const novas = [a, b].filter(i => n[i] === i); efeitoSom(novas.length ? 'mensagem' : 'toque');
  setPontos(p => p + novas.length * 15); requestAnimationFrame(() => novas.forEach(i => faiscar(caixa.current?.children[i] || null, '#8df4ff', 12)));
  if (n.some((v, i) => v !== i)) return; setPronto(true); setPontos(p => p + 100 + Math.round(tempo) * 4); efeitoSom('premio'); setTimeout(() => faiscar(caixa.current, '#ffd36b', 60), 200);
  setTimeout(() => { const [c2, l2] = FASES[Math.min(fase + 1, FASES.length - 1)]; setFase(fase + 1); setPecas(embaralhar(c2 * l2)); setTempo(total); setPronto(false); }, 2200);
 }
 const desce = (e: PointerEvent<HTMLButtonElement>, i: number) => { if (pecas[i] === i || pronto) return; dedo.current = { i, x: e.clientX, y: e.clientY, el: e.currentTarget, andou: false }; e.currentTarget.setPointerCapture(e.pointerId); };
 const move = (e: PointerEvent) => { const d = dedo.current; if (!d) return; const x = e.clientX - d.x, y = e.clientY - d.y; if (!d.andou && Math.hypot(x, y) < 7) return; d.andou = true; d.el.dataset.solta = 'sim'; d.el.style.translate = `${x}px ${y}px`; };
 const sobe = (e: PointerEvent) => { const d = dedo.current; dedo.current = null; if (!d) return; d.el.style.translate = ''; delete d.el.dataset.solta; if (!d.andou) return; d.el.style.pointerEvents = 'none'; const b = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-p]'); d.el.style.pointerEvents = ''; if (b && caixa.current?.contains(b)) trocar(d.i, Number(b.dataset.p)); };
 const tocar = (i: number) => { if (pecas[i] === i || pronto) return; if (presa === null) { setPresa(i); efeitoSom('toque'); } else trocar(presa, i); };
 return <div className="jg-puzzle"><Placar pontos={pontos} tempo={tempo} total={total} extra={<span className="jg-nivel">Fase {fase + 1}</span>}/>
  <div className="jg-puzzle-corpo"><div className="jg-tabuleiro" ref={caixa} key={fase} data-pronto={pronto} style={estilo({ '--k': c, '--l': l, '--img': `url("${t.poster}")` })}>{pecas.map((v, i) => <button type="button" key={v} data-p={i} data-certa={v === i} data-presa={presa === i} style={estilo({ '--x': c > 1 ? v % c / (c - 1) * 100 + '%' : '0', '--y': l > 1 ? Math.floor(v / c) / (l - 1) * 100 + '%' : '0', '--i': i })} aria-label={`Peça ${i + 1}${v === i ? ', no lugar' : ''}`} onPointerDown={e => desce(e, i)} onPointerMove={move} onPointerUp={sobe} onPointerCancel={sobe} onClick={() => tocar(i)}/>)}</div>
   <figure className="jg-modelo"><Capa t={t}/><figcaption>{pronto ? t.nome : 'Arraste ou toque em duas peças'}</figcaption></figure></div></div>;
}

type Assunto = 'nota' | 'ano';
const valor = (t: Titulo, a: Assunto) => a === 'nota' ? t.nota.toFixed(1) : String(t.ano);
export function MaiorOuMenor({ catalogo, fim }: JogoProps) {
 const [fila, setFila] = useState(() => misturar(comCapa(catalogo).filter(t => t.nota > 0 && t.ano > 0))), [i, setI] = useState(0), [rodada, setRodada] = useState(0), [pontos, setPontos] = useState(0), [vidas, setVidas] = useState(3), [combo, setCombo] = useState(0), [certo, setCerto] = useState<boolean | null>(null), total = 9;
 const assunto: Assunto = rodada % 2 ? 'ano' : 'nota', a = fila[i], b = fila[i + 1], [tempo, setTempo] = useRelogio(total, certo === null, () => responder(null)), carta = useRef<HTMLDivElement>(null);
 function responder(maior: boolean | null) {
  if (certo !== null) return; const x = a[assunto], y = b[assunto], ok = maior !== null && (x === y || (y > x) === maior), novos = pontos + (ok ? 50 + combo * 10 + Math.round(tempo * 3) : 0), restam = vidas - Number(!ok);
  setCerto(ok); if (ok) { setPontos(novos); setCombo(combo + 1); efeitoSom('mensagem'); setTimeout(() => faiscar(carta.current, '#8ff0b0'), 420); } else { setCombo(0); setVidas(restam); efeitoSom('aviso'); }
  setTimeout(() => { if (!restam) { fim(novos); return; } if (i + 2 >= fila.length) { setFila([b, ...misturar(fila.filter(t => t.id !== b.id))]); setI(0); } else setI(i + 1); setRodada(rodada + 1); setCerto(null); setTempo(total); }, 1700);
 }
 if (!a || !b) return <p>Faltam animes com nota para este jogo.</p>;
 return <div className="jg-maior"><Placar pontos={pontos} vidas={vidas} combo={combo} tempo={tempo} total={total}/>
  <h3 key={rodada}>{assunto === 'nota' ? 'A nota é maior ou menor?' : 'É mais novo ou mais antigo?'}</h3>
  <div className="jg-dupla" key={rodada}><div className="jg-lado"><Capa t={a}/><span><strong>{a.nome}</strong><b>{valor(a, assunto)}</b></span></div>
   <div className="jg-lado" ref={carta} data-certo={certo === null ? '' : certo}><Capa t={b}/><span><strong>{b.nome}</strong>{certo === null ? <span className="jg-setas"><button type="button" onClick={() => responder(true)}><ArrowUp size={21}/>{assunto === 'nota' ? 'Maior' : 'Mais novo'}</button><button type="button" onClick={() => responder(false)}><ArrowDown size={21}/>{assunto === 'nota' ? 'Menor' : 'Mais antigo'}</button></span> : <b className="jg-sobe">{valor(b, assunto)}</b>}</span></div></div></div>;
}
