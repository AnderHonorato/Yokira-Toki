'use client';
import { useState } from 'react';
import { ExternalLink, Plus, Search } from 'lucide-react';
import { buscaNoCanal, CANAIS, type VideoOficial } from '@/lib/canais-oficiais';
import { requisicaoSocial } from '@/lib/social-cliente';
import { mensagemErro } from '@/lib/favoritos';
import { capaYoutube } from '@/lib/youtube';
import { Seletor } from '../seletor';
import './buscar-oficiais.css';

type Resposta = { videos: VideoOficial[]; completa: boolean; falhou: number };
/** Procura episódios só em canais de quem tem os direitos. */
export default function BuscarOficiais({ nome, preso, adicionar }: { nome: string; preso: boolean; adicionar: (v: VideoOficial, canal: string) => void }) {
 const [q, setQ] = useState(nome), [canal, setCanal] = useState<string>(CANAIS[0].id), [r, setR] = useState<Resposta | null>(null), [erro, setErro] = useState(''), [buscando, setBuscando] = useState(false), [postos, setPostos] = useState<string[]>([]);
 const nomeDo = (id: string) => CANAIS.find(c => c.id === id)?.nome || '', termo = q.trim();
 async function buscar() { if (buscando || termo.length < 2) return; setBuscando(true); setErro(''); setR(null); try { setR(await requisicaoSocial<Resposta>({ acao: 'canais-oficiais', q: termo, canal })); } catch (e) { setErro(mensagemErro(e)); } finally { setBuscando(false); } }
 return <div className="oficiais">
  <div className="oficiais-campos"><label><span>Anime</span><input value={q} maxLength={100} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void buscar(); } }}/></label>
   <label><span>Canal</span><Seletor value={canal} onChange={e => setCanal(e.target.value)}>{CANAIS.map(c => <option key={c.id} value={c.id}>{c.nome} ({c.idioma})</option>)}<option value="">Todos, só os mais novos</option></Seletor></label>
   <button type="button" className="button button-primary" disabled={preso || buscando || termo.length < 2} onClick={() => void buscar()}><Search size={16}/>{buscando ? 'Buscando…' : 'Buscar'}</button></div>
  {erro && <p role="alert">{erro}</p>}
  {r && !!r.videos.length && <ul>{r.videos.map(v => { const posto = postos.includes(v.id); return <li key={v.id}><img src={capaYoutube(v.id)} alt="" loading="lazy"/><div><b>{v.titulo}</b><small>{nomeDo(v.canal)}{v.segundos > 0 && ` · ${Math.round(v.segundos / 60)} min`}{v.brasil === false ? ' · bloqueado no Brasil' : v.brasil === null ? ' · confira se abre no Brasil' : ''}</small></div><button type="button" className="button" disabled={preso || posto || v.brasil === false} onClick={() => { adicionar(v, nomeDo(v.canal)); setPostos(p => [...p, v.id]); }}><Plus size={16}/>{posto ? 'Na lista' : 'Adicionar'}</button></li>; })}</ul>}
  {r && !r.videos.length && <p>{r.falhou ? 'O canal não respondeu agora.' : r.completa ? 'Este canal não tem vídeos com esse nome.' : 'Nada com esse nome entre os vídeos mais novos.'}</p>}
  {canal && termo.length > 1 && <a href={buscaNoCanal(canal, termo)} target="_blank" rel="noopener noreferrer">Procurar no canal {nomeDo(canal)}<ExternalLink size={14}/></a>}
  <small>Só canais oficiais. Achou o episódio no canal? Copie o endereço e cole na aba Links.{r && !r.completa && ' Sem a chave YOUTUBE_API_KEY, a busca alcança só os 15 vídeos mais novos de cada canal.'}</small>
 </div>;
}
