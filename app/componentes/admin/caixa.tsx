'use client';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { BellRing, Check, ChevronLeft, ChevronRight, Hourglass, Pencil, Wallet } from 'lucide-react';
import { haQuanto } from '@/lib/comunidade';
import { mensagemErro } from '@/lib/favoritos';
import { NOMES_PLANO, type Plano } from '@/lib/planos';
import { reaisDe } from '@/lib/reais';
import { requisicaoSocial } from '@/lib/social-cliente';
import type { PropsAdmin } from './tipos';
import './painel-equipe.css';

type Dados = {
 mes: string; esperando: { id: string; usuarioId: string; nome: string; plano: Plano; estado: string; criadoEm: number; codigo: string }[]; vencendo: { usuarioId: string; nome: string; plano: Plano; ate: number; lembrado: number }[];
 livro: { id: string; usuarioId: string; nome: string; plano: Plano; dias: number | null; valor: number | null; estado: string; em: number; quem: string | null }[]; meses: { mes: string; total: number; quantos: number }[];
};
/** "14,90" vira 1490; vazio vira nulo; o que não é valor, NaN. */
export const lerReais = (t: string) => { const l = t.replace(/[R$\s.]/g, '').replace(',', '.'); return !l ? null : /^\d+(\.\d{1,2})?$/.test(l) ? Math.round(Number(l) * 100) : NaN; };
const nomeMes = (m: string) => { const [a, x] = m.split('-').map(Number); return new Date(a, x - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); };
const somarMes = (m: string, n: number) => { const [a, x] = m.split('-').map(Number), d = new Date(Date.UTC(a, x - 1 + n, 1)); return d.toISOString().slice(0, 7); };
export default function Caixa({ abrir, notificar }: Pick<PropsAdmin, 'abrir' | 'notificar'>) {
 const [d, setD] = useState<Dados | null>(null), [mes, setMes] = useState(''), [erro, setErro] = useState(''), [agora] = useState(() => Date.now()), [editando, setEditando] = useState(''), [valor, setValor] = useState('');
 const carregar = useCallback((s?: AbortSignal) => requisicaoSocial<Dados>({ acao: 'caixa', mes }, undefined, s).then(r => { setD(r); setErro(''); }).catch(e => { if (!s?.aborted) setErro(mensagemErro(e)); }), [mes]);
 useEffect(() => { const c = new AbortController(); void carregar(c.signal); return () => c.abort(); }, [carregar]);
 async function agir(dados: Record<string, unknown>, feito: string) { try { await requisicaoSocial(null, dados); notificar(feito); setEditando(''); await carregar(); } catch (e) { notificar(mensagemErro(e)); } }
 if (!d) return erro ? <p className="eq-vazio" role="alert">{erro} <button type="button" className="button button-subtle" onClick={() => void carregar()}>Tentar de novo</button></p> : <div aria-busy="true">{Array.from({ length: 4 }, (_, i) => <i key={i} className="eq-fantasma"/>)}</div>;
 const total = d.livro.reduce((n, l) => n + (l.estado === 'ativado' ? l.valor || 0 : 0), 0), pagos = d.livro.filter(l => l.estado === 'ativado').length, teto = Math.max(1, ...d.meses.map(m => m.total)), ultimo = new Date(agora - 10_800_000).toISOString().slice(0, 7);
 return <section className="eq eq-caixa" aria-label="Caixa">
  <div className="eq-duas">
   <section className="geral-bloco"><h2><Hourglass size={17} aria-hidden="true"/>Esperando conferir{!!d.esperando.length && <em>{d.esperando.length}</em>}</h2>
    {d.esperando.length ? <ul className="eq-gente">{d.esperando.map((p, i) => <li key={p.id} style={{ '--i': i } as CSSProperties}><div><b>{p.nome}</b><small>{NOMES_PLANO[p.plano]} · {haQuanto(p.criadoEm)}{p.estado === 'conferindo' && ' · em conferência'}</small></div><code title="Código que aparece no Pix">{p.codigo}</code><button type="button" className="button button-primary" onClick={() => abrir('usuarios', p.usuarioId)}>Conferir</button></li>)}</ul> : <p className="eq-nada">Ninguém na fila.</p>}</section>
   <section className="geral-bloco"><h2><BellRing size={17} aria-hidden="true"/>Vencem em 10 dias{!!d.vencendo.length && <em>{d.vencendo.length}</em>}</h2>
    {d.vencendo.length ? <ul className="eq-gente">{d.vencendo.map((p, i) => <li key={p.usuarioId} style={{ '--i': i } as CSSProperties}><div><b>{p.nome}</b><small>{NOMES_PLANO[p.plano]} · {(n => n <= 0 ? 'termina hoje' : n === 1 ? 'falta 1 dia' : `faltam ${n} dias`)(Math.floor((p.ate - agora) / 86_400_000))}</small></div>
     <button type="button" className="button button-subtle" onClick={() => abrir('usuarios', p.usuarioId)}>Ver</button><button type="button" className="button button-primary" disabled={!!p.lembrado} onClick={() => void agir({ acao: 'plano-lembrar', usuarioId: p.usuarioId }, 'Lembrete enviado!')}>{p.lembrado ? <><Check size={15}/>Lembrado</> : 'Lembrar'}</button></li>)}</ul> : <p className="eq-nada">Nenhum por enquanto.</p>}</section>
  </div>
  <section className="geral-bloco"><header className="eq-mes"><button type="button" aria-label="Mês anterior" onClick={() => setMes(somarMes(d.mes, -1))}><ChevronLeft size={19}/></button><h2>{nomeMes(d.mes)}</h2><button type="button" aria-label="Próximo mês" disabled={d.mes >= ultimo} onClick={() => setMes(somarMes(d.mes, 1))}><ChevronRight size={19}/></button>
    <p><Wallet size={20} aria-hidden="true"/><strong key={d.mes + total}>{reaisDe(total)}</strong><small>{pagos} {pagos === 1 ? 'pagamento' : 'pagamentos'}</small></p></header>
   {d.meses.length > 1 && <ol className="eq-meses" aria-label="Últimos meses">{[...d.meses].reverse().map((m, i) => <li key={m.mes}><button type="button" aria-current={m.mes === d.mes || undefined} title={`${nomeMes(m.mes)}: ${reaisDe(m.total)}`} style={{ '--h': m.total / teto, '--i': i } as CSSProperties} onClick={() => setMes(m.mes)}><i/><small>{m.mes.slice(5)}</small></button></li>)}</ol>}
   {d.livro.length ? <ul className="eq-livro">{d.livro.map(l => <li key={l.id} data-estado={l.estado}><time>{new Date(l.em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</time><div><button type="button" className="eq-nome" onClick={() => abrir('usuarios', l.usuarioId)}>{l.nome}</button><small>{l.estado === 'recusado' ? 'Pagamento não encontrado' : `${NOMES_PLANO[l.plano]} · ${l.dias ? `${l.dias} dias` : 'sem prazo'}`}{l.quem && ` · conferido por ${l.quem}`}</small></div>
     {l.estado === 'ativado' && (editando === l.id ? <form onSubmit={e => { e.preventDefault(); const v = lerReais(valor); if (Number.isNaN(v)) notificar('Valor inválido. Use, por exemplo, 14,90.'); else void agir({ acao: 'caixa-valor', id: l.id, valor: v }, 'Valor salvo!'); }}><input autoFocus inputMode="decimal" aria-label="Valor em reais" value={valor} onChange={e => setValor(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setEditando(''); }}/><button className="button button-primary">Salvar</button></form>
      : <button type="button" className="eq-valor" data-vazio={l.valor === null} onClick={() => { setEditando(l.id); setValor(l.valor === null ? '' : (l.valor / 100).toFixed(2).replace('.', ',')); }}>{l.valor === null ? 'Pôr valor' : reaisDe(l.valor)}<Pencil size={13} aria-label="Corrigir"/></button>)}</li>)}</ul> : <p className="eq-nada">Nenhum pagamento neste mês.</p>}</section>
 </section>;
}
