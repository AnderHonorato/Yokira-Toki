'use client';
import {useState,type CSSProperties,type ReactNode} from 'react';
import {LockKeyhole,ShieldCheck} from 'lucide-react';
import type {PerfilSocial} from '@/lib/social';
import {AnelNivel} from './moldura-perfil';
import {BordaCapa} from './borda-capa';
import {SeloApoiador} from './selo-apoiador';
import {NomeVivo} from './nome-vivo';
import {FrasePerfil} from './frase-perfil';
import {abrirEmblema} from '@/lib/emblemas';
import {coresTema,recompensaPerfil,visualDoPerfil} from '@/lib/personalizacao-perfil';
import {AvatarComunidade,AtividadeComunidade} from './cartao-perfil';
import {EmblemaNivel,NomeNivel,perfilNivel} from './emblema-nivel';
import {useMovimentoVisivel} from './movimento-visivel';
import './perfil-vitrine.css';
import { local } from '@/lib/local';

export type PropsPerfilVitrine={perfil:PerfilSocial;proprio?:boolean;acoes?:ReactNode;previa?:boolean};
/** A mesma vitrine representa o perfil próprio, sua prévia e a visita autorizada. */
export default function PerfilVitrine({perfil,acoes,proprio=false,previa=false}:PropsPerfilVitrine){
 const visual=visualDoPerfil(perfil),{referencia,ativo}=useMovimentoVisivel<HTMLElement>();
 const [falhou,setFalhou]=useState('');
 const imagem=visual.capa==='pessoal'?perfil.banner:recompensaPerfil('capa',visual.capa)?.imagem;
 const xp=Math.max(0,Number(perfil.xp)||0),nivel=Math.max(1,Number(perfil.nivel)||Math.floor(xp/100)+1),faixa=perfilNivel(nivel);
 const estilo=coresTema(visual.tema)||{'--perfil-cor':faixa.cor,'--perfil-apoio':faixa.apoio} as CSSProperties;
 return <section ref={referencia} className="perfil-vitrine" aria-label={previa?'Prévia do perfil':`Perfil de ${perfil.nome}`} style={estilo}
  data-veneno={visual.borda==='yokira'||undefined} data-capa={visual.capa} data-tema={visual.tema} data-aura={visual.aura} data-animado={ativo}>
  <div className="perfil-vitrine-quadro" data-borda={visual.borda==='yokira'?'nenhuma':visual.borda} aria-hidden="true"><div className="perfil-vitrine-capa" data-imagem={!!imagem&&falhou!==imagem}>
   {imagem&&falhou!==imagem&&<img src={imagem} alt="" decoding="async" onError={()=>setFalhou(imagem)}/>}
   {!(imagem&&falhou!==imagem)&&<><span className="perfil-vitrine-grade"/><span className="perfil-vitrine-aurora"/></>}
   <span className="perfil-vitrine-particulas">{Array.from({length:12},(_,i)=><i key={i} style={{'--x':`${(i*31+8)%100}%`,'--y':`${(i*17+13)%85}%`,'--atraso':`${i*-.8}s`,'--duracao':`${5+i%4}s`} as CSSProperties}/>)}</span>
  </div>{visual.borda!=='yokira'&&<BordaCapa id={visual.borda}/>}</div>
  <div className="perfil-vitrine-faixa">{previa&&<span>Prévia</span>}<span>{perfil.publico?<ShieldCheck size={13} aria-hidden="true"/>:<LockKeyhole size={13} aria-hidden="true"/>}{perfil.publico?'Público':'Privado'}</span></div>
  <div className="perfil-vitrine-corpo">
   <div className="perfil-vitrine-identidade">
    <div className="perfil-vitrine-anel"><AnelNivel moldura={visual.moldura} nivel={nivel} progresso={xp%100} tamanho={112} premium={perfil.plano==='yokira'} balao animado={ativo}><AvatarComunidade nome={perfil.nome} avatar={perfil.avatar}/></AnelNivel></div>
    <div className="perfil-vitrine-nome"><span className="perfil-vitrine-handle">@{perfil.handle}</span><h1><NomeVivo nome={perfil.nome} efeito={visual.nome}/>{perfil.plano==='apoio'&&<SeloApoiador tamanho={26}/>}</h1>{perfil.frase&&<FrasePerfil texto={perfil.frase}/>}</div>
    <button type="button" className="perfil-vitrine-nivel" aria-label={`Ver emblema do nível ${nivel}`} onClick={()=>abrirEmblema({tipo:'nivel',nivel,dono:proprio||perfil.relacao==='proprio'})}><EmblemaNivel nivel={nivel} tamanho={92}/><strong><NomeNivel nivel={nivel}/></strong></button>
    {acoes&&<div className="perfil-vitrine-acoes">{acoes}</div>}
   </div>
   <div className="perfil-vitrine-detalhes">
    <div className="perfil-vitrine-biografia" translate="no">{perfil.bio&&<p>{perfil.bio}</p>}<span>Na comunidade desde {new Date(perfil.criadoEm).toLocaleDateString(local(),{month:'long',year:'numeric'})}</span>{!perfil.publico&&<small>Visível para você e suas amizades aceitas.</small>}</div>

   </div>
   {perfil.atividade&&<div className="perfil-vitrine-atividade"><AtividadeComunidade atividade={perfil.atividade}/></div>}
  </div>
  {visual.borda==='yokira'&&<BordaCapa id="yokira" canto={64}/>}
 </section>;
}
