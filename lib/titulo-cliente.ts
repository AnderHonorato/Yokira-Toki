import { useEffect, useState } from 'react';
import type { Episodio, Temporada } from './servidor/temporadas';
import type { ItemContinuar } from './servidor/continuar';
import type { NotasComunidade } from './servidor/notas-comunidade';
import { avisarPortal } from './favoritos';
import { requisicaoSocial } from './social-cliente';

export type ListaEpisodios = { temporadas: Temporada[]; episodios: Episodio[] };
export type Situacao = { itens: ItemContinuar[]; vistos: string[]; parados: Record<string, number> };
type Navegar = (p: string, v?: Record<string, string>) => void;
/** Um pedido só quando vários pedaços da tela querem a mesma coisa ao mesmo tempo. */
function dividir<T>(vale: number, pedir: (chave: string) => Promise<T>) {
 const g = new Map<string, { em: number; p: Promise<T> }>();
 return (chave: string, novo = false) => {
  let x = g.get(chave);
  if (novo || !x || Date.now() - x.em > vale) { if (g.size > 20) g.clear(); const este = x = { em: Date.now(), p: pedir(chave) }; g.set(chave, este); este.p.catch(() => { if (g.get(chave) === este) g.delete(chave); }); }
  return x.p;
 };
}
export const lerEpisodios = dividir<ListaEpisodios>(15_000, id => requisicaoSocial({ acao: 'episodios', tituloId: id }));
const lerSituacao = dividir<Situacao>(3_000, id => requisicaoSocial({ acao: 'continuar', tituloId: id }));
const lerNotas = dividir<{ notas: NotasComunidade }>(300_000, () => requisicaoSocial({ acao: 'notas' }));
export function useSituacao(logado: boolean, id: string) {
 const [s, setS] = useState<Situacao | null>(null);
 useEffect(() => { if (!logado) return; let vivo = true; lerSituacao(id).then(r => { if (vivo) setS(r); }).catch(() => {}); return () => { vivo = false; }; }, [logado, id]);
 return logado ? s : null;
}
export function useNotas() {
 const [n, setN] = useState<NotasComunidade | null>(null);
 useEffect(() => { let vivo = true; lerNotas('').then(r => { if (vivo) setN(r.notas); }).catch(() => {}); return () => { vivo = false; }; }, []);
 return n;
}
/** O primeiro episódio, na ordem das temporadas. */
export const primeiroEpisodio = ({ temporadas, episodios }: ListaEpisodios) => { const ordem = new Map(temporadas.map((t, i) => [t.id, i])); return [...episodios].sort((a, b) => (ordem.get(a.temporadaId || '') ?? -1) - (ordem.get(b.temporadaId || '') ?? -1) || a.numero - b.numero)[0]; };
/** "Assistir" de verdade: continua de onde parou ou abre o primeiro episódio. Sem vídeo, leva à ficha. */
export async function tocarTitulo(id: string, logado: boolean, navegar: Navegar) {
 try {
  const item = logado ? (await lerSituacao(id).catch(() => null))?.itens[0] : undefined, episodio = item?.episodioId || primeiroEpisodio(await lerEpisodios(id))?.id;
  if (episodio) { navegar('player', { id, episodio }); return; }
  avisarPortal('Este ainda não tem vídeo por aqui.');
 } catch { /* Sem resposta, a ficha explica melhor. */ }
 navegar('titulo', { id });
}
