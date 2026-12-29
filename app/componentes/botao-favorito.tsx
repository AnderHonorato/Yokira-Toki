'use client';
import { useState } from 'react';
import { Heart } from 'lucide-react';
import { alternarFavorito, avisarPortal, exigirConta, mensagemErro, useFavoritos } from '@/lib/favoritos';
import './colecoes.css';

export function BotaoFavorito({ id, nome, rotulo }: { id: string; nome: string; rotulo?: boolean }) {
 const ativo = useFavoritos().has(id), [pulso, setPulso] = useState(0);
 return <button type="button" className={rotulo ? 'button botao-favorito' : 'favorito-capa'} data-ativo={ativo} aria-pressed={ativo} aria-label={`${ativo ? 'Tirar' : 'Colocar'} ${nome} ${ativo ? 'dos' : 'nos'} favoritos`}
  onClick={e => { e.stopPropagation(); if (!exigirConta()) return; setPulso(n => n + 1); void alternarFavorito(id).catch(x => avisarPortal(mensagemErro(x))); }}>
  <span className="favorito-icone" key={pulso} data-pulso={pulso > 0 && ativo}><Heart size={rotulo ? 18 : 17} fill={ativo ? 'currentColor' : 'none'}/>{pulso > 0 && ativo && <i aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <b key={i} style={{ rotate: `${i * 60}deg` }}/>)}</i>}</span>{rotulo && (ativo ? 'Favorito' : 'Favoritar')}
 </button>;
}
