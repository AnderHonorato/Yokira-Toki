'use client';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { BellRing, CalendarClock, CalendarPlus, ListChecks } from 'lucide-react';
import { exibicoes, partesDaContagem, proximaExibicao, type Exibicao } from '@/lib/agenda';
import { useHorarios } from '@/lib/horarios-cliente';
import { montarIcs } from '@/lib/calendario-ics';
import { AnimesSugeridos } from './sugestoes';
import type { Titulo } from './catalogo';
import './agenda-semana.css';
import { local } from '@/lib/local';
import { pedirAvisos, usePermissoes } from '@/lib/permissoes-aparelho';

type Navegar = (p: string, v?: Record<string, string>) => void;
const DIA = 86_400_000;
const hora = (ms: number) => new Date(ms).toLocaleTimeString(local(), { hour: '2-digit', minute: '2-digit' });
/** Meia-noite no aparelho; somar dias pelo calendário evita erro em troca de horário de verão. */
const inicioDoDia = (ms: number, mais = 0) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + mais).getTime(); };

/** Relógio regressivo. Ao zerar, avisa uma vez para a tela procurar o episódio seguinte. */
export function Contagem({ ate, aoZerar, curta = false }: { ate: number; aoZerar?: () => void; curta?: boolean }) {
 const [agora, setAgora] = useState(() => Date.now()), falta = ate - agora, zerou = falta <= 0;
 useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(t); }, []);
 useEffect(() => { if (zerou) aoZerar?.(); }, [zerou, aoZerar]);
 const p = partesDaContagem(falta), partes = ([['d', p.dias, 'dias'], ['h', p.horas, 'horas'], ['m', p.minutos, 'min'], ['s', p.segundos, 'seg']] as const).filter(x => x[0] !== 'd' || p.dias > 0);
 if (zerou) return <span className="contagem-ja"><BellRing size={15} aria-hidden="true"/>Saiu agora</span>;
 const fala = `Faltam ${p.dias ? `${p.dias} dias, ` : ''}${p.horas} horas e ${p.minutos} minutos`;
 return <span className="contagem" data-curta={curta || undefined} role="timer" aria-live="off" aria-label={fala}>{partes.map(([id, n, nome]) => <span key={id} aria-hidden="true"><b key={n}>{String(n).padStart(2, '0')}</b><small>{curta ? id : nome}</small></span>)}</span>;
}
/** Faixa da página do anime. Sem horário cadastrado, não ocupa espaço. */
export function ProximoEpisodio({ tituloId }: { tituloId: string }) {
 const { horarios } = useHorarios(), [agora, setAgora] = useState(() => Date.now()), proximo = horarios && proximaExibicao(horarios, tituloId, agora), avisos = usePermissoes()?.avisos;
 const [virar] = useState(() => () => { setTimeout(() => setAgora(Date.now()), 60_000); });
 if (!proximo) return null;
 return <section className="proximo-ep" aria-label="Próximo episódio"><CalendarClock size={26} aria-hidden="true"/><div><strong>Episódio {proximo.episodio}</strong><small>{new Date(proximo.quando).toLocaleDateString(local(), { weekday: 'long', day: 'numeric', month: 'short' })}, {hora(proximo.quando)}</small></div><Contagem ate={proximo.quando} aoZerar={virar}/>{avisos === 'pedir' && <button type="button" className="button proximo-avisar" onClick={() => void pedirAvisos()}><BellRing size={17}/>Avisar no aparelho</button>}</section>;
}
/** Sete dias a partir de hoje, no horário do aparelho. */
export default function AgendaSemana({ catalogo, lista, navegar }: { catalogo: Titulo[]; lista: string[]; navegar: Navegar }) {
 const { horarios: todos, erro, tentar } = useHorarios(), [soMinha, setSoMinha] = useState(false), horarios = useMemo(() => todos && soMinha ? todos.filter(h => lista.includes(h.tituloId)) : todos, [todos, soMinha, lista]), [agora, setAgora] = useState(() => Date.now()), hoje = inicioDoDia(agora), [escolhido, setEscolhido] = useState<number | null>(null);
 useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 30_000); return () => clearInterval(t); }, []);
 const dias = useMemo(() => {
  const titulos = new Map(catalogo.map(t => [t.id, t])), todas = horarios ? exibicoes(horarios, hoje, inicioDoDia(hoje, 7)) : [];
  return Array.from({ length: 7 }, (_, i) => { const de = inicioDoDia(hoje, i), ate = inicioDoDia(hoje, i + 1); return { de, itens: todas.filter(x => x.quando >= de && x.quando < ate).flatMap(x => { const t = titulos.get(x.tituloId); return t ? [{ ...x, t }] : []; }) as (Exibicao & { t: Titulo })[] }; });
 }, [catalogo, horarios, hoje]);
 if (erro) return <div className="agenda-vazia" role="alert"><p>A agenda não carregou.</p><button type="button" className="button button-subtle" onClick={tentar}>Tentar de novo</button></div>;
 if (!horarios) return <div className="agenda-dias" aria-busy="true" aria-label="Carregando agenda">{dias.map(d => <i key={d.de} className="agenda-espera"/>)}</div>;
 const total = dias.reduce((n, d) => n + d.itens.length, 0);
 const minhas = !!todos?.some(h => lista.includes(h.tituloId));
 /** Quatro semanas em um arquivo, que o aparelho abre no calendário. */
 const guardar = () => {
  const itens = exibicoes(horarios!, agora, agora + 28 * DIA).flatMap(x => { const t = catalogo.find(c => c.id === x.tituloId); return t ? [{ ...x, nome: t.nome, minutos: Number(t.duracao) || 24, link: `${location.origin}/anime/${encodeURIComponent(t.slug)}` }] : []; });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([montarIcs(itens, Date.now())], { type: 'text/calendar;charset=utf-8' })); a.download = 'yokira-agenda.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
 };
 const acoes = (minhas || total > 0) && <div className="agenda-acoes">{minhas && <button type="button" className="button button-subtle" aria-pressed={soMinha} onClick={() => { setSoMinha(!soMinha); setEscolhido(null); }}><ListChecks size={17}/>Só da minha lista</button>}{total > 0 && <button type="button" className="button button-subtle" onClick={guardar}><CalendarPlus size={17}/>Pôr no calendário</button>}</div>;
 if (!total) return <>{acoes}<div className="agenda-vazia"><CalendarClock size={30} aria-hidden="true"/><p>{soMinha ? 'Nada da sua lista nesta semana.' : 'Nenhum episódio marcado para esta semana.'}</p></div><AnimesSugeridos titulo="Para ver enquanto isso" navegar={navegar} itens={[...catalogo].sort((a, b) => Number(b.status === 'Em exibição') - Number(a.status === 'Em exibição') || b.nota - a.nota)}/></>;
 const primeiro = dias.findIndex(d => d.itens.length), aba = escolhido ?? primeiro, dia = dias[aba], proxima = dias.flatMap(d => d.itens).find(x => x.quando > agora);
 return <section className="agenda-semana" aria-label="Agenda da semana">{acoes}
  <div className="agenda-dias" role="group" aria-label="Dia">{dias.map((d, i) => { const data = new Date(d.de); return <button type="button" key={d.de} aria-pressed={i === aba} data-vazio={!d.itens.length} style={{ '--i': i } as CSSProperties} onClick={() => setEscolhido(i)}><small>{i === 0 ? 'Hoje' : data.toLocaleDateString(local(), { weekday: 'short' }).replace('.', '')}</small><b>{data.getDate()}</b><span aria-label={`${d.itens.length} episódios`}>{d.itens.slice(0, 4).map(x => <i key={x.tituloId + x.episodio}/>)}</span></button>; })}</div>
  {dia.itens.length ? <ol className="agenda-lista" key={aba}>{dia.itens.map((x, i) => { const perto = x === proxima && x.quando - agora < 2 * DIA; return <li key={x.tituloId + x.episodio} data-perto={perto} style={{ '--i': i } as CSSProperties}><time dateTime={new Date(x.quando).toISOString()}>{hora(x.quando)}</time><button type="button" onClick={() => navegar('titulo', { id: x.t.id })}><img src={x.t.poster} alt="" loading="lazy" width="58" height="82"/><span><strong>{x.t.nome}</strong><small>Episódio {x.episodio}{lista.includes(x.t.id) && <em>Na sua lista</em>}</small></span>{perto ? <Contagem ate={x.quando} curta/> : x.quando <= agora ? <span className="contagem-ja">Já saiu</span> : null}</button></li>; })}</ol>
   : <p className="agenda-vazia" key={aba}>Nada neste dia.</p>}</section>;
}
