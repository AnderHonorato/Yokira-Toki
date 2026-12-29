'use client';
import { useEffect, useState, type CSSProperties } from 'react';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import './painel-equipe.css';

type Dados = { vistos: { tituloId: string; anime: string; numero: number; titulo: string; total: number }[]; cadastros: { dia: string; total: number }[]; semana: number; mes: number; frequentes: number; chegaram: number; voltaram: number };
export default function Audiencia() {
 const [d, setD] = useState<Dados | null>(null), [erro, setErro] = useState('');
 useEffect(() => { const c = new AbortController(); void requisicaoSocial<Dados>({ acao: 'audiencia' }, undefined, c.signal).then(setD).catch(e => { if (!c.signal.aborted) setErro(mensagemErro(e)); }); return () => c.abort(); }, []);
 if (!d) return erro ? <p className="eq-vazio" role="alert">{erro}</p> : <div aria-busy="true">{Array.from({ length: 3 }, (_, i) => <i key={i} className="eq-fantasma"/>)}</div>;
 const teto = Math.max(1, ...d.cadastros.map(c => c.total)), volta = d.chegaram ? Math.round(d.voltaram / d.chegaram * 100) : null;
 return <section className="eq" aria-label="Audiência">
  <div className="geral-cartoes eq-quatro">{([['Ativas na semana', d.semana], ['Ativas no mês', d.mes], ['Vieram 3 dias ou mais', d.frequentes], ['Voltaram depois do 1º dia', volta === null ? 'Sem dados' : `${volta}%`]] as const).map(([n, v], i) => <div key={n} className="geral-cartao" style={{ '--i': i } as CSSProperties}><strong>{typeof v === 'number' ? v.toLocaleString('pt-BR') : v}</strong><span>{n}</span></div>)}</div>
  <div className="eq-duas"><section className="geral-bloco"><h2>Contas novas por dia</h2><ol className="geral-grafico">{d.cadastros.map((v, i) => { const [, mes, dia] = v.dia.split('-'); return <li key={v.dia} title={`${dia}/${mes}: ${v.total}`} style={{ '--i': i, '--h': v.total / teto } as CSSProperties}><b>{v.total || ''}</b><i/><small>{dia}</small></li>; })}</ol></section>
   <section className="geral-bloco"><h2>Episódios mais vistos <small>· 30 dias</small></h2>{d.vistos.length ? <ol className="geral-ranking">{d.vistos.map((v, i) => <li key={v.tituloId + v.numero + i} style={{ '--i': i, '--h': v.total / d.vistos[0].total } as CSSProperties}><span>{v.anime} · ep. {v.numero}</span><b>{v.total}</b><i/></li>)}</ol> : <p className="eq-nada">Ninguém terminou um episódio neste período.</p>}</section></div>
 </section>;
}
