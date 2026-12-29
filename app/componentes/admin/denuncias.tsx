'use client';
import { useState, type CSSProperties } from 'react';
import { Check, EyeOff, Flag, MessagesSquare, PartyPopper, Search, Trash2, Undo2, UserRound } from 'lucide-react';
import { haQuanto } from '@/lib/comunidade';
import { confirmar } from '@/lib/confirmar';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import { useBusca, useListaEquipe } from './usar-lista';
import type { PropsAdmin } from './tipos';
import './painel-equipe.css';

type Denuncia = { id: string; alvoTipo: string; alvoId: string; motivo: string; resolvida: number; criadoEm: number; autor: string; autorId: string; alvoTitulo: string | null; alvoCorpo: string | null; alvoOculto: number; vezes: number };
const TIPOS = [['', 'Tudo'], ['chat', 'Chat'], ['sala', 'Salas'], ['clube', 'Clubes'], ['episodio', 'Episódios'], ['mural', 'Murais'], ['forum', 'Fórum'], ['privada', 'Privadas'], ['perfil', 'Perfis']];
const LUGAR: Record<string, string> = { publicacao: 'Fórum', resposta: 'Resposta no fórum', chat: 'Chat global', sala: 'Sala', clube: 'Clube', episodio: 'Comentário de episódio', mural: 'Mural', perfil: 'Perfil', privada: 'Conversa privada' };
const doForum = (t: string) => t === 'publicacao' || t === 'resposta';
export default function Denuncias({ abrir, notificar }: Pick<PropsAdmin, 'abrir' | 'notificar'>) {
 const [estado, setEstado] = useState('pendentes'), [tipo, setTipo] = useState(''), [feitas, setFeitas] = useState<string[]>([]), [ocupado, setOcupado] = useState(''), { texto, setTexto, termo } = useBusca();
 const l = useListaEquipe<Denuncia, { pendentes: number }>({ acao: 'denuncias-equipe', estado, tipo, busca: termo }), visiveis = l.itens.filter(d => !feitas.includes(d.id));
 const trocar = (f: () => void) => { setFeitas([]); f(); };
 async function agir(d: Denuncia, dados: Record<string, unknown>[], feito: string) {
  if (ocupado) return; setOcupado(d.id);
  try { for (const x of dados) await requisicaoSocial(null, x); setFeitas(f => [...f, d.id]); notificar(feito); } catch (e) { notificar(mensagemErro(e)); } finally { setOcupado(''); }
 }
 const resolver = (d: Denuncia) => ({ acao: 'resolver-denuncia', denunciaId: d.id, resolvida: !d.resolvida, motivo: d.resolvida ? 'Reaberta pela equipe.' : 'Resolvida pela equipe.' });
 async function tirar(d: Denuncia) {
  if (!await confirmar({ titulo: doForum(d.alvoTipo) ? 'Ocultar e resolver?' : 'Apagar e resolver?', texto: 'O texto some para todo mundo e a denúncia fica resolvida.', acao: doForum(d.alvoTipo) ? 'Ocultar' : 'Apagar', perigo: true })) return;
  await agir(d, [doForum(d.alvoTipo) ? { acao: 'moderar-conteudo', alvoTipo: d.alvoTipo, alvoId: d.alvoId, oculto: true, motivo: 'Denúncia aceita.' } : { acao: 'conversas-apagar', itens: [{ lugar: d.alvoTipo, id: d.alvoId }] }, resolver(d)], 'Feito! Denúncia resolvida.');
 }
 return <section className="eq" aria-label="Denúncias">
  <div className="eq-topo"><nav className="segmentos" aria-label="Situação">{[['pendentes', 'Pendentes'], ['resolvidas', 'Resolvidas']].map(([v, r]) => <button type="button" key={v} aria-pressed={estado === v} onClick={() => trocar(() => setEstado(v))}>{r}{v === 'pendentes' && !!l.extra.pendentes && <em>{l.extra.pendentes}</em>}</button>)}</nav>
   <label className="eq-busca"><Search size={17} aria-hidden="true"/><span className="sr-only">Buscar denúncia</span><input type="search" value={texto} maxLength={80} placeholder="Motivo ou texto" onChange={e => setTexto(e.target.value)}/></label>
   <div className="eq-filtros" role="group" aria-label="Lugar">{TIPOS.map(([v, r]) => <button type="button" key={v} aria-pressed={tipo === v} onClick={() => trocar(() => setTipo(v))}>{r}</button>)}</div></div>
  {l.erro ? <p className="eq-vazio" role="alert">{l.erro} <button type="button" className="button button-subtle" onClick={l.atualizar}>Tentar de novo</button></p>
   : !visiveis.length ? l.carregando ? <div aria-busy="true">{Array.from({ length: 4 }, (_, i) => <i key={i} className="eq-fantasma"/>)}</div> : <p className="eq-vazio"><PartyPopper size={34} aria-hidden="true"/>{estado === 'pendentes' ? 'Nenhuma denúncia pendente. Que paz!' : 'Nada por aqui.'}</p>
   : <ul className="eq-denuncias" data-trocando={l.carregando}>{visiveis.map((d, i) => <li key={d.id} style={{ '--i': i % 40 } as CSSProperties} aria-busy={ocupado === d.id}>
     <header><Flag size={15} aria-hidden="true"/><b>{LUGAR[d.alvoTipo] || 'Conteúdo'}</b>{d.vezes > 1 && <em>{d.vezes} pessoas</em>}<time dateTime={new Date(d.criadoEm).toISOString()}>{haQuanto(d.criadoEm)}</time></header>
     <p className="eq-motivo">{d.motivo}</p>{d.alvoCorpo && <blockquote>{d.alvoTitulo && <strong>{d.alvoTitulo}</strong>}{d.alvoCorpo.slice(0, 280)}</blockquote>}
     <footer><small>por {d.autor}{!!d.alvoOculto && ' · texto oculto'}</small>
      <button type="button" className="button button-subtle" onClick={() => d.alvoTipo === 'perfil' ? abrir('usuarios', d.alvoId) : abrir('conversas', `msg:${d.alvoTipo}:${d.alvoId}`)}>{d.alvoTipo === 'perfil' ? <UserRound size={16}/> : <MessagesSquare size={16}/>}Ver</button>
      {!d.resolvida && !['perfil', 'privada'].includes(d.alvoTipo) && !d.alvoOculto && <button type="button" className="button button-subtle eq-ruim" disabled={!!ocupado} onClick={() => void tirar(d)}>{doForum(d.alvoTipo) ? <EyeOff size={16}/> : <Trash2 size={16}/>}{doForum(d.alvoTipo) ? 'Ocultar' : 'Apagar'}</button>}
      <button type="button" className="button button-primary" disabled={!!ocupado} onClick={() => void agir(d, [resolver(d)], d.resolvida ? 'Denúncia reaberta.' : 'Denúncia resolvida!')}>{d.resolvida ? <Undo2 size={16}/> : <Check size={16}/>}{d.resolvida ? 'Reabrir' : 'Resolver'}</button></footer></li>)}</ul>}
  {l.proximo && !l.carregando && <button type="button" className="button button-subtle eq-mais" disabled={l.buscando} onClick={() => void l.verMais()}>{l.buscando ? 'Carregando…' : 'Ver mais'}</button>}
 </section>;
}
