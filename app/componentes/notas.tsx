'use client';
import { useEffect } from 'react';
import { Bug, Sparkles, TrendingUp } from 'lucide-react';
import { local } from '@/lib/local';
import { NOTAS, TIPOS_NOTA, type TipoNota } from '@/lib/notas';
import './notas.css';

const ICONES: Record<TipoNota, typeof Bug> = { novo: Sparkles, melhor: TrendingUp, corrigido: Bug }, LIDA = 'yokira-nota-lida';
export default function Notas() {
 useEffect(() => { try { localStorage.setItem(LIDA, NOTAS[0].data); } catch { /* Só perde a marca de lida. */ } }, []);
 return <section className="notas"><header className="page-heading"><div><h1>Notas de atualização</h1><p>O que mudou no site, da mais nova para a mais antiga.</p></div></header>
  <ol>{NOTAS.map((n, i) => <li key={n.data}><time dateTime={n.data}>{new Date(n.data + 'T12:00').toLocaleDateString(local(), { day: 'numeric', month: 'long', year: 'numeric' })}</time>
   <details open={i === 0}><summary>{n.titulo}</summary><ul>{n.itens.map(([tipo, texto]) => { const Icone = ICONES[tipo]; return <li key={texto} data-tipo={tipo}><span><Icone size={14} aria-hidden="true"/>{TIPOS_NOTA[tipo]}</span><p>{texto}</p></li>; })}</ul></details></li>)}</ol></section>;
}
