'use client';

import { proximoEpisodio } from '@/lib/fillers';
import { usePulaFiller } from '@/lib/usar-filler';
import {editaVideos} from '@/lib/areas-equipe';
import { usePlayerExterno } from '@/lib/som';
import { useEffect, useRef, useState } from 'react';
import Player from './player';
import type { Titulo } from './catalogo';
import { TrailerReserva } from './ficha-extras';
import {useAtividadeVideo} from './atividade-video';
import ComentariosEpisodio from './comentarios-episodio';
import PlayerYoutube from './player-youtube';
import PlayerExterno from './player-externo';
import { idYoutube } from '@/lib/youtube';
import { rotularQualidades, type EscolhaQualidade } from '@/lib/qualidades';
import EscolherServidor, { TrocarServidor } from './escolher-servidor';
import Modulo from './modulo';
import ProblemaVideo from './problema-video';
import AcoesEpisodio from './acoes-episodio';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import { guardarFonte, guardarParei, lerFonte, lerParei } from '@/lib/parei';
import { requisicaoSocial } from '@/lib/social-cliente';

type Fonte = {id:string;nome:string;tipo:'direto'|'drive'|'incorporado';url:string;ordem:number;ativo:boolean;audio?:'dublado'|'legendado'|''};
type Episodio = {id:string;titulo:string;videoUrl:string;poster:string;numero:number;filler?:true;sinopse?:string;duracao?:number;fontes?:Fonte[]};
type Props = {anime?:Titulo;tituloId:string;episodioId:string;idioma:string;usuario:Record<string,unknown>|null;
 progresso:{tituloId:string;segundos:number}[];navegar:(pagina:string,parametros?:Record<string,string>)=>void};

