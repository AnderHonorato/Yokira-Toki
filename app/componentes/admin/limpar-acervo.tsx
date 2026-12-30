'use client';

import { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import { confirmar } from '@/lib/confirmar';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import type { PropsAdmin } from './tipos';

type Item = { id: string; nome: string; video?: boolean };
type Situacao = { visiveis: number; vazios: Item[]; guardados: Item[] };
/** Tira do site, de uma vez, tudo o que ainda não tem vídeo nem trailer. Nada é apagado. */
export default function LimparAcervo({ notificar, recarregar }: Pick<PropsAdmin, 'notificar' | 'recarregar'>) {
 const [s, setS] = useState<Situacao | null>(null), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false);
 const carregar = useCallback(() => requisicaoSocial<Situacao>({ acao: 'acervo-vazios' }).then(d => { setS(d); setErro(''); }).catch(e => setErro(mensagemErro(e))), []);
 useEffect(() => { const t = setTimeout(() => void carregar(), 0); return () => clearTimeout(t); }, [carregar]);
 async function agir(acao: string, feito: string, extra = {}) {
  setOcupado(true);
  try { const r = await requisicaoSocial<{ total: number }>(null, { acao, ...extra }); notificar(feito.replace('{n}', String(r.total))); await Promise.all([carregar(), recarregar()]); }
  catch (e) { setErro(mensagemErro(e)); } finally { setOcupado(false); }
 }
 async function limpar() {
  if (!s) return; const n = s.vazios.length, todos = n === s.visiveis;
  if (await confirmar({ titulo: `Tirar ${n} ${n === 1 ? 'anime' : 'animes'} do site?`, texto: todos ? 'Nenhum anime tem vídeo ou trailer ainda: o acervo vai ficar vazio até você publicar o primeiro. Dá para trazer tudo de volta depois.' : 'Só saem os que não têm vídeo nem trailer. Dá para trazer de volta depois.', acao: 'Limpar', perigo: true, ...(todos ? { frase: 'LIMPAR' } : {}) })) await agir('acervo-limpar', '{n} fora do site.');
 }
 if (!s && !erro) return null;
 const prontos = s?.guardados.filter(t => t.video).length || 0;
 return <section className="geral-bloco limpar-acervo"><div><h2>Animes sem vídeo nem trailer</h2><p>{erro || (s!.vazios.length ? `${s!.vazios.length} de ${s!.visiveis} no site ainda não ${s!.vazios.length === 1 ? 'tem' : 'têm'} vídeo nem trailer.` : 'Tudo o que está no site tem vídeo ou trailer.')}{!!s?.guardados.length && ` ${s.guardados.length} guardados.`}</p>
  {!!s?.vazios.length && <details><summary>Ver quais</summary><p>{s.vazios.map(t => t.nome).join(', ')}</p></details>}</div>
  <div className="limpar-acoes">{erro && <button type="button" className="button button-subtle" onClick={() => void carregar()}>Tentar de novo</button>}
   {prontos > 0 && <button type="button" className="button button-primary" disabled={ocupado} onClick={() => void agir('acervo-voltar', '{n} de volta ao site.', { apenasComVideo: true })}><RotateCcw size={16}/>Mostrar {prontos} com vídeo</button>}
   {!!s?.guardados.length && <button type="button" className="button button-subtle" disabled={ocupado} onClick={() => void agir('acervo-voltar', '{n} de volta ao site.')}><RotateCcw size={16}/>Trazer todos</button>}
   {!!s?.vazios.length && <button type="button" className="button button-primary" disabled={ocupado} onClick={() => void limpar()}><Sparkles size={16}/>Limpar vazios</button>}</div></section>;
}
