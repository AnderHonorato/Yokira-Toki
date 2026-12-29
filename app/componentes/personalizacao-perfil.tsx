'use client';
import {useId,useState,type ReactNode} from 'react';
import {Check,LockKeyhole,Sparkles} from 'lucide-react';
import {nomesRaridades} from '@/lib/conquistas';
import {type RecompensaPerfil,type ItemInventarioPerfil,type TipoRecompensaPerfil,type VisualPerfil} from '@/lib/personalizacao-perfil';
import {useMovimentoVisivel} from './movimento-visivel';
import {MolduraPerfil} from './moldura-perfil';
import {NomeVivo} from './nome-vivo';
import {BordaCapa} from './borda-capa';
import './personalizacao-perfil.css';

type Props={valor:VisualPerfil;inventario:ItemInventarioPerfil[];banner?:string;disabled?:boolean;prova?:string;aoProvar:(item:RecompensaPerfil|null)=>void;aoMudar:(visual:VisualPerfil)=>void};
const categorias=[['capa','Capas'],['borda','Bordas'],['moldura','Foto'],['aura','Auras'],['tema','Temas'],['nome','Nome'],['chat','Chat']] as const;
/** Miniatura do item, igual na personalização e no baú. */
export function Amostra({item,banner,nome,children}:{item:RecompensaPerfil;banner?:string;nome?:string;children?:ReactNode}){
 return <span className="personalizacao-amostra" data-tipo={item.tipo} data-item={item.id} aria-hidden="true">{item.imagem||item.id==='pessoal'&&banner?<img src={item.id==='pessoal'?banner:item.imagem} alt="" loading="lazy"/>:item.tipo==='moldura'?<MolduraPerfil id={item.id}/>:item.tipo==='borda'?<BordaCapa id={item.id} canto={26}/>:item.tipo==='nome'?<span className="personalizacao-nome"><NomeVivo nome="Yōkira" efeito={item.id}/></span>:item.tipo==='chat'?<span className="personalizacao-chat"><b><NomeVivo nome="Você" efeito={item.id==='discreto'?'simples':nome&&nome!=='simples'?nome:'veneno'} compacto/>{item.id==='emblema'&&<Sparkles size={13}/>}</b>{item.id==='frase'&&<em>Sua frase aqui</em>}<i/>{item.id==='balao'&&<BordaCapa id="yokira" canto={22}/>}</span>:<span className={`personalizacao-amostra-${item.tipo}`} style={item.cores?{background:`linear-gradient(135deg,${item.cores[0]},${item.cores[1]})`}:undefined}/>}{children}</span>;
}
export default function PersonalizacaoPerfil({valor,inventario,banner,disabled=false,prova='',aoProvar,aoMudar}:Props){
 const id=useId();
 const [tipo,setTipo]=useState<TipoRecompensaPerfil>('capa');
 const {referencia,ativo}=useMovimentoVisivel<HTMLDivElement>();
 const itens=inventario.filter(item=>item.tipo===tipo);
 return <div ref={referencia} className="personalizacao-perfil" data-animado={ativo}>
  <div className="personalizacao-abas" role="group" aria-label="Tipo de recompensa">{categorias.map(([id,nome])=><button key={id} type="button" aria-pressed={tipo===id} onClick={()=>setTipo(id)}>{nome}<span>{inventario.filter(item=>item.tipo===id&&item.liberada).length}/{inventario.filter(item=>item.tipo===id).length}</span></button>)}</div>
  <div className="personalizacao-grade">{itens.map(item=>{
   const pessoal=item.id==='pessoal',disponivel=pessoal?!!banner:item.liberada,selecionada=valor[tipo]===item.id;
   return <button key={item.id} type="button" className="personalizacao-item" data-tipo={tipo} data-item={item.id} data-raridade={item.raridade} data-liberada={disponivel} aria-describedby={`${id}-${item.tipo}-${item.id}`} aria-pressed={selecionada} data-provando={prova===tipo+item.id||undefined} disabled={disabled||(pessoal&&!disponivel)} onClick={()=>{if(!disponivel){aoProvar(prova===tipo+item.id?null:item);return;}aoProvar(null);aoMudar({...valor,[tipo]:item.id});}} aria-label={`${item.nome}${selecionada?', equipada':''}${!disponivel?pessoal?', bloqueada':', bloqueada, toque para provar':''}`}>
    <Amostra item={item} banner={banner} nome={valor.nome}><i/>{selecionada?<Check size={18}/>:!disponivel?<LockKeyhole size={16}/>:null}</Amostra>
    <span className="personalizacao-item-info"><span className="personalizacao-raridade">{nomesRaridades[item.raridade]}</span><strong>{item.nome}</strong><span id={`${id}-${item.tipo}-${item.id}`}>{pessoal&&!banner?'Envie em Imagens':disponivel?selecionada?'Equipada':'':item.nivel?`Nível ${item.nivel}`:item.descricao.replace(/^Desbloqueie |\.$/g,'')}</span></span>
   </button>;
  })}</div>
 </div>;
}