/** Duas linhas; um toque mostra o resto. */
function Sinopse({texto}:{texto:string}){const [aberta,setAberta]=useState(false);return <button type="button" className="ep-sinopse" aria-expanded={aberta} onClick={()=>setAberta(!aberta)}><span>{texto}</span></button>;}
export default function Reproducao({anime,tituloId,episodioId,idioma,usuario,progresso,navegar}:Props) {
 const [episodios,setEpisodios]=useState<Episodio[]>([]);
 const [posicoes,setPosicoes]=useState<Record<string,number>>({});
 const prontos=useRef(''),listaRef=useRef<Episodio[]>([]);
 const chavePosicao=String(usuario?.id||'anonimo')+':'+episodioId;
 const posicoesLocais=useRef(new Set<string>());
 const [escolha,setEscolha]=useState(''),[servidor,setServidor]=useState<number|null>(null);const [incorporado,setIncorporado]=useState('');const [trocou,setTrocou]=useState('');
 const [erro,setErro]=useState('');const [carregando,setCarregando]=useState(true);const [tentativa,setTentativa]=useState(0);
 const [vistos,setVistos]=useState<string[]>([]),[versaoVisto,setVersaoVisto]=useState(0);
 const [preferida]=useState(lerFonte),[audioEscolhido,setAudioEscolhido]=useState(preferida.audio),[remontagem,setRemontagem]=useState(0);
 const quedas=useRef(new Map<string,number>()),espera=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 useEffect(()=>()=>clearTimeout(espera.current),[episodioId]);
 const [erroProgresso,setErroProgresso]=useState('');const avisoRef=useRef(false);
 useEffect(()=>{
  const controle=new AbortController();
  async function carregar(){
   setErro('');
   // A lista do anime já veio inteira: trocar de episódio não pede de novo nem fecha a tela cheia.
   if(prontos.current===tituloId+':'+tentativa&&listaRef.current.some(item=>item.id===episodioId)){setCarregando(false);return;}
   setCarregando(true);
   try{
    const resposta=await fetch('/api/yokira?acao=episodios&tituloId='+encodeURIComponent(tituloId),{signal:controle.signal,cache:'no-store'});
    const dados=await resposta.json() as {episodios?:Episodio[];erro?:string};
    if(!resposta.ok)throw new Error(dados.erro||'Não foi possível carregar o episódio.');
    if(!dados.episodios?.some(item=>item.id===episodioId))throw new Error('Este episódio está indisponível.');
    prontos.current=tituloId+':'+tentativa;listaRef.current=dados.episodios;setEpisodios(dados.episodios);
   }catch(falha){if(!controle.signal.aborted)setErro(falha instanceof Error?falha.message:'Não foi possível carregar o episódio.');}
   finally{if(!controle.signal.aborted)setCarregando(false);}
  }
  void carregar();return()=>controle.abort();
 },[tituloId,episodioId,tentativa]);
 useEffect(()=>{
  if(!usuario?.id)return;
  const controle=new AbortController();
  void fetch('/api/yokira?acao=progresso-episodio&episodioId='+encodeURIComponent(episodioId),{signal:controle.signal,cache:'no-store'})
   .then(async resposta=>{if(!resposta.ok)throw new Error();return resposta.json() as Promise<{segundos:number}>;})
   .then(dados=>{if(!controle.signal.aborted&&!posicoesLocais.current.has(chavePosicao))setPosicoes(anteriores=>({...anteriores,[chavePosicao]:dados.segundos}));})
   .catch(()=>{if(!controle.signal.aborted)setErroProgresso('Não foi possível carregar sua posição salva.');});
  return()=>controle.abort();
 },[episodioId,usuario?.id,chavePosicao]);
 useEffect(()=>{
  if(!usuario?.id)return;const controle=new AbortController();
  void fetch('/api/yokira?acao=episodio-extras&episodioId='+encodeURIComponent(episodioId),{signal:controle.signal}).then(async r=>{if(r.ok)setVistos((await r.json() as {meus:string[]}).meus);}).catch(()=>{});
  return()=>controle.abort();
 },[episodioId,usuario?.id,versaoVisto]);
 const atual=episodios.find(item=>item.id===episodioId);
 const todas=atual?.fontes?.filter(item=>item.ativo)|| (atual?.videoUrl?[{id:'principal',nome:'Servidor principal',tipo:'direto' as const,url:atual.videoUrl,ordem:1,ativo:true}]:[]);
 const audios=[...new Set(todas.map(f=>f.audio).filter(Boolean))],audio=audios.length>1?(audioEscolhido||'legendado'):'';
 const fontes=audio?todas.filter(f=>!f.audio||f.audio===audio):todas;
 const fonte=fontes.find(item=>item.id===escolha)||fontes[servidor??0]||fontes[0],escolhendo=fontes.length>1&&servidor===null,youtube=idYoutube(fonte?.url);
 useAtividadeVideo(String(usuario?.id||''),atual?.id,!!atual&&!erro&&!carregando&&!escolhendo&&(!!youtube||fonte?.tipo==='direto'||incorporado===fonte?.id));
 usePlayerExterno(!!fonte&&!escolhendo&&incorporado===fonte.id);
 const indice=episodios.findIndex(item=>item.id===episodioId),semFiller=usePulaFiller(),proximo=proximoEpisodio(episodios,indice,semFiller);
 async function marcarFiller(filler:boolean){try{await requisicaoSocial(null,{acao:'episodio-filler',episodioId,filler});setEpisodios(l=>l.map(e=>e.id===episodioId?{...e,filler:filler?true as const:undefined}:e));avisarPortal(filler?'Marcado como filler.':'Não é mais filler.');}catch(e){avisarPortal(mensagemErro(e));}}
 const qualidades:EscolhaQualidade={opcoes:rotularQualidades(fontes),atual:fonte?.id||'',escolher:id=>{if(id===fonte?.id&&!escolhendo)return;const n=Math.max(0,fontes.findIndex(f=>f.id===id));setEscolha(id);setServidor(n);guardarFonte({servidor:n});setTrocou(id);setIncorporado(fontes.find(f=>f.id===id)?.tipo==='direto'?'':id);}};
 const contexto={id:episodioId,logado:!!usuario,admin:editaVideos(usuario as Parameters<typeof editaVideos>[0]),abrir:(id:string)=>navegar('player',{id:tituloId,episodio:id}),aoVer:()=>setVersaoVisto(v=>v+1),marcarFiller:(filler:boolean)=>void marcarFiller(filler),lista:episodios.map(e=>({id:e.id,numero:e.numero,titulo:e.titulo,poster:e.poster,filler:e.filler,visto:vistos.includes(e.id)}))};
 async function salvar(segundos:number){
  posicoesLocais.current.add(chavePosicao);
  setPosicoes(anteriores=>({...anteriores,[chavePosicao]:segundos}));
  if(!usuario){guardarParei(episodioId,segundos);return;}
  try{
   const resposta=await fetch('/api/yokira',{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,
    body:JSON.stringify({acao:'progresso-episodio',tituloId,episodioId,segundos})});
   if(!resposta.ok&&!avisoRef.current){avisoRef.current=true;setErroProgresso('Não foi possível salvar sua posição. A reprodução continua disponível.');}
  }catch{if(!avisoRef.current){avisoRef.current=true;setErroProgresso('Sem conexão para salvar sua posição.');}}
 }
 const trocarAudio=(a:'dublado'|'legendado')=>{
  if(a===audio)return;setAudioEscolhido(a);guardarFonte({audio:a});
  // Já estava assistindo: segue do mesmo ponto no outro áudio.
  if(!escolhendo){const outra=todas.filter(f=>!f.audio||f.audio===a)[0];if(outra){setEscolha(outra.id);setServidor(0);setTrocou(outra.id);setIncorporado(outra.tipo==='direto'?'':outra.id);}}
 };
 /** Primeiro tenta o mesmo servidor de novo; se cair outra vez, passa ao próximo no mesmo ponto. */
 const aoFalhar=(segundos:number,jaTocava:boolean)=>{
  if(!fonte)return;const tocava=jaTocava||trocou===fonte.id;const ch=(id:string)=>episodioId+id,n=(quedas.current.get(ch(fonte.id))||0)+1;quedas.current.set(ch(fonte.id),n);
  if(segundos>0)setPosicoes(a=>({...a,[chavePosicao]:segundos}));clearTimeout(espera.current);
  if(n===1){espera.current=setTimeout(()=>{if(tocava)setTrocou(fonte.id);setRemontagem(r=>r+1);},1200);return;}
  const outra=fontes.find(f=>f.id!==fonte.id&&(quedas.current.get(ch(f.id))||0)<2);if(!outra)return;
  avisarPortal(`Esse servidor caiu. Seguindo no Servidor ${fontes.indexOf(outra)+1}.`);
  espera.current=setTimeout(()=>{const i=fontes.indexOf(outra);setEscolha(outra.id);setServidor(i);if(tocava)setTrocou(outra.id);setIncorporado(outra.tipo==='direto'||!tocava?'':outra.id);},600);
 };
 async function vistoSozinho(){if(vistos.includes(episodioId))return;try{await requisicaoSocial(null,{acao:'episodio-visto',episodioId,visto:true});setVersaoVisto(v=>v+1);}catch{/* Dá para marcar no botão. */}}
 const tituloEp=atual?(episodios.length>1?`${atual.numero}. ${atual.titulo}`:atual.titulo):erro?'Vídeo fora do ar':'Reprodução';
 const inicio=posicoes[chavePosicao]??(usuario?progresso.find(item=>item.tituloId===`episodio:${episodioId}`)?.segundos:atual&&lerParei(episodioId))??0;
 const comum=atual&&fonte&&{titulo:tituloEp,poster:atual.poster,qualidades,continuar:trocou===fonte.id,inicio,onProgresso:(segundos:number)=>void salvar(segundos),episodio:contexto,aoFalhar};
 const chave=episodioId+fonte?.id+remontagem;
 return <section className="player-page"><div className="page-heading"><div className="ep-titulo">{anime&&<button type="button" className="ep-anime" onClick={()=>navegar('titulo',{id:tituloId})}>{anime.nome}</button>}<h1>{tituloEp}</h1></div></div>
  <div data-palco>{carregando?<p role="status" className="palco-espera">Carregando episódio…</p>:erro?<div className="palco-reserva"><TrailerReserva titulo={anime} aviso={erro==='Este episódio está indisponível.'?erro:'O vídeo não respondeu agora.'} tentar={()=>setTentativa(valor=>valor+1)}/></div>:atual&&(escolhendo?<EscolherServidor fontes={fontes} poster={atual.poster} titulo={atual.titulo} escolher={qualidades.escolher} ultimo={preferida.servidor}/>:youtube&&comum?<PlayerYoutube key={chave} id={youtube} {...comum}/>:fonte?.tipo==='direto'&&comum?<Player key={chave} url={fonte.url} idioma={idioma} {...comum}/>:fonte&&<PlayerExterno key={chave} url={fonte.url} titulo={tituloEp} poster={atual.poster} qualidades={qualidades} direto={trocou===fonte.id} aoAbrir={()=>setIncorporado(fonte.id)} minutos={usuario?atual.duracao:0} aoTerminar={()=>void vistoSozinho()}/>)}</div>
  {!carregando&&!erro&&atual&&<>
   {audios.length>1&&<div className="ep-audio" role="group" aria-label="Áudio">{(['legendado','dublado'] as const).map(a=><button key={a} type="button" aria-pressed={audio===a} onClick={()=>trocarAudio(a)}>{a==='dublado'?'Dublado':'Legendado'}</button>)}</div>}
   {!escolhendo&&fontes.length>1&&<TrocarServidor fontes={fontes} atual={fonte.id} escolher={qualidades.escolher}/>}
   <AcoesEpisodio key={'a'+episodioId} tituloId={tituloId} episodio={atual} anterior={episodios[indice-1]} proximo={proximo} visto={vistos.includes(episodioId)} faltam={!!usuario&&indice>0&&episodios.slice(0,indice+1).some(e=>!vistos.includes(e.id))} aoMudar={()=>setVersaoVisto(v=>v+1)} navegar={navegar} extra={<ProblemaVideo key={'p'+episodioId} episodioId={episodioId} servidor={Math.max(0,todas.findIndex(f=>f.id===fonte?.id))+1} logado={!!usuario} entrar={()=>navegar('perfil')}/>}/>
   {erroProgresso&&<p role="status">{erroProgresso}</p>}
   {(atual.sinopse||anime?.sinopse)&&<Sinopse key={'s'+episodioId} texto={atual.sinopse||anime!.sinopse}/>}
   {!usuario&&<p className="ep-guardado">Seu ponto fica salvo neste aparelho. <button type="button" onClick={()=>navegar('perfil')}>Entre</button> para continuar em qualquer lugar.</p>}
   <Modulo area="comunidade" compacto><ComentariosEpisodio key={episodioId} episodioId={episodioId} usuarioId={String(usuario?.id||'')} moderador={['moderador','administrador'].includes(String(usuario?.papel))} versao={versaoVisto} navegar={navegar}/></Modulo>
  </>}
 </section>;
}
