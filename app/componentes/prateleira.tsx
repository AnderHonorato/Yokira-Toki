'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';

/** Fileira que desliza: dedo no celular, setas no computador. */
export default function Prateleira({children}:{children:ReactNode}){
 const trilho=useRef<HTMLDivElement>(null),[lados,setLados]=useState({antes:false,depois:false});
 useEffect(()=>{
  const el=trilho.current;if(!el)return;
  const medir=()=>setLados({antes:el.scrollLeft>8,depois:el.scrollLeft+el.clientWidth<el.scrollWidth-8});
  medir();el.addEventListener('scroll',medir,{passive:true});
  const observador=new ResizeObserver(medir);observador.observe(el);
  return()=>{el.removeEventListener('scroll',medir);observador.disconnect();};
 },[]);
 const andar=(sentido:number)=>trilho.current?.scrollBy({left:sentido*trilho.current.clientWidth*.85,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
 return <div className="prateleira" data-antes={lados.antes} data-depois={lados.depois}>
  <button type="button" className="prateleira-seta" data-lado="antes" aria-label="Ver anteriores" disabled={!lados.antes} onClick={()=>andar(-1)}><ChevronLeft size={22}/></button>
  <div ref={trilho} className="anime-grid">{children}</div>
  <button type="button" className="prateleira-seta" data-lado="depois" aria-label="Ver mais" disabled={!lados.depois} onClick={()=>andar(1)}><ChevronRight size={22}/></button>
 </div>;
}
