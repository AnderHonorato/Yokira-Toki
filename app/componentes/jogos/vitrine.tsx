'use client';
import type { ReactNode } from 'react';
import { Crown } from 'lucide-react';
import { MODOS, type Modo } from '@/lib/jogos-regras';
import type { Titulo } from '../catalogo';
import { Capa, comCapa, estilo, type Navegar } from './base';
import './vitrine.css';

export const NOMES: Record<Modo, [string, string]> = {
 corrida: ['Corrida do gato', 'Pule, pegue os peixes, ligue o turbo'], ninja: ['Corte ninja', 'Um minuto de lâmina'], memoria: ['Memória', 'Ache os pares antes do tempo'], capa: ['Capa escondida', 'Reconheça com poucas peças'], puzzle: ['Quebra-cabeça', 'Monte a capa peça por peça'], maiormenor: ['Maior ou menor', 'Compare notas e anos'],
 adivinhe: ['Adivinhe o anime', 'Seis palpites, uma carta virada'], quiz: ['Quiz de sinopses', 'De quem é esta história?'], duelo: ['Duelo de animes', 'Quem vence fica na arena'], torneio: ['Torneio de favoritos', 'Oito entram, um sai campeão'], gacha: ['Pacote do dia', 'Rasgue e veja a carta'], tier: ['Tier list', 'Monte seu ranking'] };
export const COR: Record<Modo, string> = { corrida: '#b66bff', ninja: '#ff5f6d', memoria: '#4fa8ff', capa: '#35c9a5', puzzle: '#ffb547', maiormenor: '#ff7eae', adivinhe: '#8a7bff', quiz: '#e0a458', duelo: '#ff7a4d', torneio: '#ffd15c', gacha: '#c07bff', tier: '#5fd08a' };
export const abrirJogo = (m: Modo, navegar: Navegar) => m === 'tier' ? navegar('tier', { id: 'nova' }) : navegar('jogos', { modo: m });
/** Uma cena viva para cada jogo, feita com as capas do próprio acervo. */
export function Cena({ modo, capas }: { modo: Modo; capas: Titulo[] }): ReactNode {
 const c = (i: number) => capas[i % capas.length], img = (i: number) => c(i) ? <Capa t={c(i)}/> : null, lista = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i));
 switch (modo) {
  case 'corrida': return <><img className="vt-fundo" src="/festas/praia.svg" alt=""/><i className="vt-gato"/>{lista(4, i => <img key={i} className="vt-peixe" src="/jogos/peixe.svg" alt="" style={estilo({ '--i': i })}/>)}<img className="vt-caixa" src="/jogos/caixa.svg" alt=""/></>;
  case 'ninja': return <>{['melancia', 'daruma', 'onigiri'].map((n, i) => <span className="vt-item" key={n} style={estilo({ '--i': i })}><img src={`/jogos/${n}.svg`} alt=""/><img src={`/jogos/${n}.svg`} alt=""/></span>)}<i className="vt-corte"/></>;
  case 'memoria': return <>{lista(6, i => <span className="vt-vira" key={i} style={estilo({ '--i': i })}><i/>{img(i % 3)}</span>)}</>;
  case 'capa': return <span className="vt-oculta">{img(3)}{lista(20, i => <i key={i} style={estilo({ '--i': (i * 7) % 20 })}/>)}</span>;
  case 'puzzle': return <span className="vt-puzzle">{lista(9, i => <i key={i} style={{ ...estilo({ '--i': i, '--dx': [0, 1, -1, 1, 0, 0, -1, 0, 0][i], '--dy': [1, 0, 0, 0, -1, 1, 0, 0, -1][i] }), backgroundImage: c(4) ? `url("${c(4).poster}")` : undefined, backgroundPosition: `${i % 3 * 50}% ${Math.floor(i / 3) * 50}%` }}/>)}</span>;
  case 'maiormenor': return <>{lista(2, i => <span className="vt-barra" key={i} style={estilo({ '--i': i })}>{img(5 + i)}<b>{c(5 + i)?.nota.toFixed(1)}</b></span>)}</>;
  case 'adivinhe': return <><span className="vt-misterio"><img src="/marca/emblema-192.webp" alt=""/><b>?</b></span>{lista(6, i => <i className="vt-selo" key={i} style={estilo({ '--i': i })}/>)}</>;
  case 'quiz': return <><span className="vt-papiro">{lista(4, i => <i key={i} style={estilo({ '--i': i })}/>)}</span>{lista(3, i => <span className="vt-op" key={i} style={estilo({ '--i': i })}>{img(7 + i)}</span>)}</>;
  case 'duelo': return <><span className="vt-luta" data-l="a">{img(10)}</span><span className="vt-luta" data-l="b">{img(11)}</span><i className="vt-raio"/></>;
  case 'torneio': return <>{lista(4, i => <span className="vt-quartas" key={i} style={estilo({ '--i': i })}>{img(12 + i)}</span>)}<span className="vt-final"><Crown size={26} fill="currentColor"/>{img(12)}</span></>;
  case 'gacha': return <>{lista(3, i => <span className="vt-carta" key={i} style={estilo({ '--i': i })}>{img(16 + i)}</span>)}<span className="vt-envelope"><img src="/marca/emblema-192.webp" alt=""/></span></>;
  default: return <>{['S', 'A', 'B'].map((f, i) => <span className="vt-faixa" key={f} style={estilo({ '--i': i })}><b>{f}</b>{lista(3 - i, k => <span key={k} style={estilo({ '--k': k })}>{img(19 + i * 3 + k)}</span>)}</span>)}</>;
 }
}
export function Vitrine({ catalogo, navegar, modos = MODOS, compacta }: { catalogo: Titulo[]; navegar: Navegar; modos?: readonly Modo[]; compacta?: boolean }) {
 const capas = comCapa(catalogo.slice(0, 60));
 return <div className="jg-vitrine" data-compacta={compacta}>{modos.map((m, i) => <button type="button" key={m} className="vt" data-modo={m} data-grande={!compacta && i < 2} style={estilo({ '--c': COR[m], '--n': i })} onClick={() => abrirJogo(m, navegar)}><span className="vt-cena" aria-hidden="true"><Cena modo={m} capas={capas}/></span><span className="vt-texto"><strong>{NOMES[m][0]}</strong><small>{NOMES[m][1]}</small></span></button>)}</div>;
}
