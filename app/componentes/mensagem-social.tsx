'use client';
import { useState, type ReactNode } from 'react';
import { Eye } from 'lucide-react';
import { REACOES_MENSAGEM, type ReacaoMensagem } from '@/lib/comunidade';
import { exigirConta, avisarPortal, mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import './mensagem-social.css';

type Lugar = 'chat' | 'clube' | 'episodio' | 'privada';
const VAZIO: ReacaoMensagem[] = [];
/** Muda na hora e volta atrás se o servidor recusar. O que chega depois do servidor sempre vale mais. */
export function useReacoes(lugar: Lugar, id: string, doServidor: ReacaoMensagem[] = VAZIO) {
 const [local, setLocal] = useState<{ base: ReacaoMensagem[]; valor: ReacaoMensagem[] } | null>(null), reacoes = local?.base === doServidor ? local.valor : doServidor;
 async function reagir(tipo: string) {
  if (!exigirConta()) return;
  const antiga = reacoes.find(r => r.minha)?.tipo, novo = antiga === tipo ? null : tipo;
  const valor = reacoes.map(r => r.tipo === antiga ? { ...r, total: r.total - 1, minha: 0 } : r).filter(r => r.total > 0 || r.tipo === novo).map(r => r.tipo === novo ? { ...r, total: r.total + 1, minha: 1 } : r);
  if (novo && !valor.some(r => r.tipo === novo)) valor.push({ tipo: novo, total: 1, minha: 1 });
  setLocal({ base: doServidor, valor });
  try { await requisicaoSocial(null, { acao: 'mensagem-reagir', lugar, id, tipo: novo }); } catch (e) { setLocal(null); avisarPortal(mensagemErro(e)); }
 }
 return { reacoes, reagir };
}
type Uso = ReturnType<typeof useReacoes>;
export const Reagidas = ({ reacoes, reagir }: Uso) => !reacoes.length ? null : <span className="reagidas">{reacoes.map(r => { const d = REACOES_MENSAGEM.find(x => x.id === r.tipo); return d && <button type="button" key={r.tipo} aria-pressed={!!r.minha} aria-label={`${d.nome}: ${r.total}`} title={d.nome} onClick={() => void reagir(r.tipo)}><i aria-hidden="true">{d.sinal}</i>{r.total}</button>; })}</span>;
export const EscolherReacao = ({ reacoes, reagir, aoEscolher }: Uso & { aoEscolher?: () => void }) => <span className="reagir" role="group" aria-label="Reagir">{REACOES_MENSAGEM.map(r => <button type="button" key={r.id} aria-label={r.nome} title={r.nome} aria-pressed={reacoes.some(x => x.tipo === r.id && x.minha)} onClick={() => { void reagir(r.id); aoEscolher?.(); }}>{r.sinal}</button>)}</span>;
/** Fica coberto até a pessoa tocar. */
export function Veu({ ativo, children }: { ativo?: boolean; children: ReactNode }) {
 const [visto, setVisto] = useState(false);
 return !ativo || visto ? <>{children}</> : <button type="button" className="veu-spoiler" onClick={() => setVisto(true)}><Eye size={15}/>Mostrar spoiler</button>;
}
