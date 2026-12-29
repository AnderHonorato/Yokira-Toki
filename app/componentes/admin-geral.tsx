'use client';
import { useEffect, useState, type CSSProperties } from 'react';
import { Check, CircleAlert, Flag, MessageCircle, Tv, UserPlus, Users, Zap } from 'lucide-react';
import { LogoProvedor } from './conta/logo-provedor';
import { ehArea, textoErro, type Motivo } from '@/lib/erros';
import type { ProvedorId } from '@/lib/provedores';
import type { ResumoAdmin } from '@/lib/servidor/resumo-admin';

type Dados = ResumoAdmin & { preparo: { id: string; nome: string; pronto: boolean; ajuda: string }[]; origem: string; provedores: { id: string; nome: string; prefixo: string; painel: string; pronto: boolean }[]; nomes: Record<string, string>; falhas?: { codigo: string; detalhe: string; quantidade: number; ultimaEm: number }[] };

const explicar = (codigo: string) => { const [area, n] = codigo.toLowerCase().split('-0'); return ehArea(area) ? textoErro(area, Number(n) as Motivo) : codigo; };
/** Primeira tela do painel: o que mudou, o que pede atenção e o que falta para lançar. */
export default function AdminGeral({ abrir }: { abrir: (aba: string) => void }) {
 const [dados, setDados] = useState<Dados | null>(null), [erro, setErro] = useState(''), [versao, setVersao] = useState(0);
 useEffect(() => {
  const controle = new AbortController();
  void fetch('/api/yokira?acao=resumo-admin', { signal: controle.signal, cache: 'no-store' }).then(async r => {
   const d = await r.json() as Dados & { erro?: string };
   if (!r.ok) throw new Error(d.erro || 'Não foi possível carregar o resumo.');
   setDados(d); setErro('');
  }).catch(e => { if (!controle.signal.aborted) setErro(e instanceof Error ? e.message : 'Não foi possível carregar o resumo.'); });
  return () => controle.abort();
 }, [versao]);
 if (erro) return <div className="administracao-aviso" role="alert"><p>{erro}</p><button type="button" className="button button-subtle" onClick={() => setVersao(v => v + 1)}>Tentar novamente</button></div>;
 if (!dados) return <div className="geral-cartoes" aria-busy="true" aria-label="Carregando resumo">{Array.from({ length: 6 }, (_, i) => <span key={i} className="geral-cartao geral-vazio"/>)}</div>;
 const cartoes = [
  ['usuarios', 'Pessoas', dados.usuarios, Users], ['usuarios', 'Novas em 7 dias', dados.novos7, UserPlus], ['usuarios', 'Ativas hoje', dados.ativosHoje, Zap],
  ['conversas', 'Mensagens hoje', dados.mensagensHoje, MessageCircle], ['conversas', 'Salas abertas', dados.salasAbertas, Tv], ['denuncias', 'Denúncias pendentes', dados.denuncias, Flag],
 ] as const;
 const teto = Math.max(1, ...dados.visitas.map(v => v.total)), faltam = dados.preparo.filter(p => !p.pronto).length;
 return <div className="geral">
  <div className="geral-cartoes">{cartoes.map(([aba, nome, valor, Icone], i) => <button type="button" key={nome} className="geral-cartao" data-alerta={aba === 'denuncias' && valor > 0} style={{ '--i': i } as CSSProperties} onClick={() => abrir(aba)}>
   <Icone size={18} aria-hidden="true"/><strong>{valor.toLocaleString('pt-BR')}</strong><span>{nome}</span></button>)}</div>
  <div className="geral-colunas">
   <section className="geral-bloco"><h2>Pessoas ativas por dia</h2>
    <ol className="geral-grafico">{dados.visitas.map((v, i) => { const [, mes, dia] = v.dia.split('-'); return <li key={v.dia} title={`${dia}/${mes}: ${v.total}`} style={{ '--i': i, '--h': v.total / teto } as CSSProperties}><b>{v.total || ''}</b><i/><small>{dia}</small></li>; })}</ol>
   </section>
   <section className="geral-bloco"><h2>Pronto para lançar{faltam ? <small> · faltam {faltam}</small> : null}</h2>
    <ul className="geral-preparo">{dados.preparo.map(p => <li key={p.id} data-pronto={p.pronto}>{p.pronto ? <Check size={16} aria-label="Pronto"/> : <CircleAlert size={16} aria-label="Falta"/>}<span><b>{p.nome}</b>{!p.pronto && <small>{p.ajuda}</small>}</span></li>)}</ul>
   </section>
   <section className="geral-bloco"><h2>Logins sociais</h2>
    <ul className="geral-provedores">{dados.provedores.map(p => <li key={p.id}><details><summary data-pronto={p.pronto}><LogoProvedor id={p.id as ProvedorId}/><b>{p.nome}</b><span>{p.pronto ? 'Ligado' : 'Falta a chave'}</span></summary>
     <ol><li>Crie o app no <a href={p.painel} target="_blank" rel="noopener noreferrer">painel do {p.nome}</a>.</li><li>Endereço de retorno: <code>{dados.origem}/api/auth/callback/{p.id}</code></li><li>Salve na Cloudflare: <code>{p.prefixo}_CLIENT_ID</code> e <code>{p.prefixo}_CLIENT_SECRET</code></li></ol></details></li>)}</ul></section>
   {!!dados.destaques.length && <section className="geral-bloco"><h2>Mais salvos nas listas</h2>
    <ol className="geral-ranking">{dados.destaques.map((d, i) => <li key={d.tituloId} style={{ '--i': i, '--h': d.total / dados.destaques[0].total } as CSSProperties}><span>{dados.nomes[d.tituloId] || d.tituloId}</span><b>{d.total}</b><i/></li>)}</ol></section>}
   <section className="geral-bloco"><h2>Falhas no site</h2>{dados.falhas?.length ? <ul className="geral-falhas">{dados.falhas.slice(0, 8).map(f => <li key={f.codigo}><code>{f.codigo}</code><span><b>{explicar(f.codigo)}</b><small>{f.quantidade}× · {new Date(f.ultimaEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}{f.detalhe && ` · ${f.detalhe}`}</small></span></li>)}</ul> : <p>Nenhuma. Tudo em paz por aqui.</p>}</section>
  </div>
 </div>;
}
