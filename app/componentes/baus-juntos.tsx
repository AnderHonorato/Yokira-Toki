'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ChevronDown, X } from 'lucide-react';
import type { Notificacao } from '@/lib/notificacoes';
import { nomesRaridades, obterConquista } from '@/lib/conquistas';
import { efeitoSom } from '@/lib/som';
import { EmblemaConquista } from './emblema-conquista';
import { EmblemaNivel, perfilNivel } from './emblema-nivel';
import PremiosBau, { premiosDe } from './premios-bau';
import './baus-juntos.css';

type Item = { id: string; nome: string; detalhe: string; cor: string; nivel: number; badgeId: string };
const nivelDe = (n: Notificacao) => Number(n.titulo.match(/\d+/)?.[0] || 1);
/** Vários prêmios guardados: um toque abre tudo e eles aparecem lado a lado. */
export default function BausJuntos({ eventos, guardar }: { eventos: Notificacao[]; guardar: () => void }) {
 const [fase, setFase] = useState<'fechado' | 'abrindo' | 'aberto'>('fechado'), [carregado, setCarregado] = useState(false), relogio = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), final = useRef<HTMLButtonElement>(null);
 const niveis = eventos.filter(e => e.tipo === 'nivel').map(nivelDe), topo = Math.max(0, ...niveis), antes = niveis.length ? Math.min(...niveis) - 1 : 0;
 const itens: Item[] = [
  ...(topo ? [{ id: 'nivel', nome: `Nível ${topo}`, detalhe: niveis.length > 1 ? `Subiu ${niveis.length} níveis` : 'Novo nível', cor: perfilNivel(topo).cor, nivel: topo, badgeId: '' }] : []),
  ...eventos.filter(e => e.tipo === 'conquista').flatMap(e => { const c = obterConquista(e.badgeId || ''); return c ? [{ id: e.id, nome: c.titulo, detalhe: nomesRaridades[c.raridade], cor: c.cor, nivel: 0, badgeId: c.badgeId, peso: c.estagio }] : []; }).sort((a, b) => b.peso - a.peso),
 ];
 const premios = [...(topo ? premiosDe({ nivel: topo, antes }) : []), ...itens.filter(i => i.badgeId).flatMap(i => premiosDe({ badgeId: i.badgeId }))];
 useEffect(() => { let vivo = true; const i = new Image(); i.src = '/emblemas/bau-abre.webp'; void i.decode().catch(() => {}).then(() => { if (vivo) setCarregado(true); }); return () => { vivo = false; clearTimeout(relogio.current); }; }, []);
 useEffect(() => { if (fase === 'aberto') { efeitoSom('premio'); final.current?.focus({ preventScroll: true }); } }, [fase]);
 function abrir() {
  if (fase !== 'fechado') return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setFase('aberto'); return; }
  setFase('abrindo'); efeitoSom('bau'); relogio.current = setTimeout(() => setFase('aberto'), 1150);
 }
 return <div className="baus" data-fase={fase} style={{ '--energia': itens[0]?.cor || '#bd8cff' } as CSSProperties}>
  <button type="button" className="cel-fechar" onClick={guardar} aria-label="Fechar e guardar tudo"><X size={20}/></button>
  {fase !== 'aberto' ? <button type="button" className="baus-bau" disabled={!carregado || fase !== 'fechado'} autoFocus onClick={abrir} aria-label={`Abrir ${itens.length} recompensas`}><i aria-hidden="true"/><b>{itens.length}</b><span>Toque no baú</span></button>
   : <div className="baus-tudo"><h2 id="notificacoes-celebracao-titulo">{itens.length} recompensas</h2>
    <ul>{itens.map((p, i) => <li key={p.id} style={{ '--c': p.cor, '--i': Math.min(i, 14) } as CSSProperties}><i aria-hidden="true"/>{p.nivel ? <EmblemaNivel nivel={p.nivel} tamanho={96} animado={false}/> : <EmblemaConquista badgeId={p.badgeId} tamanho={96} animado={false}/>}<b>{p.nome}</b><small>{p.detalhe}</small></li>)}</ul>
    {premios.length > 0 && <details><summary>Liberou {premios.length} {premios.length === 1 ? 'item' : 'itens'} para o perfil<ChevronDown size={17}/></summary><PremiosBau premios={premios}/></details>}
    <button ref={final} type="button" className="button button-primary baus-guardar" onClick={guardar}>Guardar tudo</button></div>}
  {fase !== 'aberto' && <h2 id="notificacoes-celebracao-titulo" className="sr-only">Você tem recompensas</h2>}
 </div>;
}
