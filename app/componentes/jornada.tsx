'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { CalendarCheck, HelpCircle, MessageCircle, PenLine, Target, Trophy, Tv, X, Snowflake } from 'lucide-react';
import { XP_EPISODIO, XP_SEQUENCIA, type Jornada as Dados } from '@/lib/jornada';
import { requisicaoSocial } from '@/lib/social-cliente';
import { Gema } from './gema';
import './jornada.css';

const EVENTO = 'yokira:sequencia';
const FORMAS = [[Tv, 'Ver um episódio até o fim', `+${XP_EPISODIO}`], [CalendarCheck, 'Voltar todo dia', `+${XP_SEQUENCIA[0]} a ${XP_SEQUENCIA[6]}`], [Target, 'Cumprir uma missão', '+20'], [Snowflake, 'Etapa da temporada', '+40'], [Trophy, 'Acertar o bolão', '+40 a 100'], [PenLine, 'Abrir um tópico', '+10'], [MessageCircle, 'Responder alguém', '+2']] as const;
const hoje = () => new Date(Date.now() - 108e5).toISOString().slice(0, 10);

/** Chama da sequência: cresce de cor conforme os dias. */
function Fogo({ dias, tamanho = 54 }: { dias: number; tamanho?: number }) {
 return <svg className="jornada-fogo" data-forca={dias >= 30 ? 3 : dias >= 7 ? 2 : dias ? 1 : 0} width={tamanho} height={tamanho} viewBox="0 0 64 64" aria-hidden="true">
  <path className="fogo-fora" d="M33 4c3 10-7 14-12 23-6 10-5 19 0 26 3 4 7 6 12 6 11 0 19-8 19-19 0-7-3-12-7-17 0 5-2 8-5 9 2-11-1-21-7-28Z"/>
  <path className="fogo-meio" d="M34 20c1 8-6 11-9 18-3 8 0 18 9 19 8 0 13-6 12-14 0-4-2-7-4-10-1 4-3 6-5 6 1-7 0-14-3-19Z"/>
  <path className="fogo-dentro" d="M34 37c0 5-5 7-5 12 0 4 2 7 5 7 4 0 6-3 6-7 0-5-4-7-6-12Z"/></svg>;
}
/** Pega o prêmio do dia sozinho, uma vez por dia em cada aparelho; o servidor garante que só paga uma vez. */
export function SequenciaDiaria({ usuarioId, recarregar }: { usuarioId: string; recarregar: () => void | Promise<void> }) {
 const [ganho, setGanho] = useState<{ dias: number; xp: number } | null>(null), atualizar = useRef(recarregar);
 useEffect(() => { atualizar.current = recarregar; }, [recarregar]);
 useEffect(() => {
  const chave = 'yokira-dia', valor = `${usuarioId}:${hoje()}`;
  try { if (localStorage.getItem(chave) === valor) return; } catch { return; }
  // Espera a página assentar: nada disso disputa com o que a pessoa veio ver.
  const t = setTimeout(() => void requisicaoSocial<{ dias: number; xp: number }>(null, { acao: 'jornada-dia' }).then(r => {
   try { localStorage.setItem(chave, valor); } catch { /* Sem armazenamento, o servidor ainda evita repetir. */ }
   if (r.xp) { setGanho(r); window.dispatchEvent(new Event(EVENTO)); void atualizar.current(); }
  }).catch(() => { /* Tenta de novo na próxima visita. */ }), 3500);
  return () => clearTimeout(t);
 }, [usuarioId]);
 useEffect(() => { if (!ganho) return; const t = setTimeout(() => setGanho(null), 6500); return () => clearTimeout(t); }, [ganho]);
 if (!ganho) return null;
 return createPortal(<div className="sequencia-aviso" role="status"><Fogo dias={ganho.dias} tamanho={62}/><span><strong>{ganho.dias} {ganho.dias === 1 ? 'dia' : 'dias seguidos'}</strong><Trilha dias={ganho.dias} feito/></span><b>+{ganho.xp} XP</b><button type="button" aria-label="Fechar" onClick={() => setGanho(null)}><X size={16}/></button></div>, document.body);
}
const CORTES = ['gota', 'marquise', 'princesa', 'trilhante', 'esmeralda', 'gota', 'estrela'] as const;
function Trilha({ dias, feito }: { dias: number; feito: boolean }) {
 const cheios = feito ? (dias - 1) % 7 + 1 : dias % 7;
 return <span className="jornada-trilha" aria-hidden="true">{XP_SEQUENCIA.map((x, i) => <i key={i} data-feito={i < cheios} data-hoje={feito && i === cheios - 1} title={`+${x} XP`} style={{ '--i': i } as CSSProperties}><Gema corte={CORTES[i]} cor={i < cheios ? i === 6 ? '#ffd479' : '#ff9a4d' : '#4a5168'} tamanho={i === 6 ? 22 : 16}/></i>)}</span>;
}
/** Faixa do próprio perfil: sequência, quanto falta para subir e o atalho das missões. */
export default function Jornada({ xp, navegar }: { xp: number; navegar: (pagina: string, params?: Record<string, string>) => void }) {
 const [d, setD] = useState<Dados | null>(null), ajuda = useRef<HTMLDialogElement>(null), nivel = Math.floor(xp / 100) + 1, dentro = xp % 100;
 useEffect(() => { let vivo = true; const ler = () => void requisicaoSocial<Dados>({ acao: 'jornada' }).then(r => { if (vivo) setD(r); }).catch(() => { /* A barra de XP continua útil sem a sequência. */ }); ler(); addEventListener(EVENTO, ler); return () => { vivo = false; removeEventListener(EVENTO, ler); }; }, []);
 return <section className="jornada" aria-label="Sua jornada">
  <div className="jornada-dias"><Fogo dias={d?.dias || 0}/><span><strong>{d ? d.dias : '–'} <small>{d?.dias === 1 ? 'dia seguido' : 'dias seguidos'}</small></strong><Trilha dias={d?.dias || 0} feito={!!d?.hoje}/></span></div>
  <div className="jornada-xp"><span><strong>Faltam {100 - dentro} XP</strong><small>para o nível {nivel + 1}</small><button type="button" aria-label="Como ganhar XP" title="Como ganhar XP" onClick={() => ajuda.current?.showModal()}><HelpCircle size={18}/></button></span>
   <span className="jornada-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={dentro} aria-label={`XP do nível ${nivel}`}><i style={{ '--p': dentro / 100 } as CSSProperties}/></span></div>
  <button type="button" className="jornada-missoes" data-pronta={!!d?.missoes} onClick={() => navegar('descobrir', { aba: 'missoes' })}><Target size={20} aria-hidden="true"/><span>Missões</span>{!!d?.missoes && <b aria-label={`${d.missoes} ${d.missoes === 1 ? 'prêmio' : 'prêmios'} para pegar`}>{d.missoes}</b>}</button>
  <dialog ref={ajuda} className="jornada-ajuda" aria-labelledby="jornada-ajuda-titulo" onClick={e => { if (e.target === e.currentTarget) ajuda.current?.close(); }}><div><header><h2 id="jornada-ajuda-titulo">Como ganhar XP</h2><button type="button" aria-label="Fechar" onClick={() => ajuda.current?.close()}><X size={19}/></button></header>
   <ul>{FORMAS.map(([Icone, nome, valor]) => <li key={nome}><Icone size={19} aria-hidden="true"/><span>{nome}</span><b>{valor}</b></li>)}</ul></div></dialog>
 </section>;
}
