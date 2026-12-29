'use client';
import { useEffect, useRef, useState } from 'react';
import { CalendarClock, X } from 'lucide-react';
import type { Episodio } from '../../../lib/servidor/temporadas';
import { acaoAcervo } from './itens';
import '../admin/pessoas.css';

const PASSOS = [[7, 'Toda semana'], [1, 'Todo dia'], [2, 'Dia sim, dia não'], [14, 'A cada 2 semanas'], [0, 'Tudo junto']] as const;
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
/** Marca a estreia de vários episódios em sequência, mostrando cada data antes de salvar. */
export default function Agendar({ episodios, fechar, pronto }: { episodios: Episodio[]; fechar: () => void; pronto: (n: number) => void }) {
 const janela = useRef<HTMLDialogElement>(null), [inicio, setInicio] = useState(() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(20, 0, 0, 0); return local(d); }), [passo, setPasso] = useState(7), [porVez, setPorVez] = useState(1), [erro, setErro] = useState(''), [salvando, setSalvando] = useState(false);
 useEffect(() => { const d = janela.current; if (d && !d.open) d.showModal(); }, []);
 const lista = [...episodios].sort((a, b) => a.numero - b.numero), base = new Date(inicio).getTime(), semVideo = lista.filter(e => !e.videoUrl);
 async function salvar() {
  setSalvando(true); setErro('');
  try { const r = await acaoAcervo<{ total: number }>({ acao: 'episodios-agendar', ids: lista.map(e => e.id), inicio: base, intervaloDias: passo, porVez }); pronto(r.total); }
  catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível agendar.'); setSalvando(false); }
 }
 return <dialog ref={janela} className="ps-janela vd-agendar" aria-label="Agendar episódios" onClose={fechar} onClick={e => { if (e.target === janela.current && !salvando) janela.current?.close(); }}>
  <form onSubmit={e => { e.preventDefault(); void salvar(); }}>
   <header><CalendarClock size={21} aria-hidden="true"/><h2>Agendar {lista.length} {lista.length > 1 ? 'episódios' : 'episódio'}</h2><button type="button" aria-label="Fechar" disabled={salvando} onClick={() => janela.current?.close()}><X size={19}/></button></header>
   <label>Primeira estreia<input type="datetime-local" required value={inicio} onChange={e => setInicio(e.target.value)}/></label>
   {lista.length > 1 && <><div className="ps-opcoes" role="group" aria-label="Intervalo">{PASSOS.map(([v, r]) => <button type="button" key={v} aria-pressed={passo === v} onClick={() => setPasso(v)}>{r}</button>)}</div>
    {passo > 0 && <label>Episódios por vez<input type="number" min={1} max={30} value={porVez} onChange={e => setPorVez(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}/></label>}</>}
   {Number.isFinite(base) && <ol>{lista.map((e, i) => <li key={e.id}><b>Ep. {e.numero}</b><span>{new Date(base + Math.floor(i / porVez) * passo * 86_400_000).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span></li>)}</ol>}
   {semVideo.length > 0 && <p role="alert">Sem vídeo: ep. {semVideo.map(e => e.numero).join(', ')}. Adicione antes de agendar.</p>}{erro && <p role="alert">{erro}</p>}
   <footer><button type="button" className="button button-subtle" disabled={salvando} onClick={() => janela.current?.close()}>Cancelar</button><button className="button button-primary" disabled={salvando || !Number.isFinite(base) || semVideo.length > 0}>{salvando ? 'Agendando…' : 'Agendar'}</button></footer>
  </form></dialog>;
}
