'use client';
import {useId,useState,type CSSProperties} from 'react';
import {Check,LockKeyhole,Sparkles} from 'lucide-react';
import {nomesRaridades} from '@/lib/conquistas';
import {type ItemInventarioPerfil,type TipoRecompensaPerfil,type VisualPerfil} from '@/lib/personalizacao-perfil';
import {useMovimentoVisivel} from './movimento-visivel';
import {MolduraPerfil} from './moldura-perfil';
import {abrirPlanos} from '@/lib/planos';
import {NomeVivo} from './nome-vivo';
import {BordaCapa} from './borda-capa';
import './personalizacao-perfil.css';

type Props={valor:VisualPerfil;inventario:ItemInventarioPerfil[];banner?:string;disabled?:boolean;aoMudar:(visual:VisualPerfil)=>void};
const categorias=[['capa','Capas'],['borda','Bordas'],['moldura','Foto'],['aura','Auras'],['tema','Temas'],['nome','Nome'],['chat','Chat']] as const;
export default function PersonalizacaoPerfil({valor,inventario,banner,disabled=false,aoMudar}:Props){
 const id=useId();
 const [tipo,setTipo]=useState<TipoRecompensaPerfil>('capa');
 const {referencia,ativo}=useMovimentoVisivel<HTMLDivElement>();
 const itens=inventario.filter(item=>item.tipo===tipo);
 return <div ref={referencia} className="personalizacao-perfil" data-animado={ativo}>
  <div className="personalizacao-abas" role="group" aria-label="Tipo de recompensa">{categorias.map(([id,nome])=><button key={id} type="button" aria-pressed={tipo===id} onClick={()=>setTipo(id)}>{nome}<span>{inventario.filter(item=>item.tipo===id&&item.liberada).length}/{inventario.filter(item=>item.tipo===id).length}</span></button>)}</div>
  <div className="personalizacao-grade">{itens.map(item=>{
   const pessoal=item.id==='pessoal',disponivel=pessoal?!!banner:item.liberada,selecionada=valor[tipo]===item.id;
   return <button key={item.id} type="button" className="personalizacao-item" data-tipo={tipo} data-item={item.id} data-raridade={item.raridade} data-liberada={disponivel} aria-describedby={`${id}-${item.tipo}-${item.id}`} aria-pressed={selecionada} disabled={disabled||(!disponivel&&!item.yokira&&!item.apoiador)} onClick={()=>!disponivel?abrirPlanos():aoMudar({...valor,[tipo]:item.id})} aria-label={`${item.nome}${selecionada?', equipada':''}${!disponivel?', bloqueada':''}`}>
    <span className="personalizacao-amostra" aria-hidden="true">{item.imagem||pessoal&&banner?<img src={pessoal?banner:item.imagem} alt="" loading="lazy"/>:tipo==='moldura'?<MolduraPerfil id={item.id}/>:tipo==='borda'?<BordaCapa id={item.id} canto={26}/>:tipo==='nome'?<span className="personalizacao-nome"><NomeVivo nome="Yōkira" efeito={item.id}/></span>:tipo==='chat'?<span className="personalizacao-chat"><b><NomeVivo nome="Você" efeito={item.id==='discreto'?'simples':valor.nome&&valor.nome!=='simples'?valor.nome:'veneno'} compacto/>{item.id==='emblema'&&<Sparkles size={13}/>}</b>{item.id==='frase'&&<em>Sua frase aqui</em>}<i/>{item.id==='balao'&&<BordaCapa id="yokira" canto={22}/>}</span>:<span className={`personalizacao-amostra-${tipo}`} style={item.cores?{background:`linear-gradient(135deg,${item.cores[0]},${item.cores[1]})`}:undefined}/>}<i/>{selecionada?<Check size={18}/>:!disponivel?<LockKeyhole size={16}/>:null}</span>
    <span className="personalizacao-item-info"><span className="personalizacao-raridade">{nomesRaridades[item.raridade]}</span><strong>{item.nome}</strong><span id={`${id}-${item.tipo}-${item.id}`}>{pessoal&&!banner?'Envie em Imagens':disponivel?selecionada?'Equipada':'':item.nivel?`Nível ${item.nivel}`:item.descricao.replace(/^Desbloqueie |\.$/g,'')}</span></span>
   </button>;
  })}</div>
 </div>;
}
