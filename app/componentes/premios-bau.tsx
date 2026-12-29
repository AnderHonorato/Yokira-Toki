'use client';
import { useState, type CSSProperties } from 'react';
import { Check } from 'lucide-react';
import { FRASES } from '@/lib/frases';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import { recompensasPerfil, type RecompensaPerfil } from '@/lib/personalizacao-perfil';
import { requisicaoSocial } from '@/lib/social-cliente';
import { Amostra } from './personalizacao-perfil';

type Premio = { tipo: string; id: string; nome: string; item?: RecompensaPerfil };
const TIPOS: Record<string, string> = { capa: 'Capa', borda: 'Borda', moldura: 'Moldura', aura: 'Aura', tema: 'Tema', nome: 'Nome', chat: 'Chat', frase: 'Frase' };
/** O que este emblema ou esta subida de nível abriu para o perfil. */
export function premiosDe({ badgeId, nivel, antes }: { badgeId?: string | null; nivel?: number; antes?: number }): Premio[] {
 const vale = (r: { conquista?: string; nivel?: number }) => badgeId ? r.conquista === badgeId : !!r.nivel && !!nivel && r.nivel > (antes || 0) && r.nivel <= nivel;
 return [...recompensasPerfil.filter(vale).map(item => ({ tipo: item.tipo, id: item.id, nome: item.nome, item })), ...FRASES.filter(vale).map(f => ({ tipo: 'frase', id: f.texto, nome: f.texto }))];
}
export const EVENTO_PERFIL = 'yokira:perfil-mudou';
export default function PremiosBau({ premios }: { premios: Premio[] }) {
 const [usados, setUsados] = useState<string[]>([]), [ocupado, setOcupado] = useState('');
 async function usar(p: Premio) {
  const chave = p.tipo + p.id; setOcupado(chave);
  try { await requisicaoSocial(null, { acao: 'equipar-item', tipo: p.tipo, id: p.id }); setUsados(u => [...u.filter(x => !x.startsWith(p.tipo)), chave]); window.dispatchEvent(new Event(EVENTO_PERFIL)); }
  catch (e) { avisarPortal(mensagemErro(e)); } finally { setOcupado(''); }
 }
 return <ul className="cel-premios" aria-label="Você liberou">{premios.map((p, i) => { const chave = p.tipo + p.id, usado = usados.includes(chave); return <li key={chave} data-tipo={p.tipo} style={{ '--i': i } as CSSProperties}>
  {p.item && <Amostra item={p.item}/>}<span><small>{TIPOS[p.tipo]}</small><b>{p.nome}</b></span>
  <button type="button" disabled={usado || !!ocupado} onClick={() => void usar(p)}>{usado ? <><Check size={15}/>Em uso</> : ocupado === chave ? 'Vestindo…' : 'Usar agora'}</button></li>; })}</ul>;
}
