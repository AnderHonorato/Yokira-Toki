'use client';
import {useId,type CSSProperties,type ReactNode} from 'react';
import {nomesRaridades,VAGAS_DESTAQUE,type ConquistaProgresso} from '@/lib/conquistas';
import {EmblemaConquista} from './emblema-conquista';
import {useMovimentoVisivel} from './movimento-visivel';
import './vitrine-destaques.css';

type Props={conquistas:ConquistaProgresso[];proprio?:boolean;acoes?:ReactNode;acoesItem?:(item:ConquistaProgresso,indice:number)=>ReactNode};
/** Pirâmide com os cinco prêmios escolhidos (1, 2 e 2); nunca o inventário privado. */
export default function VitrineDestaques({conquistas,proprio=false,acoes,acoesItem}:Props){
 const itens=conquistas.filter(c=>c.obtidaEm!==null).slice(0,VAGAS_DESTAQUE),id=useId();
 const {referencia,ativo}=useMovimentoVisivel<HTMLElement>();
 return <section ref={referencia} className="social-destaques vitrine-destaques" data-animado={ativo} aria-labelledby={id}>
  <header className="vitrine-destaques-cabecalho"><div><h2 id={id}>Emblemas em destaque</h2><span>{itens.length}/{VAGAS_DESTAQUE}</span></div>{acoes}</header>
  <ol className="vitrine-piramide">{Array.from({length:VAGAS_DESTAQUE},(_,indice)=>{
   const item=itens[indice];
   return <li key={item?.badgeId||indice} data-lugar={indice+1} data-vazio={!item} style={{'--premio-cor':item?.cor||'#667084'} as CSSProperties}>
    {item?<><details><summary><EmblemaConquista badgeId={item.badgeId} tamanho={indice===0?112:indice<3?88:72} animado/><strong>{item.titulo}</strong></summary>
      <p>{nomesRaridades[item.raridade]} · {item.descricao}</p></details>{acoesItem?.(item,indice)}</>
     :<span className="vitrine-vaga" aria-label="Espaço vazio">{indice+1}</span>}
   </li>;})}</ol>
  {!itens.length&&!proprio&&<p className="vitrine-premio-ajuda">Nenhum emblema em destaque.</p>}
 </section>;
}
