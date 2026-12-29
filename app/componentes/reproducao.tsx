'use client';

import { usePlayerExterno } from '@/lib/som';
import { useEffect, useRef, useState } from 'react';
import Player from './player';
import {useAtividadeVideo} from './atividade-video';
import ComentariosEpisodio from './comentarios-episodio';
import PlayerYoutube from './player-youtube';
import PlayerExterno from './player-externo';
import { idYoutube } from '@/lib/youtube';
import { rotularQualidades, type EscolhaQualidade } from '@/lib/qualidades';
import EscolherServidor, { TrocarServidor } from './escolher-servidor';
import Modulo from './modulo';
import ProblemaVideo from './problema-video';

type Fonte = {id:string;nome:string;tipo:'direto'|'drive'|'incorporado';url:string;ordem:number;ativo:boolean};
type Episodio = {id:string;titulo:string;videoUrl:string;poster:string;numero:number;fontes?:Fonte[]};
type Props = {tituloId:string;episodioId:string;idioma:string;usuario:Record<string,unknown>|null;
 progresso:{tituloId:string;segundos:number}[];navegar:(pagina:string,parametros?:Record<string,string>)=>void};

export default function Reproducao({tituloId,episodioId,idioma,usuario,progresso,navegar}:Props) {
 const [episodios,setEpisodios]=useState<Episodio[]>([]);
 const [posicoes,setPosicoes]=useState<Record<string,number>>({});
 const prontos=useRef(''),listaRef=useRef<Episodio[]>([]);
 const chavePosicao=String(usuario?.id||'anonimo')+':'+episodioId;
 const posicoesLocais=useRef(new Set<string>());
 const [escolha,setEscolha]=useState(''),[servidor,setServidor]=useState<number|null>(null);const [incorporado,setIncorporado]=useState('');const [trocou,setTrocou]=useState('');
 const [erro,setErro]=useState('');const [carregando,setCarregando]=useState(true);const [tentativa,setTentativa]=useState(0);
 const [vistos,setVistos]=useState<string[]>([]),[versaoVisto,setVersaoVisto]=useState(0);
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
 const fontes=atual?.fontes?.filter(item=>item.ativo)|| (atual?.videoUrl?[{id:'principal',nome:'Servidor principal',tipo:'direto' as const,url:atual.videoUrl,ordem:1,ativo:true}]:[]);
 const fonte=fontes.find(item=>item.id===escolha)||fontes[servidor??0]||fontes[0],escolhendo=fontes.length>1&&servidor===null,youtube=idYoutube(fonte?.url);
 useAtividadeVideo(String(usuario?.id||''),atual?.id,!!atual&&!erro&&!carregando&&!escolhendo&&(!!youtube||fonte?.tipo==='direto'||incorporado===fonte?.id));
 usePlayerExterno(!!fonte&&!escolhendo&&incorporado===fonte.id);
 const proximo=episodios[episodios.findIndex(item=>item.id===episodioId)+1];
 const qualidades:EscolhaQualidade={opcoes:rotularQualidades(fontes),atual:fonte?.id||'',escolher:id=>{if(id===fonte?.id&&!escolhendo)return;setEscolha(id);setServidor(Math.max(0,fontes.findIndex(f=>f.id===id)));setTrocou(id);setIncorporado(fontes.find(f=>f.id===id)?.tipo==='direto'?'':id);}};
 const contexto={id:episodioId,logado:!!usuario,admin:usuario?.papel==='administrador',abrir:(id:string)=>navegar('player',{id:tituloId,episodio:id}),aoVer:()=>setVersaoVisto(v=>v+1),lista:episodios.map(e=>({id:e.id,numero:e.numero,titulo:e.titulo,poster:e.poster,visto:vistos.includes(e.id)}))};
 async function salvar(segundos:number){
  posicoesLocais.current.add(chavePosicao);
  setPosicoes(anteriores=>({...anteriores,[chavePosicao]:segundos}));
  if(!usuario)return;
  try{
   const resposta=await fetch('/api/yokira',{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,
    body:JSON.stringify({acao:'progresso-episodio',tituloId,episodioId,segundos})});
   if(!resposta.ok&&!avisoRef.current){avisoRef.current=true;setErroProgresso('Não foi possível salvar sua posição. A reprodução continua disponível.');}
  }catch{if(!avisoRef.current){avisoRef.current=true;setErroProgresso('Sem conexão para salvar sua posição.');}}
 }
 return <section className="player-page"><div className="page-heading"><div><span className="eyebrow">YOKIRA PLAYER</span><h1>{atual?.titulo||'Reprodução'}</h1></div><button className="button" onClick={()=>navegar('titulo',{id:tituloId})}>Voltar ao título</button></div>
  <div data-palco>{carregando?<p role="status" className="palco-espera">Carregando episódio…</p>:erro?<div className="empty-state" role="alert"><h2>{erro}</h2><button className="button" onClick={()=>setTentativa(valor=>valor+1)}>Tentar novamente</button></div>:atual&&(escolhendo?<EscolherServidor fontes={fontes} poster={atual.poster} titulo={atual.titulo} escolher={qualidades.escolher}/>:youtube&&fonte?<PlayerYoutube key={episodioId+fonte.id} id={youtube} titulo={atual.titulo} poster={atual.poster} qualidades={qualidades} continuar={trocou===fonte.id}
    inicio={posicoes[chavePosicao]??progresso.find(item=>item.tituloId===`episodio:${episodioId}`)?.segundos??0} onProgresso={segundos=>void salvar(segundos)} episodio={contexto}/>:fonte?.tipo==='direto'?<Player key={episodioId+fonte.id} url={fonte.url} titulo={atual.titulo} poster={atual.poster} idioma={idioma} qualidades={qualidades} continuar={trocou===fonte.id}
    inicio={posicoes[chavePosicao]??progresso.find(item=>item.tituloId===`episodio:${episodioId}`)?.segundos??0} onProgresso={segundos=>void salvar(segundos)}
    episodio={contexto}/>:fonte&&<PlayerExterno key={episodioId+fonte.id} url={fonte.url} titulo={atual.titulo} poster={atual.poster} qualidades={qualidades} direto={trocou===fonte.id} aoAbrir={()=>setIncorporado(fonte.id)}/>)}</div>
  {!carregando&&!erro&&atual&&<>
   <ProblemaVideo key={'p'+episodioId} episodioId={episodioId} servidor={Math.max(0,fontes.findIndex(f=>f.id===fonte?.id))+1} logado={!!usuario} entrar={()=>navegar('perfil')}/>
   {!escolhendo&&fontes.length>1&&<TrocarServidor fontes={fontes} atual={fonte.id} escolher={qualidades.escolher}/>}
   {erroProgresso&&<p role="status">{erroProgresso}</p>}
   {(!usuario||proximo)&&<div className="player-description">{!usuario&&<p>Entre para guardar onde você parou.</p>}{proximo&&<button className="button" onClick={()=>navegar('player',{id:tituloId,episodio:proximo.id})}>Próximo: {proximo.titulo}</button>}</div>}
   <Modulo area="comunidade" compacto><ComentariosEpisodio key={episodioId} episodioId={episodioId} usuarioId={String(usuario?.id||'')} moderador={['moderador','administrador'].includes(String(usuario?.papel))} versao={versaoVisto} navegar={navegar}/></Modulo>
  </>}
 </section>;
}
