'use client';
import {useId,useState,type CSSProperties,type ReactNode} from 'react';
import {nomesRaridades,VAGAS_DESTAQUE,type ConquistaProgresso} from '@/lib/conquistas';
import {EmblemaConquista} from './emblema-conquista';
import {Gema} from './gema';
import {useMovimentoVisivel} from './movimento-visivel';
import './vitrine-destaques.css';

type Props={conquistas:ConquistaProgresso[];proprio?:boolean;acoes?:ReactNode;acoesItem?:(item:ConquistaProgresso,indice:number)=>ReactNode};
const TAMANHOS=[92,72,72,60,60];
/** Pirâmide compacta (1, 2 e 2). Só o emblema escolhido mostra nome e detalhe, na legenda. */
export default function VitrineDestaques({conquistas,proprio=false,acoes,acoesItem}:Props){
 const itens=conquistas.filter(c=>c.obtidaEm!==null).slice(0,VAGAS_DESTAQUE),id=useId();
 const [marcado,setMarcado]=useState('');
 const {referencia,ativo}=useMovimentoVisivel<HTMLElement>();
 const atual=itens.find(c=>c.badgeId===marcado)||itens[0],indice=itens.indexOf(atual);
 return <section ref={referencia} className="vitrine-destaques" data-animado={ativo} aria-labelledby={id}>
  <header className="vitrine-destaques-cabecalho"><h2 id={id}>Destaques</h2>{acoes}</header>
  <div className="vitrine-palco">
   <svg className="vitrine-linhas" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M50 16 32 50 14 84M50 16 68 50 86 84M32 50H68M14 84H86" pathLength="100"/></svg>
   <ol className="vitrine-piramide">{Array.from({length:VAGAS_DESTAQUE},(_,i)=>{
    const item=itens[i];
    return <li key={item?.badgeId||i} data-lugar={i+1} style={{'--premio-cor':item?.cor||'#667084'} as CSSProperties}>
     {item?<button type="button" aria-label={item.titulo} aria-pressed={item===atual} onClick={()=>setMarcado(item.badgeId)}><EmblemaConquista badgeId={item.badgeId} tamanho={TAMANHOS[i]} animado rotulo={false}/></button>
      :<span className="vitrine-vaga" aria-label="Espaço vazio"><Gema corte="marquise" cor="#465069" tamanho={44}/></span>}
    </li>;})}</ol>
  </div>
  {atual?<div className="vitrine-legenda" key={atual.badgeId} style={{'--premio-cor':atual.cor} as CSSProperties} aria-live="polite">
    <strong>{atual.titulo}</strong><small>{nomesRaridades[atual.raridade]} · {atual.descricao}</small>{acoesItem?.(atual,indice)}</div>
   :<p className="vitrine-legenda"><small>{proprio?'Escolha seus melhores emblemas.':'Nenhum emblema em destaque.'}</small></p>}
 </section>;
}
