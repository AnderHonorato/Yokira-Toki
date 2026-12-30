'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Crown, Play, RotateCcw, Trophy } from 'lucide-react';
import { ehArcade, MODOS, type ModoArcade } from '@/lib/jogos-regras';
import { aquecer } from '@/lib/jogos-canvas';
import { festejar, semMovimento } from '@/lib/jogos-efeitos';
import { requisicaoSocial } from '@/lib/social-cliente';
import { efeitoSom } from '@/lib/som';
import type { Titulo } from '../catalogo';
import { Capa, comCapa, estilo, type JogoProps, type Navegar } from './base';
import { CapaEscondida, JogoAcao, MaiorOuMenor, Memoria, QuebraCabeca } from './habilidade';
import { abrirJogo, Cena, COR, NOMES, Vitrine } from './vitrine';
import { Adivinhe, Duelo, Pacote, Quiz, Torneio, type DiarioProps } from './diarios';
import './jogos.css';

const lerRecorde = (m: string) => { try { return Number(JSON.parse(localStorage.getItem('yokira-recordes') || '{}')[m]) || 0; } catch { return 0; } };
const guardarRecorde = (m: string, n: number) => { try { localStorage.setItem('yokira-recordes', JSON.stringify({ ...JSON.parse(localStorage.getItem('yokira-recordes') || '{}'), [m]: n })); } catch { /* sem espaço no aparelho */ } };

function Arcade({ modo, catalogo, logado, aoMudar }: { modo: ModoArcade; catalogo: Titulo[]; logado: boolean; aoMudar: () => void }) {
 const [estado, setEstado] = useState<'inicio' | 'jogo' | 'fim'>('inicio'), [vez, setVez] = useState(0), [recorde, setRecorde] = useState(() => lerRecorde(modo)), [res, setRes] = useState({ pontos: 0, novo: false }), [vistos, setVistos] = useState(0), palco = useRef<HTMLDivElement>(null);
 useEffect(() => { if (!logado) return; let vivo = true; void requisicaoSocial<{ jogo: { recorde: number } }>(null, { acao: 'jogo', modo }).then(r => { if (vivo) setRecorde(x => Math.max(x, r.jogo.recorde)); }).catch(() => {}); return () => { vivo = false; }; }, [modo, logado]);
 // Ao começar e ao terminar, o palco volta inteiro para a vista.
 useEffect(() => { if (estado !== 'inicio') palco.current?.scrollIntoView({ block: 'nearest', behavior: semMovimento() ? 'auto' : 'smooth' }); }, [estado]);
 // Os pontos sobem contando no resultado.
 useEffect(() => { if (estado !== 'fim') return; const t0 = performance.now(); let id = 0; const passo = (t: number) => { const k = Math.min(1, (t - t0) / 900); setVistos(Math.round(res.pontos * (1 - (1 - k) ** 3))); if (k < 1) id = requestAnimationFrame(passo); }; id = requestAnimationFrame(passo); return () => cancelAnimationFrame(id); }, [estado, res]);
 function fim(pontos: number) {
  const novo = pontos > recorde; setRes({ pontos, novo }); setEstado('fim'); efeitoSom(novo ? 'premio' : 'aviso'); if (novo) { setRecorde(pontos); guardarRecorde(modo, pontos); festejar(); }
  if (logado) void requisicaoSocial(null, { acao: 'jogo', modo, pontos: Math.min(99_999, Math.max(0, Math.round(pontos))) }).then(aoMudar).catch(() => {});
 }
 const comecar = () => { efeitoSom('toque'); setVez(v => v + 1); setVistos(0); setEstado('jogo'); }, p: JogoProps = { catalogo, fim };
 if (estado === 'jogo') return <div className="jg-partida" ref={palco} key={vez}>{modo === 'ninja' || modo === 'corrida' ? <JogoAcao qual={modo} fim={fim}/> : modo === 'memoria' ? <Memoria {...p}/> : modo === 'capa' ? <CapaEscondida {...p}/> : modo === 'puzzle' ? <QuebraCabeca {...p}/> : <MaiorOuMenor {...p}/>}</div>;
 const meta = estado === 'fim' ? recorde ? res.pontos / recorde : 0 : 0;
 return <div className="jg-entrada" ref={palco} data-fim={estado === 'fim'}><div className="jg-entrada-cena" aria-hidden="true"><Cena modo={modo} capas={comCapa(catalogo)}/></div>
  {estado === 'fim' ? <div className="jg-resultado" role="status">{res.novo && <span className="jg-novo"><Crown size={18} fill="currentColor"/>Novo recorde!</span>}<strong>{vistos}</strong><span className="jg-trofeus" aria-hidden="true">{[.34, .67, 1].map((m, i) => <Trophy key={m} size={i === 1 ? 46 : 34} data-tem={res.pontos > 0 && (res.novo || meta >= m)} style={estilo({ '--i': i })}/>)}</span>{!res.novo && recorde > 0 && <small>Recorde {recorde}</small>}<button type="button" className="jg-jogar" data-grande onClick={comecar}><RotateCcw size={19}/>De novo</button></div>
   : <div className="jg-resultado"><button type="button" className="jg-jogar" data-grande onClick={comecar}><Play size={21} fill="currentColor"/>Jogar</button>{recorde > 0 && <small><Trophy size={15}/>Recorde {recorde}</small>}</div>}</div>;
}
export default function Jogos({ catalogo, logado, modo, navegar, aoMudar }: Omit<DiarioProps, 'navegar'> & { navegar: Navegar; modo?: string }) {
 const atual = MODOS.find(m => m === modo && m !== 'tier'), capas = comCapa(catalogo);
 useEffect(() => { aquecer(); }, []);
 // Links antigos da tier list, guardados em avisos, ainda chegam por aqui.
 const antigo = modo === 'tier'; useEffect(() => { if (antigo) navegar('tier', { id: 'nova' }); }, [antigo, navegar]);
 if (!atual) return <>{modo && !antigo && <p className="jg-aviso" role="alert">Este jogo não existe. Escolha outro.</p>}<Vitrine catalogo={catalogo} navegar={navegar}/></>;
 const d: DiarioProps = { catalogo, logado, navegar, aoMudar }, minimo = atual === 'torneio' ? 8 : atual === 'memoria' ? 6 : 4;
 return <section className="jg" data-modo={atual} style={estilo({ '--c': COR[atual] })}><header className="jg-topo"><button type="button" aria-label="Voltar aos jogos" onClick={() => navegar('jogos')}><ArrowLeft size={21}/></button><h1>{NOMES[atual][0]}</h1></header>
  {capas.length < minimo ? <p className="jg-espera">Ainda faltam animes no acervo para este jogo.</p> : ehArcade(atual) ? <Arcade key={atual} modo={atual} catalogo={catalogo} logado={logado} aoMudar={aoMudar}/> : atual === 'adivinhe' ? <Adivinhe {...d}/> : atual === 'quiz' ? <Quiz {...d}/> : atual === 'duelo' ? <Duelo {...d}/> : atual === 'torneio' ? <Torneio {...d}/> : <Pacote {...d}/>}
  <nav className="jg-outros" aria-label="Outros jogos">{MODOS.filter(m => m !== atual).map(m => <button type="button" key={m} style={estilo({ '--c': COR[m] })} onClick={() => abrirJogo(m, navegar)}>{NOMES[m][0]}</button>)}</nav></section>;
}
