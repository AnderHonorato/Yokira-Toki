'use client';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { ArrowRight, Check, Gift, Sparkles } from 'lucide-react';
import { mensagemErro } from '@/lib/favoritos';
import type { Corte } from '@/lib/lapidacao';
import { requisicaoSocial } from '@/lib/social-cliente';
import { BordaCapa } from './borda-capa';
import { Gema } from './gema';
import './desafio-temporada.css';

type Estacao = 'inverno' | 'primavera' | 'verao' | 'outono';
type Etapa = { id: string; nome: string; meta: number; pagina: string; progresso: number; resgatada: boolean };
type Painel = { nome: string; estacao: Estacao; termina: number; proxima: { nome: string; estacao: Estacao }; precisa: number; xp: number; bonus: number; completo: boolean; bordas: Estacao[]; etapas: Etapa[] };
const TEMAS: Record<Estacao, { cor: string; apoio: string; arte: string }> = {
 inverno: { cor: '#a9dcff', apoio: '#3f8fe0', arte: '05-templo-de-neve' }, primavera: { cor: '#ffb0d8', apoio: '#5fae5a', arte: '01-sakura-luar' },
 verao: { cor: '#ffd34d', apoio: '#12a5b8', arte: '03-ilhas-celestes' }, outono: { cor: '#ff9a3c', apoio: '#c02a12', arte: '04-expresso-crepusculo' },
};
const TODAS: [Estacao, string][] = [['inverno', 'Inverno'], ['primavera', 'Primavera'], ['verao', 'Verão'], ['outono', 'Outono']], CORTES: Corte[] = ['princesa', 'trilhante', 'esmeralda', 'estrela', 'brilhante', 'marquise'];
const restam = (ate: number) => { const h = Math.max(0, Math.ceil((ate - Date.now()) / 3_600_000)); return h >= 48 ? `Faltam ${Math.floor(h / 24)} dias` : `Faltam ${h} h`; };
/** Desafio da estação: quatro etapas de seis liberam a borda, que só existe nesta temporada. */
export default function DesafioTemporada({ navegar, notificar, recarregar }: { navegar: (p: string, v?: Record<string, string>) => void; notificar: (t: string) => void; recarregar: () => Promise<void> }) {
 const [p, setP] = useState<Painel | null>(null), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false), [ganhou, setGanhou] = useState('');
 const carregar = useCallback(() => requisicaoSocial<Painel>({ acao: 'desafio' }).then(d => { setP(d); setErro(''); }).catch(e => setErro(mensagemErro(e))), []);
 useEffect(() => { void carregar(); }, [carregar]);
 async function pegar(id: string) {
  setOcupado(true);
  try { const r = await requisicaoSocial<{ borda: string | null }>(null, { acao: 'desafio-resgatar', etapa: id }); setGanhou(id); notificar(r.borda ? 'Borda exclusiva liberada! Veja em Personalizar.' : 'Etapa concluída!'); await carregar(); await recarregar(); }
  catch (e) { notificar(mensagemErro(e)); } finally { setOcupado(false); }
 }
 if (!p) return erro ? <div className="empty-state" role="alert"><p>{erro}</p><button type="button" className="button button-subtle" onClick={() => void carregar()}>Tentar de novo</button></div> : <p role="status">Carregando desafio…</p>;
 const t = TEMAS[p.estacao], feitas = Math.min(p.precisa, p.etapas.filter(e => e.resgatada).length);
 return <div className="desafio" style={{ '--c': t.cor, '--c2': t.apoio } as CSSProperties}>
  <section className="desafio-topo" data-completo={p.completo}><div className="desafio-premio" aria-hidden="true"><img src={`/arte/cenarios/${t.arte}.webp`} alt=""/><BordaCapa id={p.estacao} canto={58}/></div>
   <div className="desafio-texto"><h2>{p.nome}</h2><p>{p.completo ? 'A borda é sua para sempre.' : `Complete ${p.precisa} das ${p.etapas.length} etapas e leve a borda desta estação.`}</p>
    <span className="desafio-trilha" role="img" aria-label={`${feitas} de ${p.precisa} etapas`}>{Array.from({ length: p.precisa }, (_, i) => <span key={i} data-feita={i < feitas}><Gema corte={CORTES[i]} cor={t.cor} tamanho={34}/></span>)}</span>
    {p.completo ? <button type="button" className="button button-primary" onClick={() => navegar('perfil')}><Sparkles size={17}/>Usar no perfil</button> : <small>{restam(p.termina)}</small>}</div></section>
  <ul>{p.etapas.map((e, i) => { const pronta = e.progresso >= e.meta; return <li key={e.id} data-pronta={pronta && !e.resgatada} data-feita={e.resgatada} data-ganhou={ganhou === e.id} style={{ '--i': i, '--p': e.progresso / e.meta } as CSSProperties}><Gema corte={CORTES[i]} cor={t.cor} tamanho={50}/><div><strong>{e.nome}</strong><span className="missao-barra"><i/></span><small>{e.progresso}/{e.meta} · +{p.xp} XP</small></div>
   {e.resgatada ? <span className="missao-ok"><Check size={21} aria-label="Concluída"/></span> : pronta ? <button type="button" className="button button-primary" disabled={ocupado} onClick={() => void pegar(e.id)}><Gift size={17}/>Pegar</button> : <button type="button" className="missao-ir" aria-label={`Ir para ${e.nome}`} onClick={() => navegar(e.pagina, e.id === 'missoes' ? { aba: 'missoes' } : undefined)}><ArrowRight size={19}/></button>}</li>; })}</ul>
  <section className="desafio-estacoes" aria-label="Bordas das estações">{TODAS.map(([id, nome]) => <figure key={id} data-tem={p.bordas.includes(id)}><span><img src={`/arte/cenarios/${TEMAS[id].arte}.webp`} alt="" loading="lazy"/><BordaCapa id={id} canto={30}/></span><figcaption>{nome}<small>{p.bordas.includes(id) ? 'É sua' : id === p.estacao ? 'Agora' : id === p.proxima.estacao ? 'A seguir' : ''}</small></figcaption></figure>)}</section></div>;
}
