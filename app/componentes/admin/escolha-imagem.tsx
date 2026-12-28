'use client';
import { useState } from 'react';
import { ImageIcon, Search, X } from 'lucide-react';
import type { Anime } from '@/lib/catalogo';
import { semAcento } from '../catalogo';
import './escolha-imagem.css';

/** Escolhe uma imagem entre as que já fazem parte do acervo. */
export default function EscolhaImagem({ valor, mudar, catalogo, vazio }: { valor: string; mudar: (imagem: string, nome: string) => void; catalogo: Anime[]; /** Permite ficar sem imagem. */ vazio?: boolean }) {
 const [aberta, setAberta] = useState(false), [busca, setBusca] = useState('');
 const q = semAcento(busca.trim()), achados = catalogo.filter(t => !q || semAcento(t.nome).includes(q)).slice(0, 18);
 return <div className="ei">
  <div className="ei-atual">{valor ? <img src={valor} alt=""/> : <span><ImageIcon size={20} aria-hidden="true"/></span>}
   <button type="button" className="button button-subtle" aria-expanded={aberta} onClick={() => setAberta(a => !a)}>{aberta ? 'Fechar' : valor ? 'Trocar imagem' : 'Escolher imagem'}</button>
   {vazio && valor && <button type="button" className="ei-tirar" aria-label="Tirar imagem" onClick={() => mudar('', '')}><X size={18}/></button>}</div>
  {aberta && <div className="ei-painel"><label className="ei-busca"><span className="sr-only">Buscar no acervo</span><Search size={16} aria-hidden="true"/><input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome do anime"/></label>
   {achados.length ? <ul>{achados.map(t => { const img = t.capa || t.poster; return <li key={t.id}><button type="button" aria-pressed={img === valor} aria-label={t.nome} title={t.nome} onClick={() => { mudar(img, t.nome); setAberta(false); }}><img src={img} alt="" loading="lazy"/><span>{t.nome}</span></button></li>; })}</ul> : <p>Nenhum anime com esse nome.</p>}</div>}
 </div>;
}
