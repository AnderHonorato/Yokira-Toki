'use client';
import { useState } from 'react';
import { Check, ListPlus, Lock, Plus, Users, X } from 'lucide-react';
import { requisicaoSocial } from '@/lib/social-cliente';
import { avisarPortal, exigirConta, mensagemErro } from '@/lib/favoritos';
import type { ResumoPlaylist } from './colecoes';

export function BotaoPlaylist({ id }: { id: string }) {
 const [aberto, setAberto] = useState(false), [listas, setListas] = useState<ResumoPlaylist[] | null>(null), [nome, setNome] = useState(''), [posta, setPosta] = useState<string[]>([]), [ocupado, setOcupado] = useState(false);
 async function abrir() {
  if (!exigirConta()) return; if (aberto) { setAberto(false); return; }
  setAberto(true); setPosta([]);
  try { setListas((await requisicaoSocial<{ playlists: ResumoPlaylist[] }>({ acao: 'colecoes' })).playlists); } catch (e) { avisarPortal(mensagemErro(e)); setAberto(false); }
 }
 async function por(playlist: string) { setOcupado(true); try { await requisicaoSocial(null, { acao: 'playlist', operacao: 'adicionar', id: playlist, tituloId: id }); setPosta(p => [...p, playlist]); } catch (e) { avisarPortal(mensagemErro(e)); } finally { setOcupado(false); } }
 async function criar() {
  if (!nome.trim()) return; setOcupado(true);
  try { const r = await requisicaoSocial<{ id: string }>(null, { acao: 'playlist', operacao: 'criar', nome: nome.trim(), grupo: false });
   setListas(l => [{ id: r.id, nome: nome.trim(), grupo: false, minha: true, total: 1, membros: 0, capas: [id] }, ...(l || [])]); setNome(''); await por(r.id); } catch (e) { avisarPortal(mensagemErro(e)); } finally { setOcupado(false); }
 }
 return <span className="escolher-playlist" onKeyDown={e => { if (e.key === 'Escape') setAberto(false); }}>
  <button type="button" className="button" aria-expanded={aberto} onClick={() => void abrir()}><ListPlus size={18}/>Playlist</button>
  {aberto && <div className="escolher-playlist-painel" role="dialog" aria-label="Colocar em uma playlist">
   <header><b>Colocar em…</b><button type="button" aria-label="Fechar" onClick={() => setAberto(false)}><X size={17}/></button></header>
   {!listas ? <p role="status">Carregando…</p> : <ul>{listas.map(l => <li key={l.id}><button type="button" disabled={ocupado || posta.includes(l.id)} onClick={() => void por(l.id)}>{l.grupo ? <Users size={16}/> : <Lock size={16}/>}<span>{l.nome}</span>{posta.includes(l.id) ? <Check size={17}/> : <Plus size={17}/>}</button></li>)}</ul>}
   <form onSubmit={e => { e.preventDefault(); void criar(); }}><input value={nome} maxLength={60} onChange={e => setNome(e.target.value)} placeholder="Nova playlist" aria-label="Nome da nova playlist"/><button type="submit" disabled={ocupado || !nome.trim()} aria-label="Criar playlist"><Plus size={18}/></button></form>
  </div>}
 </span>;
}
