'use client';
import {type CSSProperties,type ReactNode} from 'react';
import {VAGAS_DESTAQUE,type ConquistaProgresso} from '@/lib/conquistas';
import {abrirEmblema} from '@/lib/emblemas';
import {EmblemaConquista} from './emblema-conquista';
import {useMovimentoVisivel} from './movimento-visivel';
import './vitrine-destaques.css';

type Props={conquistas:ConquistaProgresso[];proprio?:boolean;acoes?:ReactNode;editando?:boolean;marcado?:string;aoMarcar?:(id:string)=>void};
const TAMANHOS=[158,122,122,92,92];
/** Pirâmide baixa: o primeiro no topo do pódio e os outros descendo pelos lados, num cenário vivo. */
export default function VitrineDestaques({conquistas,proprio=false,acoes,editando=false,marcado,aoMarcar}:Props){
 const itens=conquistas.filter(c=>c.obtidaEm!==null).slice(0,VAGAS_DESTAQUE),{referencia,ativo}=useMovimentoVisivel<HTMLElement>();
 return <section ref={referencia} className="vitrine-destaques" data-animado={ativo} aria-label="Emblemas em destaque" style={{'--cena-cor':itens[0]?.cor||'#8f7bff'} as CSSProperties}>
  <div className="vitrine-cenario" aria-hidden="true"><span className="cena-lua"/><span className="cena-luz"/><i className="cena-nuvem"/><i className="cena-nuvem"/><i className="cena-nuvem"/><svg className="cena-montes" viewBox="0 0 1200 200" preserveAspectRatio="none"><path d="M0 200V120L120 70 230 118 350 40 480 122 600 78 730 128 870 34 1010 116 1110 76 1200 112V200Z"/><path d="M0 200V160L160 118 300 158 470 108 640 160 800 120 980 162 1200 130V200Z"/></svg>
   {Array.from({length:14},(_,i)=><b key={i} style={{'--x':`${(i*37+6)%100}%`,'--t':`${9+i%5*1.7}s`,'--d':`${i*-1.3}s`,'--s':`${.6+i%4*.22}`} as CSSProperties}/>)}</div>
  {acoes&&<div className="vitrine-acoes">{acoes}</div>}
  <ol className="vitrine-podio">{Array.from({length:VAGAS_DESTAQUE},(_,i)=>{
   const item=itens[i];
   return <li key={item?.badgeId||i} data-lugar={i+1} style={{'--premio-cor':item?.cor||'#8f9ac0','--i':i} as CSSProperties}>
    {item?<button type="button" aria-label={item.titulo} title={item.titulo} aria-pressed={editando?marcado===item.badgeId:undefined} onClick={()=>editando?aoMarcar?.(item.badgeId):abrirEmblema({tipo:'conquista',badgeId:item.badgeId,obtidaEm:item.obtidaEm,dono:proprio})}><EmblemaConquista badgeId={item.badgeId} tamanho={TAMANHOS[i]} animado rotulo={false}/></button>
     :<span className="vitrine-vaga" role="img" aria-label="Espaço vazio"><EmblemaConquista badgeId="boas-vindas" tamanho={TAMANHOS[i]} bloqueado rotulo={false}/></span>}
    <span className="vitrine-base" aria-hidden="true"/>
   </li>;})}</ol>
 </section>;
}
