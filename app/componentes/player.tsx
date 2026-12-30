'use client';
import { mudarPulaFiller, proximoEpisodio } from '@/lib/fillers';
import { usePulaFiller } from '@/lib/usar-filler';
import { setaNoPlayer } from '@/lib/controle-tv';
import { emTelaCheia, ligarComando, palcoDe, seguirPara, vezDe } from '@/lib/palco';
import {useCallback,useEffect,useId,useRef,useState,type CSSProperties,type KeyboardEvent,type PointerEvent} from 'react';
import type Hls from 'hls.js';
import {ArrowLeft,Captions,Cast,Check,ChevronRight,FastForward,ListVideo,Lock,LockOpen,Maximize,Minimize,Moon,Pause,PictureInPicture2,Play,RotateCcw,RotateCw,Settings,SkipForward,Volume1,Volume2,VolumeX,X} from 'lucide-react';
import LinhaQuente from './linha-quente';
import {PreviaVideo} from './previa-video';
import {paraVtt,tempo} from '@/lib/tempo-video';
import {FAIXAS_VAZIAS,guardarMarcas,nivelPara,useCalor,usePausarSozinho,usePreferenciasPlayer,type LegendaPronta,legendaDoAnime,lembrarLegenda} from './player-calor';
import './player-extra.css';
import {usePlayerSala} from './player-sala';
import type {SincronizacaoPlayer} from '../../lib/salas';
import {avisarPortal} from '@/lib/favoritos';
import Modulo from './modulo';
import type {EscolhaQualidade} from '@/lib/qualidades';
type NivelHls={height:number;bitrate:number};
type Falha='midia'|'hls'|'inicio'|'tela'|null;
type VideoIos=HTMLVideoElement & {webkitEnterFullscreen?:()=>void};
function Opcao({nome,marcada,agir}:{nome:string;marcada:boolean;agir:()=>void}){return <button type="button" aria-pressed={marcada} onClick={agir}><Check size={16} style={{opacity:marcada?1:0}}/><span>{nome}</span></button>;}
export type EpisodioPlayer={id:string;numero:number;titulo:string;poster:string;visto?:boolean;filler?:boolean};
/** Só na página do episódio: fila, linha quente, marcas de abertura e envio do que foi visto. */
export type ContextoEpisodio={id:string;lista:EpisodioPlayer[];abrir:(id:string)=>void;logado:boolean;admin:boolean;aoVer?:()=>void;marcarFiller?:(filler:boolean)=>void};
type Props={url:string;titulo:string;poster?:string;onProgresso?:(segundos:number)=>void;inicio?:number;idioma?:string;sincronizacao?:SincronizacaoPlayer;episodio?:ContextoEpisodio;qualidades?:EscolhaQualidade;continuar?:boolean;aoFalhar?:(segundos:number,tocava:boolean)=>void};
type Painel='menu'|'mais'|'velocidade'|'qualidade'|'legendas'|'sono'|'marcas'|'episodios'|null;
const VELOCIDADES=[.5,.75,1,1.25,1.5,1.75,2],SONO=[0,15,30,45,60];
const ESPERA_PROXIMO=10;
export default function Player({url,titulo,poster,onProgresso,inicio=0,idioma='pt',sincronizacao,episodio,qualidades,continuar=false,aoFalhar}:Props){
 const video=useRef<HTMLVideoElement>(null);
 const sala=usePlayerSala(video,sincronizacao,url);
 const box=useRef<HTMLDivElement>(null);
 const hls=useRef<Hls|null>(null);
 const progressoRef=useRef(onProgresso);
 const ultimoSalvo=useRef(-1);
 const interagiu=useRef(false),continuou=useRef(false);
 const ajudaId=useId();
 const [playing,setPlaying]=useState(false);
 const [time,setTime]=useState(0);
 const [duration,setDuration]=useState(0);
 const [volume,setVolume]=useState(1);
 const [muted,setMuted]=useState(false);
 const [falha,setFalha]=useState<Falha>(null);
 const [carregando,setCarregando]=useState(true);
 const [levels,setLevels]=useState<NivelHls[]>([]);
 const [quality,setQuality]=useState('-1');
 const [speed,setSpeed]=useState('1');
 const [tentativa,setTentativa]=useState(0);
 const [painel,setPainel]=useState<Painel>(null),[visivel,setVisivel]=useState(true),[travado,setTravado]=useState(false),[cheia,setCheia]=useState(false),[buffer,setBuffer]=useState(0);
 const [ponto,setPonto]=useState<number|null>(null),[salto,setSalto]=useState<{lado:-1|1;total:number;n:number}|null>(null),[turbo,setTurbo]=useState(false),[terminou,setTerminou]=useState(false);
 const [legendas,setLegendas]=useState<{id:number;nome:string}[]>([]),[legenda,setLegenda]=useState(-1),[arquivo,setArquivo]=useState('');
 const [sono,setSono]=usePausarSozinho(()=>video.current?.pause()),[legendaPronta,setLegendaPronta]=useState('');
 const [fila,setFila]=useState<number|null>(null),[dispensado,setDispensado]=useState(false),[podeTransmitir,setPodeTransmitir]=useState(false);
 const {pref,mudarPref}=usePreferenciasPlayer(),{calor,assistido,marcas,legendas:prontas,setMarcas,contar}=useCalor(episodio?.id,!!episodio?.logado,episodio?.aoVer);
 const esconder=useRef<ReturnType<typeof setTimeout>|null>(null),toque=useRef({em:0,lado:0,espera:null as ReturnType<typeof setTimeout>|null,segurar:null as ReturnType<typeof setTimeout>|null,turbo:false,antes:1}),saltoTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const indice=episodio?episodio.lista.findIndex(e=>e.id===episodio.id):-1,semFiller=usePulaFiller(),proximo=proximoEpisodio(episodio?.lista||[],indice,semFiller),atualFiller=!!episodio?.lista[indice]?.filler;
 const ehHls=/\.m3u8(?:\?|$)/i.test(url);
 const tr=(pt:string,en:string,es:string)=>idioma==='en'?en:idioma==='es'?es:pt;
 const mensagens={
  midia:tr('Este vídeo não está disponível agora. Confira sua conexão e tente novamente.','This video is unavailable right now. Check your connection and try again.','Este vídeo no está disponible. Comprueba tu conexión e inténtalo de nuevo.'),
  hls:tr('Não foi possível carregar a transmissão HLS neste navegador.','Could not load the HLS stream in this browser.','No se pudo cargar la transmisión HLS en este navegador.'),
  inicio:tr('Não foi possível iniciar o vídeo. Tente novamente.','Could not start the video. Please try again.','No se pudo iniciar el vídeo. Inténtalo de nuevo.'),
  tela:tr('A tela cheia não está disponível neste navegador.','Fullscreen is unavailable in this browser.','La pantalla completa no está disponible en este navegador.')
 };
 useEffect(()=>{progressoRef.current=onProgresso;},[onProgresso]);
 const registrar=useCallback((v:HTMLVideoElement,forcar=false)=>{
  if(!interagiu.current||v.readyState<1||!Number.isFinite(v.currentTime))return;
  const atual=Math.max(0,Math.floor(v.currentTime));
  if(atual===ultimoSalvo.current||(!forcar&&Math.abs(atual-ultimoSalvo.current)<10))return;
  ultimoSalvo.current=atual;
  progressoRef.current?.(atual);
 },[]);
 const retomar=useCallback(()=>{
  const v=video.current;
  // Identity and saved progress can arrive after metadata. Never move a viewer
  // who has already pressed play or sought the timeline.
  if(!v||v.readyState<1||interagiu.current||!Number.isFinite(inicio)||inicio<=v.currentTime)return;
  if(Number.isFinite(v.duration)&&inicio>=v.duration)return;
  // Já visto até os créditos: rever começa do início.
  if(!continuar&&v.duration>120&&inicio>=v.duration*.9)return;
  v.currentTime=Math.max(0,inicio);
  ultimoSalvo.current=Math.floor(inicio);
 },[inicio,continuar]);
 useEffect(()=>{retomar();},[retomar]);
 const altura=pref.altura||(pref.economizar?480:0),alturaRef=useRef(altura),falharRef=useRef(aoFalhar);
 useEffect(()=>{alturaRef.current=altura;falharRef.current=aoFalhar;});
 useEffect(()=>{if(falha==='midia'||falha==='hls')falharRef.current?.(Math.max(0,Math.floor(video.current?.currentTime||0),ultimoSalvo.current),interagiu.current);},[falha]);
 useEffect(()=>{
  const v=video.current;
  if(!v)return;
  let encerrado=false;
  queueMicrotask(()=>{if(!encerrado){setLevels([]);setQuality('-1');setDuration(0);setTime(0);setFalha(null);setLegendas([]);setLegenda(-1);setFila(null);setDispensado(false);setPainel(null);setPonto(null);setTerminou(false);}});
  interagiu.current=false;
  ultimoSalvo.current=-1;
  const sair=()=>registrar(v,true);
  window.addEventListener('pagehide',sair);
  const ocultar=()=>{if(document.visibilityState==='hidden')registrar(v,true);};
  document.addEventListener('visibilitychange',ocultar);
  if(ehHls){
   void import('hls.js').then(({default:Hls})=>{
    if(encerrado)return;
    if(!Hls.isSupported()){if(v.canPlayType('application/vnd.apple.mpegurl')){v.src=url;v.load();return;}setFalha('hls');setCarregando(false);return;}
    const instancia=new Hls();
    hls.current=instancia;
    instancia.on(Hls.Events.MANIFEST_PARSED,()=>{if(!encerrado){setLevels(instancia.levels);setQuality(String(nivelPara(instancia.levels,alturaRef.current)));}});
    instancia.on(Hls.Events.SUBTITLE_TRACKS_UPDATED,(_e,d)=>{if(!encerrado)setLegendas(d.subtitleTracks.map((t,i)=>({id:i,nome:t.name||t.lang||`Legenda ${i+1}`})));});
    instancia.on(Hls.Events.ERROR,(_evento,dados)=>{
     if(dados.fatal&&!encerrado){registrar(v,true);setFalha('hls');setCarregando(false);instancia.destroy();if(hls.current===instancia)hls.current=null;}
    });
    instancia.loadSource(url);
    instancia.attachMedia(v);
   }).catch(()=>{if(!encerrado){if(v.canPlayType('application/vnd.apple.mpegurl')){v.src=url;v.load();return;}setFalha('hls');setCarregando(false);}});
  }else{
   v.src=url;
   v.load();
  }
  return()=>{
   registrar(v,true);
   encerrado=true;
   window.removeEventListener('pagehide',sair);
   document.removeEventListener('visibilitychange',ocultar);
   hls.current?.destroy();
   hls.current=null;
   v.pause();
   v.removeAttribute('src');
   v.load();
  };
 },[url,ehHls,tentativa,registrar]);
 const toggle=async()=>{
  const v=video.current;if(!v)return;
  sala.ativar();if(sala.bloqueado)return;
  interagiu.current=true;
  if(!v.paused){v.pause();return;}
  try{await v.play();}catch{setFalha('inicio');setCarregando(false);}
 };
 const buscar=(segundos:number)=>{
  const v=video.current;if(!v||v.readyState<1||sala.bloqueado)return;
  sala.ativar();interagiu.current=true;
  v.currentTime=Math.max(0,Math.min(Number.isFinite(v.duration)?v.duration:segundos,segundos));
  setTime(v.currentTime);
  registrar(v,true);
 };
 const alternarSom=()=>{const v=video.current;if(v){v.muted=!v.muted;if(!v.muted&&v.volume===0)v.volume=.5;}};
 const telaCheia=async()=>{
  try{
   if(document.fullscreenElement){await document.exitFullscreen();return;}
   if(box.current?.requestFullscreen){await palcoDe(box.current)!.requestFullscreen();return;}
   const ios=video.current as VideoIos|null;
   if(ios?.webkitEnterFullscreen){ios.webkitEnterFullscreen();return;}
   setFalha('tela');
  }catch{setFalha('tela');}
 };
 useEffect(()=>{const mudou=()=>{const sim=emTelaCheia(box.current);setCheia(sim);if(sim)void (screen.orientation as unknown as {lock?:(o:string)=>Promise<void>}).lock?.('landscape').catch(()=>{});};queueMicrotask(mudou);document.addEventListener('fullscreenchange',mudou);return()=>document.removeEventListener('fullscreenchange',mudou);},[]);
 // Preferências de volume e velocidade valem para o próximo vídeo também.
 useEffect(()=>{const v=video.current;if(!v)return;v.volume=pref.volume;v.muted=pref.mudo;if(!sincronizacao)v.defaultPlaybackRate=v.playbackRate=pref.velocidade;setPodeTransmitir('remote' in v&&!ehHls);
 // eslint-disable-next-line react-hooks/exhaustive-deps -- aplicadas uma vez por vídeo; depois o próprio vídeo manda.
 },[url]);
 const mostrar=useCallback(()=>{setVisivel(true);if(esconder.current)clearTimeout(esconder.current);esconder.current=setTimeout(()=>{if(video.current&&!video.current.paused)setVisivel(false);},3000);},[]);
 useEffect(()=>()=>{if(esconder.current)clearTimeout(esconder.current);if(saltoTimer.current)clearTimeout(saltoTimer.current);},[]);
 const saltar=(lado:-1|1)=>{const v=video.current;if(!v||sala.bloqueado)return;buscar(v.currentTime+lado*10);
  setSalto(a=>({lado,total:a&&a.lado===lado?a.total+10:10,n:(a?.n||0)+1}));if(saltoTimer.current)clearTimeout(saltoTimer.current);saltoTimer.current=setTimeout(()=>setSalto(null),750);};
 const mudarVelocidade=(n:number)=>{if(video.current&&!sincronizacao){video.current.playbackRate=n;mudarPref({velocidade:n});}};
 const irProximo=()=>{if(proximo&&episodio){seguirPara(proximo.id);episodio.abrir(proximo.id);}};
 // Créditos marcados pela equipe, ou os últimos segundos do vídeo.
 const limiteFinal=marcas?.creditos??(duration>120?duration-15:null),noFim=!!proximo&&limiteFinal!==null&&time>=limiteFinal&&!dispensado;
 useEffect(()=>{if(!noFim||!pref.autoProximo){queueMicrotask(()=>setFila(null));return;}queueMicrotask(()=>setFila(ESPERA_PROXIMO));},[noFim,pref.autoProximo]);
 const contando=fila!==null&&(playing||terminou);
 const irRef=useRef(irProximo);useEffect(()=>{irRef.current=irProximo;});
 useEffect(()=>{if(!contando)return;if(fila===0){irRef.current();return;}const t=setTimeout(()=>setFila(n=>n===null?null:n-1),1000);return()=>clearTimeout(t);},[contando,fila]);
 const naAbertura=marcas?.aberturaInicio!=null&&marcas.aberturaFim!=null&&time>=marcas.aberturaInicio&&time<marcas.aberturaFim-1;
 const buscarRef=useRef(buscar);useEffect(()=>{buscarRef.current=buscar;});
 useEffect(()=>ligarComando({tempo:()=>video.current?.currentTime||0,ir:s=>{buscarRef.current(s);void video.current?.play().catch(()=>{});box.current?.scrollIntoView({block:'center',behavior:'smooth'});}}),[]);
 useEffect(()=>{if(naAbertura&&pref.pularAbertura&&playing&&!sincronizacao)buscarRef.current(marcas!.aberturaFim!);},[naAbertura,pref.pularAbertura,playing,marcas,sincronizacao]);
 const escolherLegenda=(id:number)=>{setLegenda(id);if(hls.current)hls.current.subtitleTrack=id>=100?-1:id;const v=video.current;if(v)for(const t of Array.from(v.textTracks))t.mode=(t.id==='arquivo'?id===100:id>=0&&id<100)?'showing':'disabled';};
 const usarLegenda=(texto:string)=>{const endereco=URL.createObjectURL(new Blob([paraVtt(texto)],{type:'text/vtt'}));setArquivo(a=>{if(a)URL.revokeObjectURL(a);return endereco;});setTimeout(()=>escolherLegenda(100),120);};
 async function pegarLegenda(l:LegendaPronta){try{const r=await fetch('/api/yokira?'+new URLSearchParams({acao:'legenda',id:l.id}));if(!r.ok)throw new Error();usarLegenda((await r.json() as {corpo:string}).corpo);setLegendaPronta(l.id);mudarPref({idiomaLegenda:l.nome});lembrarLegenda(l.nome);}catch{avisarPortal('Esta legenda não carregou. Tente de novo.');}}
 const pegarRef=useRef(pegarLegenda);useEffect(()=>{pegarRef.current=pegarLegenda;});
 const legendaSalva=prontas.find(l=>l.nome===legendaDoAnime(pref.idiomaLegenda));
 // Cada anime volta com a legenda que a pessoa escolheu nele.
 useEffect(()=>{if(legendaSalva&&!legendaPronta)void pegarRef.current(legendaSalva);},[legendaSalva,legendaPronta]);
 async function carregarLegenda(f:File|undefined){if(!f||f.size>2_000_000)return;usarLegenda(await f.text());setLegendaPronta('arquivo');}
 useEffect(()=>()=>{if(arquivo)URL.revokeObjectURL(arquivo);},[arquivo]);
 const pip=async()=>{const v=video.current;if(!v)return;try{if(document.pictureInPictureElement)await document.exitPictureInPicture();else await v.requestPictureInPicture();}catch{/* O navegador decide se permite. */}};
 // Controles do sistema: tela de bloqueio, fones e teclado multimídia.
 useEffect(()=>{
  if(!('mediaSession' in navigator))return;const m=navigator.mediaSession;
  m.metadata=new MediaMetadata({title:titulo,artist:'Yokira',artwork:poster?[{src:new URL(poster,location.href).href}]:[]});
  const acoes:[MediaSessionAction,(()=>void)|null][]=[['seekbackward',()=>buscarRef.current((video.current?.currentTime||0)-10)],['seekforward',()=>buscarRef.current((video.current?.currentTime||0)+10)],['nexttrack',proximo?()=>irRef.current():null]];
  for(const [a,h] of acoes)try{m.setActionHandler(a,h);}catch{/* Ação não suportada. */}
  return()=>{for(const [a] of acoes)try{m.setActionHandler(a,null);}catch{/* Ação não suportada. */}m.metadata=null;};
 },[titulo,poster,proximo]);
 /** Mouse: clique pausa. Toque: um toque mostra os controles, dois saltam 10 s e segurar acelera. */
 const aoTocar=(e:PointerEvent)=>{const t=toque.current;if(travado)return;
  if(!sincronizacao&&playing)t.segurar=setTimeout(()=>{const v=video.current;if(!v)return;t.turbo=true;t.antes=v.playbackRate;v.playbackRate=2;setTurbo(true);},450);void e;};
 const aoSoltar=(e:PointerEvent)=>{const t=toque.current;if(t.segurar)clearTimeout(t.segurar);t.segurar=null;
  if(t.turbo){t.turbo=false;setTurbo(false);if(video.current)video.current.playbackRate=t.antes;return;}
  if(e.type!=='pointerup'||e.button!==0)return;
  if(travado){mostrar();return;}if(painel){setPainel(null);return;}
  if(e.pointerType==='mouse'){void toggle();return;}
  const c=e.currentTarget.getBoundingClientRect(),x=(e.clientX-c.left)/c.width,lado=x<.38?-1:x>.62?1:0,agora=e.timeStamp;
  if(t.espera)clearTimeout(t.espera);
  if(lado&&t.lado===lado&&agora-t.em<330){t.em=agora;saltar(lado as -1|1);return;}
  t.em=agora;t.lado=lado;t.espera=setTimeout(()=>{if(visivel&&playing)setVisivel(false);else mostrar();},lado?260:0);};
 const teclado=(evento:KeyboardEvent<HTMLDivElement>)=>{
  const alvo=evento.target as HTMLElement;if(evento.ctrlKey||evento.metaKey||evento.altKey)return;mostrar();
  if(evento.key==='Escape'&&painel){evento.preventDefault();evento.stopPropagation();setPainel(null);return;}
  if(travado||alvo.closest('input,select,textarea,[contenteditable="true"]'))return;
  // No controle da TV, as setas andam entre os botões; no vídeo, para baixo chega neles.
  if(setaNoPlayer(evento,box.current,'.yp-linha button'))return;
  // Espaço e Enter num botão em foco mantêm a ação dele.
  if((evento.key===' '||evento.key==='Enter')&&alvo.closest('button'))return;
  const tecla=evento.key.toLowerCase(),v=video.current;
  const mapa:Record<string,()=>void>={' ':()=>void toggle(),k:()=>void toggle(),arrowright:()=>saltar(1),l:()=>saltar(1),arrowleft:()=>saltar(-1),j:()=>saltar(-1),m:alternarSom,f:()=>void telaCheia(),n:irProximo,p:()=>void pip(),
   arrowup:()=>{if(v){v.muted=false;v.volume=Math.min(1,v.volume+.1);}},arrowdown:()=>{if(v)v.volume=Math.max(0,v.volume-.1);},c:()=>{if(legenda>=0)escolherLegenda(-1);else if(arquivo)escolherLegenda(100);else if(prontas[0])void pegarLegenda(prontas[0]);else if(legendas[0])escolherLegenda(0);},
   mediaplaypause:()=>void toggle(),mediaplay:()=>void video.current?.play().catch(()=>{}),mediapause:()=>video.current?.pause(),mediafastforward:()=>saltar(1),mediarewind:()=>saltar(-1),mediatracknext:irProximo,...(alvo===box.current?{enter:()=>void toggle()}:{})};
  if(/^[0-9]$/.test(tecla)&&duration){evento.preventDefault();buscar(duration*Number(tecla)/10);}
  else if(Object.hasOwn(mapa,tecla)&&(!painel||!tecla.startsWith('arrow'))){evento.preventDefault();mapa[tecla]();}
 };
 const tentarNovamente=()=>{
  setFalha(null);setCarregando(true);setLevels([]);setQuality('-1');setPlaying(false);
  // Refaz a fonte do vídeo para MP4, HLS nativo e hls.js, inclusive após erro fatal.
  setTentativa(n=>n+1);
 };
 const limite=Number.isFinite(duration)?Math.max(0,duration):0,semSom=muted||volume===0;
 const legendaSom=semSom?tr('Ativar som','Unmute','Activar sonido'):tr('Silenciar','Mute','Silenciar');
 const legendaPlay=playing?tr('Pausar','Pause','Pausar'):tr('Reproduzir','Play','Reproducir');
 const erroBloqueante=falha&&falha!=='tela',aparecem=(visivel||!playing||painel!==null)&&!erroBloqueante;
 useEffect(()=>{if(hls.current&&levels.length)hls.current.currentLevel=Number(quality);},[quality,levels]);
 const arquivos=qualidades?.opcoes||[];
 const Som=semSom?VolumeX:volume<.5?Volume1:Volume2,nomeQualidade=quality==='-1'?(arquivos.length>1&&!levels.length?arquivos.find(o=>o.id===qualidades!.atual)?.nome||'Automática':'Automática'):levels[Number(quality)]?.height?`${levels[Number(quality)].height}p`:'Fixa';
 const salvarMarcas=(m:NonNullable<typeof marcas>,temporada=false)=>{setMarcas(m);return guardarMarcas(episodio!.id,m,temporada);};
 const leve=arquivos.find(o=>/^(480|360)p/.test(o.nome));
 const economizar=()=>{const sim=!pref.economizar;mudarPref({economizar:sim,altura:0});if(levels.length)setQuality(String(nivelPara(levels,sim?480:0)));else if(sim&&leve&&leve.id!==qualidades!.atual)qualidades!.escolher(leve.id);};
 const linha=(alvo:Painel,nome:string,valor:string)=><button type="button" onClick={()=>setPainel(alvo)}><span>{nome}</span><small>{valor}</small><ChevronRight size={16}/></button>;
 const chave=(nome:string,ligada:boolean,agir:()=>void)=><button type="button" role="switch" aria-checked={ligada} onClick={agir}><span>{nome}</span><i className="yp-chave"/></button>;
 const voltar=(nome:string,para:Painel='menu')=><button type="button" className="yp-voltar" onClick={()=>setPainel(para)}><ArrowLeft size={16}/><b>{nome}</b></button>;
 return <div className="player-shell">
  <div className="yokira-player player-accessible" ref={box} tabIndex={0} role="group" data-controles={aparecem} data-travado={travado} data-preencher={pref.preencher} style={{'--legenda':`${pref.legenda}%`} as CSSProperties} aria-label={`Player: ${titulo}`} aria-describedby={ajudaId} onKeyDown={teclado}
   onPointerMove={e=>{if(e.pointerType==='mouse')mostrar();}} onPointerLeave={e=>{if(e.pointerType==='mouse'&&playing&&!painel)setVisivel(false);}} onFocus={mostrar}>
   <video ref={video} poster={poster} playsInline preload="metadata" loop={pref.repetir} onPlay={()=>{interagiu.current=true;setPlaying(true);setTerminou(false);setFalha(null);mostrar();}} onPlaying={()=>setCarregando(false)} onPause={()=>{setPlaying(false);if(video.current)registrar(video.current,true);}} onWaiting={()=>setCarregando(true)} onCanPlay={()=>{setCarregando(false);if((continuar||vezDe(episodio?.id))&&!continuou.current&&!sincronizacao){continuou.current=true;setTimeout(()=>void video.current?.play().catch(()=>{}),80);}}} onLoadStart={()=>{setCarregando(true);setPlaying(false);setFalha(null);}} onError={()=>{setFalha('midia');setCarregando(false);}} onLoadedMetadata={()=>{
    const v=video.current;if(v){setDuration(v.duration);setSpeed(String(v.playbackRate));setVolume(v.volume);setMuted(v.muted);retomar();}
   }} onDurationChange={()=>{if(video.current)setDuration(video.current.duration);}} onProgress={()=>{const v=video.current;if(v?.buffered.length&&v.duration)setBuffer(v.buffered.end(v.buffered.length-1)/v.duration);}} onTimeUpdate={()=>{
    const v=video.current;if(v){setTime(v.currentTime);registrar(v);contar(v);if(dispensado&&limiteFinal!==null&&v.currentTime<limiteFinal)setDispensado(false);}
   }} onVolumeChange={()=>{const v=video.current;if(v){setVolume(v.volume);setMuted(v.muted);mudarPref({volume:v.volume,mudo:v.muted});}}} onRateChange={()=>{if(video.current)setSpeed(String(video.current.playbackRate));}} onEnded={()=>{setPlaying(false);setTerminou(true);if(video.current){registrar(video.current,true);contar(video.current,true);}}} aria-label={titulo}>
    {arquivo&&<track key={arquivo} id="arquivo" kind="subtitles" src={arquivo} label="Arquivo"/>}
   </video>
   <div className="yp-toque" onPointerDown={aoTocar} onPointerUp={aoSoltar} onPointerCancel={aoSoltar} onDoubleClick={()=>{if(matchMedia('(pointer:fine)').matches)void telaCheia();}} onContextMenu={e=>e.preventDefault()}/>
   {salto&&<span key={salto.n} className="yp-salto" data-lado={salto.lado} aria-hidden="true">{salto.lado>0?<RotateCw size={26}/>:<RotateCcw size={26}/>}<b>{salto.lado>0?'+':'−'}{salto.total}s</b></span>}
   {turbo&&<span className="yp-turbo" role="status"><FastForward size={15}/>2×</span>}
   {carregando&&!erroBloqueante&&(playing||time>0)&&<span className="yp-carregando" role="status"><span className="sr-only">{tr('Carregando vídeo…','Loading video…','Cargando vídeo…')}</span></span>}
   {erroBloqueante&&<div className="player-error" role="alert"><p>{mensagens[falha!]}</p><button className="button" onClick={tentarNovamente}>{tr('Tentar novamente','Try again','Reintentar')}</button>{arquivos.filter(o=>o.id!==qualidades!.atual).map(o=><button key={o.id} type="button" className="button" onClick={()=>qualidades!.escolher(o.id)}>{o.nome}</button>)}</div>}
   {falha==='tela'&&<div className="player-fullscreen-note" role="status">{mensagens.tela}<button onClick={()=>setFalha(null)} aria-label="Fechar aviso"><X size={16}/></button></div>}
   {travado?<button type="button" className="yp-destravar" data-visivel={visivel||!playing} onClick={()=>{setTravado(false);mostrar();}}><LockOpen size={18}/>Destravar</button>:!erroBloqueante&&<>
    <div className="yp-topo"><strong>{titulo}</strong>
     {podeTransmitir&&<button type="button" aria-label="Transmitir para a TV" title="Transmitir para a TV" onClick={()=>void video.current?.remote.prompt().catch(()=>{})}><Cast size={19}/></button>}
     <button type="button" aria-label="Travar a tela" title="Travar a tela" onClick={()=>{setTravado(true);setPainel(null);mostrar();}}><Lock size={18}/></button></div>
    <div className="yp-meio">
     <button type="button" aria-label="Voltar 10 segundos" disabled={sala.bloqueado} onClick={()=>saltar(-1)}><RotateCcw size={26}/><small>10</small></button>
     <button type="button" className="yp-play" aria-label={legendaPlay} onClick={()=>void toggle()}>{playing?<Pause size={34} fill="currentColor"/>:<Play size={34} fill="currentColor"/>}</button>
     <button type="button" aria-label="Avançar 10 segundos" disabled={sala.bloqueado} onClick={()=>saltar(1)}><RotateCw size={26}/><small>10</small></button></div>
    {naAbertura&&!pref.pularAbertura&&!sala.bloqueado&&<button type="button" className="yp-pular" onClick={()=>buscar(marcas!.aberturaFim!)}><SkipForward size={17}/>Pular abertura</button>}
    {noFim&&proximo&&<div className="yp-proximo" role="group" aria-label="Próximo episódio">{proximo.poster&&<img src={proximo.poster} alt=""/>}<div><small>{fila!==null?`Próximo em ${fila}s`:'A seguir'}</small><strong>{proximo.numero}. {proximo.titulo}</strong>
     <span><button type="button" onClick={irProximo}><Play size={14} fill="currentColor"/>Assistir</button><button type="button" onClick={()=>setDispensado(true)}>Agora não</button></span></div>{fila!==null&&<i style={{animationDuration:`${ESPERA_PROXIMO}s`,animationPlayState:contando?'running':'paused'}}/>}</div>}
    <div className="yp-base">
     <div className="yp-barra" onPointerMove={e=>{const c=e.currentTarget.getBoundingClientRect();setPonto(Math.max(0,Math.min(1,(e.clientX-c.left)/c.width)));}} onPointerLeave={()=>setPonto(null)} style={{'--p':limite?Math.min(1,time/limite):0,'--b':buffer,'--x':ponto??0} as CSSProperties}>
      <span className="yp-trilho">{marcas?.aberturaInicio!=null&&marcas.aberturaFim!=null&&limite>0&&<i style={{left:`${marcas.aberturaInicio/limite*100}%`,width:`${(marcas.aberturaFim-marcas.aberturaInicio)/limite*100}%`}}/>}</span>
      <input type="range" min="0" max={limite} value={Math.min(time,limite)} step=".1" disabled={!limite||sala.bloqueado} aria-label={tr('Progresso do vídeo','Video progress','Progreso del vídeo')} aria-valuetext={`${tempo(time)} / ${tempo(duration)}`} onChange={e=>buscar(Number(e.target.value))}/>
      {limite>0&&<span className="yp-previa" data-visivel={ponto!==null} aria-hidden="true"><PreviaVideo url={url} segundo={(ponto??0)*limite} ativo={ponto!==null}/><b>{tempo((ponto??0)*limite)}</b></span>}
     </div>
     <div className="yp-linha">
      <button type="button" onClick={()=>void toggle()} aria-label={legendaPlay} title={`${legendaPlay} (K)`}>{playing?<Pause size={20} fill="currentColor"/>:<Play size={20} fill="currentColor"/>}</button>
      {proximo&&<button type="button" onClick={irProximo} aria-label="Próximo episódio" title="Próximo episódio (N)"><SkipForward size={20}/></button>}
      <span className="yp-som"><button type="button" onClick={alternarSom} aria-label={legendaSom} title={`${legendaSom} (M)`} aria-pressed={semSom}><Som size={20}/></button>
       <input type="range" min="0" max="1" step=".05" value={muted?0:volume} aria-label="Volume" style={{'--p':muted?0:volume} as CSSProperties} onChange={e=>{const v=video.current;if(v){v.volume=Number(e.target.value);v.muted=v.volume===0;}}}/></span>
      <span className="yp-relogio">{tempo(time)} <i>/ {tempo(duration)}</i></span><span className="yp-vao"/>
      {sono>0&&<span className="yp-sono" title={`Pausa em até ${sono} min`}><Moon size={14}/>{sono}</span>}
      {episodio&&episodio.lista.length>1&&<button type="button" aria-label="Episódios" title="Episódios" aria-expanded={painel==='episodios'} onClick={()=>setPainel(p=>p==='episodios'?null:'episodios')}><ListVideo size={20}/></button>}
      <button type="button" className="yp-largo" aria-label="Legendas" title="Legendas (C)" aria-pressed={legenda>=0} onClick={()=>setPainel(p=>p==='legendas'?null:'legendas')}><Captions size={20}/></button>
      <button type="button" aria-label="Ajustes" title="Ajustes" aria-expanded={painel==='menu'} onClick={()=>setPainel(p=>p?null:'menu')}><Settings size={20}/></button>
      <button type="button" className="yp-largo" aria-label="Janela flutuante" title="Janela flutuante (P)" onClick={()=>void pip()}><PictureInPicture2 size={20}/></button>
      <button type="button" onClick={()=>void telaCheia()} aria-label={tr('Tela cheia','Fullscreen','Pantalla completa')} title={tr('Tela cheia (F)','Fullscreen (F)','Pantalla completa (F)')}>{cheia?<Minimize size={20}/>:<Maximize size={20}/>}</button>
     </div>
    </div>
    {painel&&<div className="yp-painel" data-tipo={painel} role="dialog" aria-label={painel==='episodios'?'Episódios':'Ajustes do player'}>
     {painel==='menu'&&<>{linha('qualidade','Qualidade',nomeQualidade)}{!sincronizacao&&linha('velocidade','Velocidade',speed==='1'?'Normal':`${speed}×`)}{linha('legendas','Legendas',legenda<0?'Desligadas':legenda===100?prontas.find(l=>l.id===legendaPronta)?.nome||'Arquivo':legendas[legenda]?.nome||'Ligadas')}{linha('mais','Mais','')}</>}
     {painel==='mais'&&<>{voltar('Mais')}{linha('sono','Pausar sozinho',sono?`${sono} min`:'Não')}
      {proximo&&chave('Próximo episódio automático',pref.autoProximo,()=>mudarPref({autoProximo:!pref.autoProximo}))}{!sincronizacao&&episodio?.lista.some(e=>e.filler)&&chave('Pular fillers',semFiller,()=>mudarPulaFiller(!semFiller))}{episodio&&!sincronizacao&&chave('Pular aberturas sozinho',pref.pularAbertura,()=>mudarPref({pularAbertura:!pref.pularAbertura}))}
      {(levels.length>1||leve)&&chave('Economizar dados',pref.economizar,economizar)}{chave('Preencher a tela',pref.preencher,()=>mudarPref({preencher:!pref.preencher}))}{!sincronizacao&&chave('Repetir',pref.repetir,()=>mudarPref({repetir:!pref.repetir}))}{episodio?.admin&&linha('marcas','Marcar abertura','Admin')}</>}
     {painel==='velocidade'&&<>{voltar('Velocidade')}{VELOCIDADES.map(n=><Opcao key={n} nome={n===1?'Normal':`${n}×`} marcada={Number(speed)===n} agir={()=>mudarVelocidade(n)}/>)}</>}
     {painel==='qualidade'&&<>{voltar('Qualidade')}{arquivos.length>1&&arquivos.map(o=><Opcao key={o.id} nome={o.nome} marcada={o.id===qualidades!.atual} agir={()=>qualidades!.escolher(o.id)}/>)}{(levels.length>0||arquivos.length<2)&&[-1,...levels.map((_,i)=>i).reverse()].map(i=><Opcao key={i} nome={i<0?'Automática':levels[i].height?`${levels[i].height}p`:`${Math.round(levels[i].bitrate/1000)} kbps`} marcada={quality===String(i)} agir={()=>{setQuality(String(i));mudarPref({altura:i<0?0:levels[i].height||0});}}/>)}</>}
     {painel==='legendas'&&<>{voltar('Legendas')}<Opcao nome="Desligadas" marcada={legenda<0} agir={()=>{escolherLegenda(-1);setLegendaPronta('nenhuma');mudarPref({idiomaLegenda:''});lembrarLegenda('');}}/>{prontas.map(l=><Opcao key={l.id} nome={l.nome} marcada={legenda===100&&legendaPronta===l.id} agir={()=>void pegarLegenda(l)}/>)}{legendas.map(l=><Opcao key={l.id} nome={l.nome} marcada={legenda===l.id} agir={()=>escolherLegenda(l.id)}/>)}{arquivo&&legendaPronta==='arquivo'&&<Opcao nome="Do arquivo" marcada={legenda===100} agir={()=>escolherLegenda(100)}/>}
      <label className="yp-arquivo">Abrir arquivo .srt ou .vtt<input type="file" accept=".srt,.vtt,text/vtt" onChange={e=>void carregarLegenda(e.target.files?.[0])}/></label>
      <label className="yp-tamanho">Tamanho<input type="range" min="70" max="180" step="10" value={pref.legenda} onChange={e=>mudarPref({legenda:Number(e.target.value)})}/></label></>}
     {painel==='sono'&&<>{voltar('Pausar sozinho','mais')}{SONO.map(n=><Opcao key={n} nome={n?`Em ${n} minutos`:'Não pausar'} marcada={sono===n} agir={()=>setSono(n)}/>)}</>}
     {painel==='marcas'&&<>{voltar('Marcar neste ponto','mais')}{episodio?.marcarFiller&&chave('Este episódio é filler',atualFiller,()=>episodio.marcarFiller!(!atualFiller))}{([['aberturaInicio','Início da abertura'],['aberturaFim','Fim da abertura'],['creditos','Início dos créditos']] as const).map(([campo,nome])=>{const m=marcas||{aberturaInicio:null,aberturaFim:null,creditos:null};return <button key={campo} type="button" onClick={()=>void salvarMarcas({...m,[campo]:Math.floor(time)})}><span>{nome}</span><small>{m[campo]===null?'—':tempo(m[campo]!)}</small></button>;})}
      <button type="button" onClick={()=>void salvarMarcas({aberturaInicio:null,aberturaFim:null,creditos:null})}><span>Limpar marcas</span></button>
      {episodio!.lista.length>1&&marcas&&<button type="button" className="yp-temporada" onClick={()=>void salvarMarcas(marcas,true)}><span>Usar na temporada inteira</span></button>}</>}
     {painel==='episodios'&&episodio&&<ol>{episodio.lista.map(e=><li key={e.id}><button type="button" aria-current={e.id===episodio.id||undefined} onClick={()=>{if(e.id!==episodio.id)episodio.abrir(e.id);else setPainel(null);}}>{e.poster?<img src={e.poster} alt="" loading="lazy"/>:<span className="yp-semarte"><Play size={16}/></span>}<span><small>Episódio {e.numero}{e.filler?' · filler':''}{e.visto?' · visto':''}</small><b>{e.titulo}</b></span></button></li>)}</ol>}
    </div>}
   </>}
  </div>
  {episodio&&limite>0&&<Modulo area="player" silencioso><LinhaQuente calor={calor||FAIXAS_VAZIAS} assistido={assistido} duracao={limite} tempoAtual={time} url={url} bloqueado={sala.bloqueado} buscar={buscar}/></Modulo>}
  {sincronizacao&&<p className="player-keyboard-help">{sala.bloqueado?'O dono controla a reprodução e a posição.':'Seus controles sincronizam a sala.'}{sala.aguardaGesto&&<button className="button" onClick={sala.ativar}>Ativar reprodução sincronizada</button>}</p>}
  <p className="sr-only" id={ajudaId}>{tr('Espaço ou K pausa. Setas voltam, avançam e mudam o volume. M silencia, F abre a tela cheia, C liga legendas, P abre a janela flutuante, N vai ao próximo e 0 a 9 pulam no vídeo.','Space or K pauses. Arrows seek and change volume. M mutes, F fullscreen, C captions, P picture in picture, N next, 0 to 9 jump.','Espacio o K pausa. Las flechas saltan y cambian el volumen. M silencia, F pantalla completa, C subtítulos, P ventana flotante, N siguiente, 0 a 9 saltan.')}</p>
 </div>;
}
