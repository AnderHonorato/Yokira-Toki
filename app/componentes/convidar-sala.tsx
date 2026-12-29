'use client';
import { useEffect, useState } from 'react';
import { Check, UserPlus } from 'lucide-react';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import type { PainelAmizades } from '@/lib/social';
import { requisicaoSocial } from '@/lib/social-cliente';
import { AvatarComunidade } from './cartao-perfil';
import { apiSala } from './salas-api';

/** Um toque no amigo e o convite chega no sino dele. */
export default function ConvidarSala({ salaId, presentes }: { salaId: string; presentes: string[] }) {
 const [amigos, setAmigos] = useState<PainelAmizades['amigos'] | null>(null), [aberto, setAberto] = useState(false), [enviados, setEnviados] = useState<string[]>([]), [ocupado, setOcupado] = useState('');
 useEffect(() => { if (!aberto || amigos) return; let vivo = true; requisicaoSocial<PainelAmizades>({ acao: 'amizades' }).then(r => { if (vivo) setAmigos(r.amigos); }).catch(e => { if (vivo) { avisarPortal(mensagemErro(e)); setAberto(false); } }); return () => { vivo = false; }; }, [aberto, amigos]);
 async function convidar(id: string) { setOcupado(id); try { await apiSala('sala-convidar', { salaId, usuarioId: id }); setEnviados(l => [...l, id]); } catch (e) { const m = mensagemErro(e); avisarPortal(m); if (m.includes('já recebeu')) setEnviados(l => [...l, id]); } finally { setOcupado(''); } }
 const lista = amigos?.filter(a => !presentes.includes(a.id)) || [];
 return <div className="sala-amigos"><button type="button" className="button button-primary" aria-expanded={aberto} onClick={() => setAberto(!aberto)}><UserPlus size={17}/>Convidar amigos</button>
  {aberto && (!amigos ? <p role="status">Procurando seus amigos…</p> : !lista.length ? <p>{amigos.length ? 'Todos os seus amigos já estão aqui.' : 'Você ainda não tem amigos no Yokira. Mande o link do convite.'}</p>
   : <ul>{lista.map(a => { const foi = enviados.includes(a.id); return <li key={a.id}><button type="button" disabled={foi || !!ocupado} onClick={() => void convidar(a.id)}><AvatarComunidade nome={a.nome} avatar={a.avatar || ''} pequeno/><span>{a.nome}</span>{foi ? <Check size={17}/> : <UserPlus size={17}/>}<span className="sr-only">{foi ? 'convidado' : 'convidar'}</span></button></li>; })}</ul>)}</div>;
}
