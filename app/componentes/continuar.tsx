'use client';
import { useEffect, useState, type CSSProperties } from 'react';
import { Play, X } from 'lucide-react';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import type { ItemContinuar } from '@/lib/servidor/continuar';
import { requisicaoSocial } from '@/lib/social-cliente';
import Prateleira from './prateleira';
import './continuar.css';

type Navegar = (p: string, v?: Record<string, string>) => void;
const faltam = (i: ItemContinuar) => i.novo ? 'Próximo episódio' : `Faltam ${Math.max(1, Math.round(i.segundos * (1 / Math.max(.01, i.parte) - 1) / 60))} min`;
function useContinuar(ativo: boolean, tituloId = '') {
 const [itens, setItens] = useState<ItemContinuar[]>([]);
 useEffect(() => { if (!ativo) return; const c = new AbortController(); void requisicaoSocial<{ itens: ItemContinuar[] }>({ acao: 'continuar', ...(tituloId ? { tituloId } : {}) }, undefined, c.signal).then(r => setItens(r.itens)).catch(() => {}); return () => c.abort(); }, [ativo, tituloId]);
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
/** Botão da página do anime: leva direto ao ponto certo. */
export function BotaoContinuar({ logado, tituloId, navegar }: { logado: boolean; tituloId: string; navegar: Navegar }) {
 const [[item]] = useContinuar(logado, tituloId);
 return item ? <button type="button" className="button button-primary botao-continuar" style={{ '--p': item.parte } as CSSProperties} onClick={() => navegar('player', { id: tituloId, episodio: item.episodioId })}><Play size={16} fill="currentColor"/>{item.novo ? 'Assistir' : 'Continuar'} ep. {item.numero}</button> : null;
}
