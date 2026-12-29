'use client';
import { useEffect, useState } from 'react';
import { mensagemErro } from '@/lib/favoritos';
import { haQuanto } from '@/lib/comunidade';
import { PROBLEMAS_VIDEO } from '@/lib/problemas-video';
import { requisicaoSocial } from '@/lib/social-cliente';

type Problema = { episodioId: string; tituloId: string; anime: string; numero: number; episodio: string; total: number; tipos: string[]; servidores: number[]; ultimo: number };
/** Só aparece quando alguém avisou. */
export default function VideosProblema({ notificar, navegar }: { notificar: (m: string) => void; navegar: (p: string, v?: Record<string, string>) => void }) {
 const [itens, setItens] = useState<Problema[]>([]), [versao, setVersao] = useState(0), [ocupado, setOcupado] = useState('');
 useEffect(() => { const c = new AbortController(); void requisicaoSocial<{ problemas: Problema[] }>({ acao: 'videos-problemas' }, undefined, c.signal).then(r => setItens(r.problemas)).catch(() => {}); return () => c.abort(); }, [versao]);
 async function resolver(id: string, consertado: boolean) { setOcupado(id); try { await requisicaoSocial(null, { acao: 'video-problema-resolver', episodioId: id, consertado }); notificar(consertado ? 'Pronto! Quem avisou já sabe.' : 'Aviso retirado.'); setVersao(v => v + 1); } catch (e) { notificar(mensagemErro(e)); } finally { setOcupado(''); } }
 if (!itens.length) return null;
 return <section className="geral-bloco videos-problema"><h2>Vídeos com problema <small>· {itens.length}</small></h2><ul>{itens.map(p => <li key={p.episodioId}><div><b>{p.anime} · ep. {p.numero}</b><small>{p.total} {p.total === 1 ? 'aviso' : 'avisos'} · {p.tipos.map(t => PROBLEMAS_VIDEO[t] || t).join(', ')} · servidor {p.servidores.join(' e ')} · {haQuanto(p.ultimo)}</small></div>
  <button type="button" className="button button-subtle" onClick={() => navegar('player', { id: p.tituloId, episodio: p.episodioId })}>Abrir</button><button type="button" className="button button-primary" disabled={!!ocupado} onClick={() => void resolver(p.episodioId, true)}>Consertado</button><button type="button" className="button button-subtle" disabled={!!ocupado} onClick={() => void resolver(p.episodioId, false)}>Ignorar</button></li>)}</ul></section>;
}
