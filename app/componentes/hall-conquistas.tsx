'use client';
import {useState,type CSSProperties} from 'react';
import {ArrowLeft,ArrowRight,Check,Pencil,X} from 'lucide-react';
import {melhoresEmblemas,nomesRaridades,VAGAS_DESTAQUE,type ConquistaProgresso,type HallConquistas as PainelConquistas,type ModoVitrine} from '@/lib/conquistas';
import EmblemaConquista from './emblema-conquista';
import VitrineDestaques from './vitrine-destaques';
import './hall-conquistas.css';

type Escolha={destaques:string[];modo:ModoVitrine;frase:string};
type Props={painel:PainelConquistas;onSalvar:(escolha:Escolha)=>Promise<void>};
const ROMANOS=['I','II','III','IV','V'];

export default function HallConquistas({painel,onSalvar}:Props){
 const [editando,setEditando]=useState(false),[escolha,setEscolha]=useState<Escolha>({destaques:[],modo:'manual',frase:''});
 const [aberta,setAberta]=useState(''),[salvando,setSalvando]=useState(false),[erro,setErro]=useState('');
 const obtidas=painel.conquistas.filter(c=>c.obtidaEm!==null);
 const destaques=editando?escolha.destaques:painel.destaques;
 const exibidas=destaques.flatMap(id=>painel.conquistas.filter(c=>c.badgeId===id));
 const familias=[...painel.conquistas.reduce((m,c)=>m.set(c.familia,[...(m.get(c.familia)||[]),c]),new Map<string,ConquistaProgresso[]>()).values()];
 const frase=editando?escolha.frase:painel.frase;

 function comecar(){setEscolha({destaques:[...painel.destaques],modo:painel.modo,frase:painel.frase});setEditando(true);setErro('');}
 function ordenar(modo:ModoVitrine){
  setEscolha(e=>({...e,modo,destaques:modo==='manual'?e.destaques:melhoresEmblemas(obtidas.map(c=>({badgeId:c.badgeId,obtidaEm:c.obtidaEm!})),modo)}));
 }
 function alternar(id:string){
  setErro('');
  const atual=escolha.destaques;
  if(!atual.includes(id)&&atual.length>=VAGAS_DESTAQUE){setErro('A pirâmide está cheia.');return;}
  setEscolha({...escolha,modo:'manual',destaques:atual.includes(id)?atual.filter(v=>v!==id):[...atual,id]});
 }
 function mover(indice:number,direcao:number){
  const copia=[...escolha.destaques],outro=indice+direcao;if(outro<0||outro>=copia.length)return;
  [copia[indice],copia[outro]]=[copia[outro],copia[indice]];setEscolha({...escolha,modo:'manual',destaques:copia});
 }
 async function salvar(){
  if(salvando)return;setSalvando(true);setErro('');
  try{await onSalvar(escolha);setEditando(false);}catch(e){setErro(e instanceof Error?e.message:'Não foi possível salvar. Tente novamente.');}finally{setSalvando(false);}
 }
 return <section className="hall-conquistas" aria-label="Minha coleção de conquistas">
  {frase&&<p className="hall-frase">“{frase}”</p>}
  <VitrineDestaques conquistas={exibidas} proprio acoes={!editando&&<button type="button" className="hall-acao" onClick={comecar}><Pencil size={15}/>Editar</button>}
   acoesItem={(item,indice)=>editando&&<div className="hall-ordem">
    <button type="button" disabled={salvando||indice===0} onClick={()=>mover(indice,-1)} aria-label={`Subir ${item.titulo}`}><ArrowLeft size={14}/></button>
    <button type="button" disabled={salvando} onClick={()=>alternar(item.badgeId)} aria-label={`Remover ${item.titulo}`}><X size={14}/></button>
    <button type="button" disabled={salvando||indice===destaques.length-1} onClick={()=>mover(indice,1)} aria-label={`Descer ${item.titulo}`}><ArrowRight size={14}/></button>
   </div>}/>
  {editando&&<div className="hall-edicao">
   <div role="group" aria-label="Ordem da pirâmide">{([['manual','Minha ordem'],['raridade','Raridade'],['estagio','Nível']] as const).map(([modo,nome])=><button key={modo} type="button" className="hall-acao" aria-pressed={escolha.modo===modo} onClick={()=>ordenar(modo)}>{nome}</button>)}</div>
   {!!painel.frases.length&&<label>Frase<select value={escolha.frase} onChange={e=>setEscolha({...escolha,frase:e.target.value})}><option value="">Sem frase</option>{painel.frases.map(f=><option key={f}>{f}</option>)}</select></label>}
   <div><button type="button" className="hall-acao" disabled={salvando} onClick={()=>{setEditando(false);setErro('');}}>Cancelar</button><button type="button" className="hall-acao hall-salvar" disabled={salvando} onClick={()=>void salvar()}>{salvando?'Salvando…':'Salvar'}</button></div>
  </div>}
  {erro&&<p className="hall-erro" role="alert">{erro}</p>}
  <header className="hall-resumo"><h2>Coleção</h2><progress value={obtidas.length} max={painel.conquistas.length||1} aria-label="Progresso da coleção"/><strong>{obtidas.length}/{painel.conquistas.length}</strong></header>
  <div className="hall-familias">{familias.map(estagios=>{
   const ganhas=estagios.filter(c=>c.obtidaEm!==null),atual=ganhas.at(-1)||estagios[0],proximo=estagios.find(c=>c.obtidaEm===null),id=atual.familia,expandida=aberta===id;
   const avanco=proximo?proximo.progresso/proximo.meta:1;
   return <article key={id} className="hall-familia" data-obtida={!!ganhas.length} data-aberta={expandida} style={{'--premio-cor':atual.cor} as CSSProperties}>
    <button type="button" className="hall-familia-botao" aria-expanded={expandida} onClick={()=>setAberta(expandida?'':id)}>
     <span className="hall-aro" style={{'--avanco':`${avanco*360}deg`} as CSSProperties}><EmblemaConquista badgeId={atual.badgeId} tamanho={76} animado={!!ganhas.length} bloqueado={!ganhas.length} rotulo={false}/></span>
     <strong>{atual.titulo}</strong>
     {estagios.length>1&&<span className="hall-pontos" aria-label={`Estágio ${ganhas.length} de ${estagios.length}`}>{estagios.map(c=><i key={c.badgeId} data-ok={c.obtidaEm!==null}/>)}</span>}
    </button>
    {expandida&&<ol className="hall-estagios">{estagios.map((c,i)=>{
     const ganhou=c.obtidaEm!==null,marcado=destaques.includes(c.badgeId);
     return <li key={c.badgeId}><EmblemaConquista badgeId={c.badgeId} tamanho={60} animado={ganhou} bloqueado={!ganhou}/>
      <strong>{estagios.length>1?`${ROMANOS[i]} · `:''}{c.titulo}</strong>
      <small>{nomesRaridades[c.raridade]} · {c.descricao}</small>
      {!ganhou&&<span className="hall-barra"><progress value={c.progresso} max={c.meta} aria-label={`${c.progresso} de ${c.meta}`}/><small>{c.progresso}/{c.meta}</small></span>}
      {editando&&ganhou&&<button type="button" className="hall-acao" aria-pressed={marcado} onClick={()=>alternar(c.badgeId)}>{marcado?<Check size={14}/>:'+'} Pirâmide</button>}
     </li>;})}</ol>}
   </article>;})}</div>
 </section>;
}
