'use client';
import { useState } from 'react';
import { EyeOff, Pencil, Trash2 } from 'lucide-react';
import { confirmar } from '@/lib/confirmar';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import { Veu } from './mensagem-social';
import './texto-forum.css';
import { local } from '@/lib/local';

type Item = { id: string; titulo?: string; corpo: string; spoiler?: number | boolean; editadoEm?: number | null };
/** Texto do fórum: quem escreveu edita no lugar ou apaga; spoiler fica coberto até tocar. */
export default function TextoForum({ alvo, item, meu, aoMudar }: { alvo: 'publicacao' | 'resposta'; item: Item; meu: boolean; aoMudar: (apagado: boolean) => void | Promise<void> }) {
 const [editando, setEditando] = useState<{ titulo: string; corpo: string; spoiler: boolean } | null>(null), [ocupado, setOcupado] = useState(false), post = alvo === 'publicacao', nome = post ? 'publicação' : 'resposta';
 async function mandar(dados: Record<string, unknown>, aviso: string, apagado: boolean) { setOcupado(true); try { await requisicaoSocial(null, { alvo, id: item.id, ...dados }); setEditando(null); avisarPortal(aviso); await aoMudar(apagado); } catch (e) { avisarPortal(mensagemErro(e)); } finally { setOcupado(false); } }
 if (editando) return <form className="texto-forum-edicao" onSubmit={e => { e.preventDefault(); void mandar({ acao: 'texto-editar', corpo: editando.corpo.trim(), spoiler: editando.spoiler, ...(post ? { titulo: editando.titulo.trim() } : {}) }, 'Alteração salva.', false); }}>
  {post && <input aria-label="Título" value={editando.titulo} minLength={3} maxLength={160} required onChange={e => setEditando({ ...editando, titulo: e.target.value })}/>}
  <textarea autoFocus aria-label="Texto" value={editando.corpo} rows={4} maxLength={post ? 10000 : 4000} required onChange={e => setEditando({ ...editando, corpo: e.target.value })}/>
  <div><BotaoSpoiler ativo={editando.spoiler} trocar={() => setEditando({ ...editando, spoiler: !editando.spoiler })}/><button type="button" className="button" disabled={ocupado} onClick={() => setEditando(null)}>Cancelar</button><button className="button button-primary" disabled={ocupado || !editando.corpo.trim()}>{ocupado ? 'Salvando…' : 'Salvar'}</button></div></form>;
 return <div className="texto-forum"><Veu ativo={!!item.spoiler}><p translate="no" className={post ? 'sc-post-body' : undefined}>{item.corpo}</p></Veu>
  {(!!item.editadoEm || meu) && <span className="texto-forum-acoes">{!!item.editadoEm && <small title={new Date(item.editadoEm).toLocaleString(local())}>editado</small>}
   {meu && <><button type="button" aria-label={`Editar ${nome}`} title="Editar" onClick={() => setEditando({ titulo: item.titulo || '', corpo: item.corpo, spoiler: !!item.spoiler })}><Pencil size={15}/></button><button type="button" aria-label={`Apagar ${nome}`} title="Apagar" disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: `Apagar esta ${nome}?`, texto: post ? 'As respostas vão junto, e o XP que ela rendeu volta.' : 'O XP que ela rendeu volta.', acao: 'Apagar', perigo: true })) await mandar({ acao: 'texto-apagar' }, 'Apagado.', true); }}><Trash2 size={15}/></button></>}</span>}</div>;
}
export const BotaoSpoiler = ({ ativo, trocar }: { ativo: boolean; trocar: () => void }) => <button type="button" className="botao-spoiler" aria-pressed={ativo} onClick={trocar}><EyeOff size={16}/>Spoiler</button>;
