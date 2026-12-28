'use client';
import { useState, type FormEvent } from 'react';
import { CalendarClock, PenLine, Trash2 } from 'lucide-react';
import { exibicoes, SEMANA, type Horario } from '@/lib/agenda';
import { confirmar } from '@/lib/confirmar';
import { mensagemErro } from '@/lib/favoritos';
import { useHorarios } from '@/lib/horarios-cliente';
import { requisicaoSocial } from '@/lib/social-cliente';
import type { Anime } from '@/lib/catalogo';
import type { PropsAdmin } from './tipos';

/** Valor do campo de data no horário do aparelho. */
const paraCampo = (ms: number) => { const d = new Date(ms); return new Date(ms - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
const quando = (ms: number) => new Date(ms).toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
/** Dia e hora de cada anime em exibição. A semana seguinte é calculada sozinha. */
export default function Horarios({ catalogo, notificar, escolher }: PropsAdmin & { escolher: (p: { escolhidos: string[]; tocar: (id: string) => void; rotulo: string; catalogo: Anime[] }) => React.ReactNode }) {
 const { horarios, erro, tentar } = useHorarios(), [aberto, setAberto] = useState(''), [data, setData] = useState(''), [episodio, setEpisodio] = useState('1'), [ultimo, setUltimo] = useState(''), [ocupado, setOcupado] = useState(false), [abertoEm] = useState(() => Date.now());
 if (erro) return <div className="administracao-aviso" role="alert"><p>A agenda não carregou.</p><button type="button" className="button button-subtle" onClick={tentar}>Tentar de novo</button></div>;
 if (!horarios) return <p role="status" className="administracao-vazia">Carregando…</p>;
 const semanais = horarios.filter(h => h.semanal), achar = (id: string) => catalogo.find(t => t.id === id), proxima = (h: Horario) => exibicoes([h], abertoEm, abertoEm + 60 * SEMANA)[0];
 const lista = semanais.map(h => ({ h, prox: proxima(h) })).sort((a, b) => (a.prox?.quando ?? Infinity) - (b.prox?.quando ?? Infinity)), t = achar(aberto);
 function abrir(id: string) {
  const h = semanais.find(x => x.tituloId === id), p = h && proxima(h), padrao = new Date(abertoEm + 86_400_000); padrao.setMinutes(0, 0, 0);
  setAberto(id); setData(paraCampo(p?.quando ?? h?.quando ?? padrao.getTime())); setEpisodio(String(p?.episodio ?? h?.episodio ?? 1)); setUltimo(h ? String(h.ultimo ?? '') : String(achar(id)?.episodios || ''));
 }
 async function enviar(dados: Record<string, unknown>, pronto: string) { setOcupado(true); try { await requisicaoSocial(null, dados); setAberto(''); tentar(); notificar(pronto); } catch (e) { notificar(mensagemErro(e)); } finally { setOcupado(false); } }
 const salvar = (e: FormEvent) => { e.preventDefault(); const ms = new Date(data).getTime(); if (!Number.isFinite(ms)) return notificar('Confira a data.'); void enviar({ acao: 'horario-salvar', tituloId: aberto, quando: ms, episodio: Number(episodio), ultimo: ultimo ? Number(ultimo) : null }, 'Horário salvo.'); };
 return <><section className="geral-bloco"><h2>{t ? t.nome : 'Marcar horário'}</h2>{t ? <form className="ev-horario" onSubmit={salvar}><label>Próximo episódio sai em<input type="datetime-local" required value={data} onChange={e => setData(e.target.value)}/></label><label>Episódio<input type="number" inputMode="numeric" required min="1" max="100000" value={episodio} onChange={e => setEpisodio(e.target.value)}/></label><label>Último (opcional)<input type="number" inputMode="numeric" min="1" max="100000" value={ultimo} onChange={e => setUltimo(e.target.value)}/></label>
   <div className="ev-salvar"><button type="button" className="button button-subtle" disabled={ocupado} onClick={() => setAberto('')}>Cancelar</button><button className="button button-primary" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar'}</button></div></form>
   : escolher({ catalogo: catalogo.filter(x => !(x as Anime & { oculto?: boolean }).oculto && !semanais.some(h => h.tituloId === x.id)), escolhidos: [], tocar: abrir, rotulo: 'Qual anime?' })}</section>
  {lista.length > 0 && <section className="geral-bloco"><h2>Na agenda<small> · repete toda semana</small></h2><ul className="ev-pedidos">{lista.map(({ h, prox }) => { const a = achar(h.tituloId); return <li key={h.tituloId}><div className="ev-linha"><CalendarClock size={20} aria-hidden="true"/><div><strong>{a?.nome || 'Anime'}</strong><small>{prox ? `Ep. ${prox.episodio} · ${quando(prox.quando)}` : 'Temporada encerrada'}</small></div>
   <div className="ev-acoes"><button type="button" className="ev-icone" aria-label={`Editar ${a?.nome}`} title="Editar" disabled={ocupado} onClick={() => abrir(h.tituloId)}><PenLine size={18}/></button><button type="button" className="ev-icone" aria-label={`Tirar ${a?.nome} da agenda`} title="Tirar" disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: `Tirar “${a?.nome}” da agenda?`, texto: 'A contagem some da página do anime.', acao: 'Tirar', perigo: true })) await enviar({ acao: 'horario-remover', tituloId: h.tituloId }, 'Tirado da agenda.'); }}><Trash2 size={18}/></button></div></div></li>; })}</ul></section>}</>;
}
