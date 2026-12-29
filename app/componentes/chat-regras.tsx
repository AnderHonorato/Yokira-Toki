'use client';
import { Seletor } from './seletor';
import { useCallback, useEffect, useState } from 'react';
import { confirmar } from '@/lib/confirmar';
import { DURACOES_CHAT, type RegrasChat } from '@/lib/chat';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';

type Painel = { regras: RegrasChat; silenciados: { id: string; nome: string; ate: number }[] };
const LENTOS: [number, string][] = [[0, 'Desligado'], [5, '5 segundos'], [15, '15 segundos'], [30, '30 segundos'], [60, '1 minuto'], [300, '5 minutos']];
/** Moderação dentro da conversa. Moderadores cuidam de quem está em silêncio; as regras são dos administradores. */
export default function ChatRegras({ administrador, notificar, aoSair }: { administrador: boolean; notificar?: (m: string) => void; aoSair: () => void }) {
 const [painel, setPainel] = useState<Painel | null>(null), [regras, setRegras] = useState<RegrasChat | null>(null), [palavras, setPalavras] = useState(''), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false);
 const [idade, setIdade] = useState(false);
 const carregar = useCallback(() => requisicaoSocial<Painel>({ acao: 'chat-painel' }).then(p => { setPainel(p); setRegras(p.regras); setPalavras(p.regras.palavras.join(', ')); setErro(''); }).catch(e => setErro(mensagemErro(e))), []);
 useEffect(() => { void carregar(); void requisicaoSocial<{ regra: { chat: boolean } }>({ acao: 'idade' }).then(r => setIdade(r.regra.chat)).catch(() => {}); }, [carregar]);
 async function pedir(dados: Record<string, unknown>, feito: string, sair = false) {
  setOcupado(true);
  try { await requisicaoSocial(null, { acao: 'chat-comando', ...dados }); notificar?.(feito); if (sair) aoSair(); else await carregar(); }
  catch (e) { notificar?.(mensagemErro(e)); } finally { setOcupado(false); }
 }
 async function salvar() { if (!regras) return; await pedir({ comando: 'configurar', ...regras, palavras }, 'Regras do chat salvas!', true); }
 if (!regras || !painel) return <div className="chat-regras">{erro ? <p role="alert">{erro}</p> : <p role="status">Carregando…</p>}</div>;
 const mudar = (m: Partial<RegrasChat>) => setRegras(v => v && ({ ...v, ...m }));
 return <div className="chat-regras">
  {administrador && <form onSubmit={e => { e.preventDefault(); void salvar(); }}>
   <fieldset><legend>As mensagens somem depois de</legend><div className="chat-duracoes">{DURACOES_CHAT.map(d => <button type="button" key={d.horas} aria-pressed={regras.duracaoHoras === d.horas} onClick={() => mudar({ duracaoHoras: d.horas })}>{d.nome}</button>)}</div><small>Conta a partir da hora em que cada mensagem foi enviada.</small></fieldset>
   <label className="chat-chave"><input type="checkbox" role="switch" checked={!regras.fechado} onChange={e => mudar({ fechado: !e.target.checked })}/><span>Chat aberto</span></label>
   <label className="chat-chave"><input type="checkbox" role="switch" checked={idade} disabled={ocupado} onChange={e => { const chat = e.target.checked; setIdade(chat); void requisicaoSocial(null, { acao: 'idade-configurar', chat }).then(() => notificar?.(chat ? 'O chat agora pede a selfie de idade.' : 'O chat voltou a ser livre.')).catch(x => { setIdade(!chat); notificar?.(mensagemErro(x)); }); }}/><span>Pedir selfie de idade</span></label>
   <label>Modo lento<Seletor value={regras.lento} onChange={e => mudar({ lento: Number(e.target.value) })}>{LENTOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Seletor></label>
   <label>Aviso no topo<input maxLength={160} value={regras.aviso} placeholder="Ex.: Sem spoilers do episódio de hoje" onChange={e => mudar({ aviso: e.target.value })}/></label>
   <label>Palavras bloqueadas<textarea rows={2} maxLength={2000} value={palavras} placeholder="Separe por vírgula" onChange={e => setPalavras(e.target.value)}/></label>
   <button className="button button-primary" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar regras'}</button>
  </form>}
  <section><h3>Em silêncio</h3>{painel.silenciados.length ? <ul>{painel.silenciados.map(s => <li key={s.id}><span><b>{s.nome}</b><small>até {new Date(s.ate).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</small></span><button type="button" className="button button-subtle" disabled={ocupado} onClick={() => void pedir({ comando: 'silenciar', alvoId: s.id, minutos: 0 }, `${s.nome} pode falar de novo.`)}>Liberar</button></li>)}</ul> : <p>Ninguém por enquanto.</p>}</section>
  {administrador && <button type="button" className="chat-limpar" disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: 'Apagar a conversa inteira?', texto: 'Todas as mensagens somem para todo mundo e não voltam.', acao: 'Apagar tudo', perigo: true, frase: 'LIMPAR CHAT' })) void pedir({ comando: 'limpar' }, 'Conversa limpa.', true); }}>Apagar a conversa inteira</button>}
 </div>;
}
