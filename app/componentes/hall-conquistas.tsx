'use client';
import EscolherFrase from './escolher-frase';
import {useState,type CSSProperties} from 'react';
import {ArrowLeft,ArrowRight,Check,ChevronDown,Pencil,Quote,X} from 'lucide-react';
import {melhoresEmblemas,VAGAS_DESTAQUE,type ConquistaProgresso,type HallConquistas as PainelConquistas,type ModoVitrine} from '@/lib/conquistas';
import {abrirEmblema} from '@/lib/emblemas';
import {CATEGORIAS} from '@/lib/categorias';
import EmblemaConquista from './emblema-conquista';
import {Gema} from './gema';
import VitrineDestaques from './vitrine-destaques';
import './hall-conquistas.css';

type Escolha={destaques:string[];modo:ModoVitrine;frase:string};
type Props={painel:PainelConquistas;onSalvar:(escolha:Escolha)=>Promise<void>};

export default function HallConquistas({painel,onSalvar}:Props){
 const [editando,setEditando]=useState(false),[frases,setFrases]=useState(false),[escolha,setEscolha]=useState<Escolha>({destaques:[],modo:'manual',frase:''});
 const [marcado,setMarcado]=useState(''),[todas,setTodas]=useState(false),[aba,setAba]=useState<'jornada'|'categorias'>('jornada'),[salvando,setSalvando]=useState(false),[erro,setErro]=useState('');
 const obtidas=painel.conquistas.filter(c=>c.obtidaEm!==null);
 const destaques=editando?escolha.destaques:painel.destaques;
 const exibidas=destaques.flatMap(id=>painel.conquistas.filter(c=>c.badgeId===id));
 const posicao=editando?destaques.indexOf(marcado):-1;
 const daAba=painel.conquistas.filter(c=>!!c.categoria===(aba==='categorias')),ganhasAba=daAba.filter(c=>c.obtidaEm!==null).length;
 const familias=[...daAba.reduce((m,c)=>m.set(c.familia,[...(m.get(c.familia)||[]),c]),new Map<string,ConquistaProgresso[]>()).values()];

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
 const visiveis=familias.filter(ganhou),andamento=familias.filter(comecou),trancadas=aba==='categorias'?[]:familias.filter(e=>!ganhou(e)&&!comecou(e)),paradas=aba==='categorias'?familias.filter(e=>!ganhou(e)&&!comecou(e)):[];
 const ficha=(e:ConquistaProgresso[],i:number)=>{
  const ganhas=e.filter(c=>c.obtidaEm!==null),atual=ganhas.at(-1)||e[0],proximo=e.find(c=>c.obtidaEm===null),avanco=proximo?proximo.progresso/proximo.meta:1;
  const naPiramide=editando&&e.some(c=>destaques.includes(c.badgeId));
  const tocar=()=>{if(!editando){abrirEmblema({tipo:'conquista',badgeId:atual.badgeId,obtidaEm:atual.obtidaEm,dono:true,estagios:e});return;}if(ganhas.length)alternar(e.find(c=>destaques.includes(c.badgeId))?.badgeId||atual.badgeId);};
  return <button key={atual.familia} type="button" className="hall-familia" data-obtida={!!ganhas.length} aria-pressed={editando?naPiramide:undefined} disabled={editando&&!ganhas.length} onClick={tocar} style={{'--premio-cor':atual.cor,'--i':i} as CSSProperties}>
   <span className="hall-aro" style={{'--avanco':avanco} as CSSProperties}><EmblemaConquista badgeId={atual.badgeId} tamanho={96} animado={!!ganhas.length} bloqueado={!ganhas.length} rotulo={false}/>{proximo&&<i className="hall-avanco" aria-hidden="true"/>}{naPiramide&&<i className="hall-marca" aria-hidden="true"><Check size={13}/></i>}</span>
   <strong>{atual.categoria&&!ganhas.length?CATEGORIAS.find(c=>c.id===atual.categoria)?.genero:atual.titulo}</strong>
   {e.length>1&&<span className="hall-pontos" aria-label={`Estágio ${ganhas.length} de ${e.length}`}>{e.map(c=><Gema key={c.badgeId} corte="marquise" cor={c.obtidaEm!==null?atual.cor:'#3a4152'} tamanho={11}/>)}</span>}
  </button>;
 };
 return <section className="hall-conquistas" aria-label="Minha coleção de conquistas">
  <VitrineDestaques conquistas={exibidas} proprio editando={editando} marcado={marcado} aoMarcar={setMarcado} acoes={!editando&&<button type="button" className="hall-acao hall-so-icone" aria-label="Editar estante" title="Editar estante" onClick={comecar}><Pencil size={16}/></button>}/>
  {editando&&<div className="hall-edicao">
   <div className="hall-segmentos" role="group" aria-label="Ordem da estante">{([['manual','Minha'],['raridade','Raridade'],['estagio','Nível']] as const).map(([modo,nome])=><button key={modo} type="button" aria-pressed={escolha.modo===modo} onClick={()=>ordenar(modo)}>{nome}</button>)}</div>
   {posicao>=0&&<div className="hall-ordem" role="group" aria-label="Mover emblema marcado"><button type="button" disabled={salvando||posicao===0} onClick={()=>mover(posicao,-1)} aria-label="Subir na pirâmide"><ArrowLeft size={16}/></button><button type="button" disabled={salvando} onClick={()=>alternar(marcado)} aria-label="Tirar da pirâmide"><X size={16}/></button><button type="button" disabled={salvando||posicao===destaques.length-1} onClick={()=>mover(posicao,1)} aria-label="Descer na pirâmide"><ArrowRight size={16}/></button></div>}
   <button type="button" className="hall-acao" onClick={()=>setFrases(true)}><Quote size={15} aria-hidden="true"/>{escolha.frase||'Escolher frase'}</button>{frases&&<EscolherFrase frases={painel.frases} trancadas={painel.trancadas||[]} valor={escolha.frase} escolher={frase=>setEscolha(e=>({...e,frase}))} fechar={()=>setFrases(false)}/>}
   <div className="hall-final"><button type="button" className="hall-acao" disabled={salvando} onClick={()=>{setEditando(false);setErro('');}}>Cancelar</button><button type="button" className="hall-acao hall-salvar" disabled={salvando} onClick={()=>void salvar()}>{salvando?'Salvando…':'Salvar'}</button></div>
   {erro&&<p className="hall-erro" role="alert">{erro}</p>}
  </div>}
  <div className="hall-colecao-nova">
   <header className="hall-resumo"><h2 className="sr-only">Coleção</h2><div className="hall-segmentos" role="group" aria-label="Coleção">{([['jornada','Jornada'],['categorias','Categorias']] as const).map(([id,nome])=><button key={id} type="button" aria-pressed={aba===id} onClick={()=>setAba(id)}>{nome}</button>)}</div><progress value={ganhasAba} max={daAba.length||1} aria-label="Progresso da coleção"/><strong>{ganhasAba}/{daAba.length}</strong></header>
   <div className="hall-familias" key={aba}>{[...visiveis,...andamento,...paradas,...(todas?trancadas:[])].map(ficha)}</div>
   {!!trancadas.length&&<button type="button" className="hall-mais" aria-expanded={todas} onClick={()=>setTodas(v=>!v)}>{todas?'Recolher':`Descobrir mais ${trancadas.length}`}<ChevronDown size={16}/></button>}
  </div>
 </section>;
}
