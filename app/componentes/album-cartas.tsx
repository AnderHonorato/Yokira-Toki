'use client';
import { useEffect, useState, type CSSProperties, type PointerEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { nomesRaridades, RARIDADES, type RaridadeConquista } from '@/lib/conquistas';
import { RARIDADE_CARTA, type Carta } from '@/lib/jornada';
import { requisicaoSocial } from '@/lib/social-cliente';
import type { Titulo } from './catalogo';
import { Gema } from './gema';
import './album-cartas.css';

const COR: Record<RaridadeConquista, string> = { comum: '#a9b8d4', rara: '#5cb8ff', epica: '#b57bff', lendaria: '#ffc65c', mitica: '#ff6fa8' };
const inclinar = (e: PointerEvent<HTMLElement>) => { if (e.pointerType !== 'mouse') return; const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--x', String((e.clientX - r.left) / r.width - .5)); e.currentTarget.style.setProperty('--y', String((e.clientY - r.top) / r.height - .5)); };
const soltar = (e: PointerEvent<HTMLElement>) => { e.currentTarget.style.removeProperty('--x'); e.currentTarget.style.removeProperty('--y'); };
/** Carta com moldura de metal na cor da raridade. `virando` faz a entrada do sorteio, de costas para a frente. */
export function CartaAnime({ titulo, total = 1, virando = false, abrir }: { titulo: Titulo; total?: number; virando?: boolean; abrir: () => void }) {
 const r = RARIDADE_CARTA(Number(titulo.nota) || 0) as RaridadeConquista;
 return <button type="button" className="carta" data-raridade={r} data-virando={virando} style={{ '--c': COR[r] } as CSSProperties} onPointerMove={inclinar} onPointerLeave={soltar} onClick={abrir} aria-label={`${titulo.nome}, carta ${nomesRaridades[r].toLowerCase()}${total > 1 ? `, ${total} iguais` : ''}`}>
  <span className="carta-corpo"><span className="carta-frente"><img src={titulo.poster} alt="" loading="lazy" decoding="async"/><i className="carta-brilho"/><span className="carta-nome">{titulo.nome}</span><span className="carta-gema"><Gema corte={r === 'mitica' ? 'estrela' : 'princesa'} cor={COR[r]} tamanho={24}/></span></span><span className="carta-costas" aria-hidden="true"><img src="/marca/emblema-192.webp" alt="" loading="lazy"/><Gema corte="esmeralda" cor="#b57bff" tamanho={46}/></span></span>
  {total > 1 && <b className="carta-total">×{total}</b>}
 </button>;
}
/** Álbum da descoberta diária: as tiradas primeiro, das mais raras para as comuns. */
export default function AlbumCartas({ catalogo, versao, abrir }: { catalogo: Titulo[]; versao: number; abrir: (t: Titulo) => void }) {
 const [cartas, setCartas] = useState<Carta[] | null>(null), [erro, setErro] = useState(false), [filtro, setFiltro] = useState<RaridadeConquista | 'todas'>('todas'), [todas, setTodas] = useState(false);
 useEffect(() => { let vivo = true; void requisicaoSocial<{ cartas: Carta[] }>({ acao: 'album' }).then(r => { if (vivo) { setCartas(r.cartas); setErro(false); } }).catch(() => { if (vivo) setErro(true); }); return () => { vivo = false; }; }, [versao]);
 if (!cartas) return erro ? <p className="album-vazio" role="alert">O álbum não abriu agora. Suas cartas estão guardadas.</p> : null;
 const minhas = new Map(cartas.map(c => [c.tituloId, c])), raro = (t: Titulo) => RARIDADES.indexOf(RARIDADE_CARTA(Number(t.nota) || 0) as RaridadeConquista);
 const tenho = catalogo.filter(t => minhas.has(t.id)).sort((a, b) => raro(b) - raro(a) || a.nome.localeCompare(b.nome)), faltam = catalogo.filter(t => !minhas.has(t.id)).sort((a, b) => raro(b) - raro(a) || a.nome.localeCompare(b.nome));
 const vale = (t: Titulo) => filtro === 'todas' || RARIDADES[raro(t)] === filtro, vistas = faltam.filter(vale), limite = todas ? vistas.length : Math.max(0, 12 - tenho.filter(vale).length);
 return <section className="album" aria-label="Álbum de cartas"><header><h3>Meu álbum</h3><strong>{tenho.length}/{catalogo.length}</strong><progress value={tenho.length} max={catalogo.length || 1} aria-label="Cartas diferentes"/></header>
  <div className="segmentos album-filtro" role="group" aria-label="Raridade"><button type="button" aria-pressed={filtro === 'todas'} onClick={() => setFiltro('todas')}>Todas</button>{[...RARIDADES].reverse().map(r => <button type="button" key={r} aria-pressed={filtro === r} onClick={() => setFiltro(r)}>{nomesRaridades[r]}</button>)}</div>
  <div className="album-grade">{tenho.filter(vale).map(t => <CartaAnime key={t.id} titulo={t} total={minhas.get(t.id)!.total} abrir={() => abrir(t)}/>)}{vistas.slice(0, limite).map(t => <span key={t.id} className="carta-falta" data-raridade={RARIDADES[raro(t)]} role="img" aria-label="Carta que falta" style={{ '--c': COR[RARIDADES[raro(t)]] } as CSSProperties}><Gema corte="princesa" cor={COR[RARIDADES[raro(t)]]} tamanho={26}/></span>)}</div>
  {!tenho.filter(vale).length && !vistas.length && <p className="album-vazio">Nenhuma carta dessa raridade.</p>}
  {vistas.length > limite && !todas && <button type="button" className="hall-mais" onClick={() => setTodas(true)}>Ver as {vistas.length} que faltam<ChevronDown size={16}/></button>}
 </section>;
}
