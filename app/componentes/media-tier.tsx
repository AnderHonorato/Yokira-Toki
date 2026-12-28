'use client';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Users } from 'lucide-react';
import { diferencaTier, faixasDaMedia, type MediaTier } from '@/lib/eventos-comunidade';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import type { FaixaTier } from '@/lib/tier';

export type Medias = ReadonlyMap<string, number>;
type Resposta = { minimo: number; medias: MediaTier[] };
/** Uma busca serve a página toda por alguns minutos: a média muda devagar. */
let guardada: { ate: number; pedido: Promise<Resposta> } | null = null;
function buscarMedia() {
 if (!guardada || guardada.ate < Date.now()) { const pedido = requisicaoSocial<Resposta>({ acao: 'tier-media' }); guardada = { ate: Date.now() + 180_000, pedido }; pedido.catch(() => { guardada = null; }); }
 return guardada.pedido;
}
export function useMediaTier(): Medias | undefined {
 const [medias, setMedias] = useState<Medias>();
 useEffect(() => { let vivo = true; void buscarMedia().then(r => { if (vivo) setMedias(new Map(r.medias.map(m => [m.id, m.media]))); }).catch(() => { /* Sem a média, a lista aparece sem as setinhas. */ }); return () => { vivo = false; }; }, []);
 return medias;
}
export const textoDiferenca = (d: 'acima' | 'abaixo' | null) => d ? `, ${d} da média da comunidade` : '';
export const SeloDiferenca = ({ d }: { d: 'acima' | 'abaixo' }) => <span className="tier-diferenca" data-d={d} aria-hidden="true">{d === 'acima' ? <ChevronUp size={13} strokeWidth={3.2}/> : <ChevronDown size={13} strokeWidth={3.2}/>}</span>;
export function LegendaDiferenca({ faixas, medias }: { faixas: FaixaTier[]; medias?: Medias }) {
 const achadas = new Set(faixas.flatMap((f, i) => f.itens.map(id => diferencaTier(i, faixas.length, medias?.get(id)))));
 if (!achadas.has('acima') && !achadas.has('abaixo')) return null;
 return <p className="tier-legenda"><Users size={14} aria-hidden="true"/>{achadas.has('acima') && <span><SeloDiferenca d="acima"/>acima da comunidade</span>}{achadas.has('abaixo') && <span><SeloDiferenca d="abaixo"/>abaixo</span>}</p>;
}
/** Tier list da comunidade, montada com a posição média das listas públicas. */
export function TierComunidade({ children }: { children: (faixas: FaixaTier[]) => ReactNode }) {
 const [r, setR] = useState<Resposta | null>(null), [erro, setErro] = useState('');
 useEffect(() => { let vivo = true; void buscarMedia().then(x => { if (vivo) setR(x); }).catch(e => { if (vivo) setErro(mensagemErro(e)); }); return () => { vivo = false; }; }, []);
 const faixas = useMemo(() => faixasDaMedia(r?.medias || []), [r]);
 if (!r) return <p className="tier-vazio" role={erro ? 'alert' : 'status'}>{erro || 'Carregando…'}</p>;
 return r.medias.length ? children(faixas) : <p className="tier-vazio">Um anime entra aqui quando {r.minimo} pessoas o colocam em tier lists públicas.</p>;
}
