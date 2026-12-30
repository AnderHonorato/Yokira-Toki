'use client';
import { proximoEpisodio } from '@/lib/fillers';
import { usePulaFiller } from '@/lib/usar-filler';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Play, X } from 'lucide-react';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import type { ItemContinuar } from '@/lib/servidor/continuar';
import { requisicaoSocial } from '@/lib/social-cliente';
import { lerEpisodios, primeiroEpisodio, useSituacao } from '@/lib/titulo-cliente';
import Prateleira from './prateleira';
import './continuar.css';

type Navegar = (p: string, v?: Record<string, string>) => void;
const faltam = (i: ItemContinuar) => i.novo ? 'Próximo episódio' : `Faltam ${Math.max(1, Math.round(i.segundos * (1 / Math.max(.01, i.parte) - 1) / 60))} min`;
function useContinuar(ativo: boolean) {
 const [itens, setItens] = useState<ItemContinuar[]>([]);
 useEffect(() => { if (!ativo) return; const c = new AbortController(); void requisicaoSocial<{ itens: ItemContinuar[] }>({ acao: 'continuar' }, undefined, c.signal).then(r => setItens(r.itens)).catch(() => {}); return () => c.abort(); }, [ativo]);
 return [ativo ? itens : [], setItens] as const;
}
/** Fileira do início. Sem nada pela metade, não ocupa espaço. */
export default function ContinuarAssistindo({ logado, navegar }: { logado: boolean; navegar: Navegar }) {
 const [itens, setItens] = useContinuar(logado);
 if (!itens.length) return null;
 async function tirar(id: string) { const antes = itens; setItens(itens.filter(i => i.tituloId !== id)); try { await requisicaoSocial(null, { acao: 'continuar-tirar', tituloId: id }); } catch (e) { setItens(antes); avisarPortal(mensagemErro(e)); } }
 return <section className="continuar" aria-label="Continuar assistindo"><div className="section-title"><div><h2>Continuar assistindo</h2></div></div><Prateleira>{itens.map((i, n) => <div key={i.tituloId} className="continuar-item" style={{ '--i': Math.min(n, 8), '--p': i.parte } as CSSProperties}>
  <button type="button" className="continuar-abrir" aria-label={`Continuar ${i.nome}, episódio ${i.numero}`} onClick={() => navegar('player', { id: i.tituloId, episodio: i.episodioId })}><span className="continuar-arte"><img src={i.poster} alt="" loading="lazy"/><i><Play size={22} fill="currentColor"/></i>{!i.novo && <em/>}</span><b>{i.nome}</b><small>Ep. {i.numero} · {faltam(i)}</small></button>
  <button type="button" className="continuar-tirar" aria-label={`Tirar ${i.nome}`} title="Tirar da fila" onClick={() => void tirar(i.tituloId)}><X size={16}/></button></div>)}</Prateleira></section>;
}
/** Botão da página do anime: continua do ponto certo ou começa pelo primeiro episódio. Sem vídeo, não aparece. */
/** `semVideo` ocupa o lugar quando ainda não há episódio para abrir. */
export function BotaoContinuar({ logado, tituloId, navegar, semVideo = null }: { logado: boolean; tituloId: string; navegar: Navegar; semVideo?: ReactNode }) {
 const situacao = useSituacao(logado, tituloId)?.itens[0], semFiller = usePulaFiller(), [lista, setLista] = useState<Awaited<ReturnType<typeof lerEpisodios>>['episodios']>([]), [primeiro, setPrimeiro] = useState(''), [rotulo, setRotulo] = useState('Assistir'), [lido, setLido] = useState(false);
 useEffect(() => { let vivo = true; lerEpisodios(tituloId).then(d => { const e = primeiroEpisodio(d); if (vivo) { setPrimeiro(e?.id || ''); setLista(d.episodios); setRotulo(e && (e.temporadaId || d.episodios.length > 1) ? `Assistir ep. ${e.numero}` : 'Assistir'); setLido(true); } }).catch(() => { if (vivo) setLido(true); }); return () => { vivo = false; }; }, [tituloId]);
 // O próximo da fila é filler e a pessoa pula: vale o seguinte.
 const onde = lista.findIndex(e => e.id === situacao?.episodioId), pulo = semFiller && situacao?.novo && lista[onde]?.filler ? proximoEpisodio(lista, onde, true) : undefined, item = situacao && pulo ? { ...situacao, episodioId: pulo.id, numero: pulo.numero } : situacao;
 const id = item?.episodioId || primeiro;
 return id ? <button type="button" className="button button-primary botao-continuar" style={{ '--p': item?.parte || 0 } as CSSProperties} onClick={() => navegar('player', { id: tituloId, episodio: id })}><Play size={16} fill="currentColor"/>{item ? `${item.novo ? 'Assistir' : 'Continuar'} ep. ${item.numero}` : rotulo}</button> : lido ? semVideo : null;
}
