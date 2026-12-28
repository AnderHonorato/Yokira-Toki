'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {ArrowLeft,ArrowRight,Check,ChevronDown,Pencil,Plus,X} from 'lucide-react';
import {melhoresEmblemas,nomesRaridades,VAGAS_DESTAQUE,type ConquistaProgresso,type HallConquistas as PainelConquistas,type ModoVitrine} from '@/lib/conquistas';
import EmblemaConquista from './emblema-conquista';
import {Gema} from './gema';
import VitrineDestaques from './vitrine-destaques';
import './hall-conquistas.css';

type Escolha={destaques:string[];modo:ModoVitrine;frase:string};
type Props={painel:PainelConquistas;onSalvar:(escolha:Escolha)=>Promise<void>};
const ROMANOS=['I','II','III','IV','V'];

export default function HallConquistas({painel,onSalvar}:Props){
 const [editando,setEditando]=useState(false),[escolha,setEscolha]=useState<Escolha>({destaques:[],modo:'manual',frase:''});
 const [aberta,setAberta]=useState(''),[todas,setTodas]=useState(false),dialogo=useRef<HTMLDialogElement>(null),[salvando,setSalvando]=useState(false),[erro,setErro]=useState('');
 const obtidas=painel.conquistas.filter(c=>c.obtidaEm!==null);
 const destaques=editando?escolha.destaques:painel.destaques;
 const exibidas=destaques.flatMap(id=>painel.conquistas.filter(c=>c.badgeId===id));
 const familias=[...painel.conquistas.reduce((m,c)=>m.set(c.familia,[...(m.get(c.familia)||[]),c]),new Map<string,ConquistaProgresso[]>()).values()];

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
 const ganhou=(e:ConquistaProgresso[])=>e.some(c=>c.obtidaEm!==null),comecou=(e:ConquistaProgresso[])=>!ganhou(e)&&e[0].progresso>0;
 // Primeiro o que a pessoa tem, depois o que está perto; o resto fica recolhido.
 const visiveis=familias.filter(ganhou),andamento=familias.filter(comecou),trancadas=familias.filter(e=>!ganhou(e)&&!comecou(e));
 const estagios=familias.find(e=>e[0].familia===aberta);
 useEffect(()=>{if(aberta)dialogo.current?.showModal();else dialogo.current?.close();},[aberta]);
 const ficha=(e:ConquistaProgresso[],i:number)=>{
  const ganhas=e.filter(c=>c.obtidaEm!==null),atual=ganhas.at(-1)||e[0],proximo=e.find(c=>c.obtidaEm===null),avanco=proximo?proximo.progresso/proximo.meta:1;
  return <button key={atual.familia} type="button" className="hall-familia" data-obtida={!!ganhas.length} aria-haspopup="dialog" onClick={()=>setAberta(atual.familia)} style={{'--premio-cor':atual.cor,'--i':i} as CSSProperties}>
   <span className="hall-aro" style={{'--avanco':avanco} as CSSProperties}><EmblemaConquista badgeId={atual.badgeId} tamanho={78} animado={!!ganhas.length} bloqueado={!ganhas.length} rotulo={false}/>{proximo&&<i className="hall-avanco" aria-hidden="true"/>}</span>
   <strong>{atual.titulo}</strong>
   {e.length>1&&<span className="hall-pontos" aria-label={`Estágio ${ganhas.length} de ${e.length}`}>{e.map(c=><Gema key={c.badgeId} corte="marquise" cor={c.obtidaEm!==null?atual.cor:'#3a4152'} tamanho={11}/>)}</span>}
  </button>;
 };
 return <section className="hall-conquistas" aria-label="Minha coleção de conquistas">
  <div className="hall-lado">
   <VitrineDestaques conquistas={exibidas} proprio acoes={!editando&&<button type="button" className="hall-acao hall-so-icone" aria-label="Editar destaques" title="Editar destaques" onClick={comecar}><Pencil size={15}/></button>}
    acoesItem={(item,indice)=>editando&&<div className="hall-ordem">
     <button type="button" disabled={salvando||indice===0} onClick={()=>mover(indice,-1)} aria-label={`Subir ${item.titulo}`}><ArrowLeft size={14}/></button>
     <button type="button" disabled={salvando} onClick={()=>alternar(item.badgeId)} aria-label={`Remover ${item.titulo}`}><X size={14}/></button>
     <button type="button" disabled={salvando||indice===destaques.length-1} onClick={()=>mover(indice,1)} aria-label={`Descer ${item.titulo}`}><ArrowRight size={14}/></button>
    </div>}/>
   {editando&&<div className="hall-edicao">
    <div className="hall-segmentos" role="group" aria-label="Ordem da pirâmide">{([['manual','Minha'],['raridade','Raridade'],['estagio','Nível']] as const).map(([modo,nome])=><button key={modo} type="button" aria-pressed={escolha.modo===modo} onClick={()=>ordenar(modo)}>{nome}</button>)}</div>
    {!!painel.frases.length&&<select aria-label="Frase do perfil" value={escolha.frase} onChange={e=>setEscolha({...escolha,frase:e.target.value})}><option value="">Sem frase</option>{painel.frases.map(f=><option key={f}>{f}</option>)}</select>}
    <small>Toque em um emblema da coleção para adicionar.</small>
    <div className="hall-final"><button type="button" className="hall-acao" disabled={salvando} onClick={()=>{setEditando(false);setErro('');}}>Cancelar</button><button type="button" className="hall-acao hall-salvar" disabled={salvando} onClick={()=>void salvar()}>{salvando?'Salvando…':'Salvar'}</button></div>
   </div>}
   {erro&&!aberta&&<p className="hall-erro" role="alert">{erro}</p>}
  </div>
  <div className="hall-colecao-nova">
   <header className="hall-resumo"><h2>Coleção</h2><progress value={obtidas.length} max={painel.conquistas.length||1} aria-label="Progresso da coleção"/><strong>{obtidas.length}/{painel.conquistas.length}</strong></header>
   <div className="hall-familias">{[...visiveis,...andamento,...(todas?trancadas:[])].map(ficha)}</div>
   {!!trancadas.length&&<button type="button" className="hall-mais" aria-expanded={todas} onClick={()=>setTodas(v=>!v)}>{todas?'Recolher':`Descobrir mais ${trancadas.length}`}<ChevronDown size={16}/></button>}
  </div>
  <dialog ref={dialogo} className="hall-detalhe" aria-label="Evolução do emblema" onClose={()=>setAberta('')} onClick={e=>{if(e.target===e.currentTarget)setAberta('');}}>
   {estagios&&<div style={{'--premio-cor':estagios[0].cor} as CSSProperties}>
    <button type="button" className="hall-acao hall-so-icone hall-fechar" aria-label="Fechar" onClick={()=>setAberta('')}><X size={17}/></button>
    <ol className="hall-estagios">{estagios.map((c,i)=>{
     const tem=c.obtidaEm!==null,marcado=destaques.includes(c.badgeId);
     return <li key={c.badgeId} data-ok={tem} style={{'--i':i} as CSSProperties}><EmblemaConquista badgeId={c.badgeId} tamanho={84} animado={tem} bloqueado={!tem}/>
      <div><strong>{estagios.length>1?`${ROMANOS[i]} · `:''}{c.titulo}</strong>
      <small>{nomesRaridades[c.raridade]} · {c.descricao}</small>
      {!tem&&<span className="hall-barra"><progress value={c.progresso} max={c.meta} aria-label={`${c.progresso} de ${c.meta}`}/><small>{c.progresso}/{c.meta}</small></span>}
      {editando&&tem&&<button type="button" className="hall-acao" aria-pressed={marcado} onClick={()=>alternar(c.badgeId)}>{marcado?<><Check size={14}/>Na pirâmide</>:<><Plus size={14}/>Pirâmide</>}</button>}</div>
     </li>;})}</ol>
    {erro&&<p className="hall-erro" role="alert">{erro}</p>}
   </div>}
  </dialog>
 </section>;
}
