'use client';
import { usePlayerExterno } from '@/lib/som';
import { idYoutube } from '@/lib/youtube';
import PlayerYoutube from './player-youtube';
import PlayerExterno from './player-externo';
import { rotularQualidades, type EscolhaQualidade } from '@/lib/qualidades';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {SalaDetalhe} from '../../lib/salas';
import Player from './player';
import {useAtividadeVideo} from './atividade-video';
import ConvidarSala from './convidar-sala';
import { Seletor } from './seletor';
import SalaChat from './sala-chat';
import {apiSala,lerSala,SalaEncerrada} from './salas-api';
import { Retrato } from './cartao-perfil';
import './salas.css';

type Props={salaId:string;usuarioId:string;onSair:()=>void};
export default function Sala({salaId,usuarioId,onSair}:Props) {
 const [sala,setSala]=useState<SalaDetalhe|null>(null),[erro,setErro]=useState(''),[ocupado,setOcupado]=useState(false);
 const [escolha,setEscolha]=useState(''),[incorporado,setIncorporado]=useState(''),[confirmar,setConfirmar]=useState(''),[copiado,setCopiado]=useState(false),[compartilhada,setCompartilhada]=useState(false);
 const referencia=useRef<SalaDetalhe|null>(null),ativo=useRef(true),syncExecutando=useRef(false);
 const controle=useRef<{pausado:boolean;posicao:number}|null>(null),timerControle=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const [episodios,setEpisodios]=useState<{id:string;numero:number;titulo:string}[]>([]);
 const relerRef=useRef(()=>{});
 const aceitar=useCallback((lida:Omit<SalaDetalhe,'episodio'>&Partial<Pick<SalaDetalhe,'episodio'>>)=>{
  if(!ativo.current)return;
  const anterior=referencia.current,episodio=lida.episodio||anterior?.episodio;
  if(!episodio)return;
  // O dono trocou de episódio: a consulta leve não traz o vídeo novo, então busca a completa.
  if(!lida.episodio&&anterior&&anterior.episodioId!==lida.episodioId){relerRef.current();return;}
  let nova:SalaDetalhe={...lida,episodio};
  if(anterior&&anterior.id===nova.id&&anterior.estado.revisao>nova.estado.revisao)nova={...nova,estado:anterior.estado};
  referencia.current=nova;setSala(nova);setErro('');
 },[]);
 useEffect(()=>{relerRef.current=()=>void lerSala<SalaDetalhe>(salaId).then(aceitar).catch(()=>{});},[aceitar,salaId]);
 useEffect(()=>{
  ativo.current=true;let cancelado=false,falhas=0,timer:ReturnType<typeof setTimeout>;
  const abort=new AbortController();
  let sinal='',mudouEm=Date.now(),voltas=0;
  /** Rápido logo depois de uma novidade; calmo quando nada acontece ou a aba está escondida. */
  const espera=()=>{const s=referencia.current;if(falhas)return Math.min(30000,2000*2**Math.min(falhas,4));if(document.hidden)return s&&s.participantes>1&&!s.estado.pausado?8000:20000;if(s&&s.participantes<2)return 10000;return Date.now()-mudouEm<20000?2500:5000;};
  const carregar=async()=>{
   try{{
    // De tempos em tempos relê o episódio, para pegar troca de link.
    const lida=await lerSala<SalaDetalhe>(salaId,abort.signal,!!referencia.current&&++voltas%24!==0);aceitar(lida);
    const novo=`${lida.estado.revisao}:${lida.mensagens.at(-1)?.id}:${lida.participantes}`;if(novo!==sinal){sinal=novo;mudouEm=Date.now();}falhas=0;}}
   catch(e){if(!cancelado){falhas++;const acabou=e instanceof SalaEncerrada;setErro(acabou?e.message:referencia.current?'Conexão caiu. Reconectando sem parar o vídeo…':e instanceof Error&&!(e instanceof TypeError)?e.message:'Sem conexão. Tentando de novo…');if(acabou){setSala(null);referencia.current=null;}}}
   if(!cancelado)timer=setTimeout(()=>void carregar(),espera());
  };
  void carregar();
  const voltou=()=>{if(!document.hidden){clearTimeout(timer);void carregar();}};document.addEventListener('visibilitychange',voltou);window.addEventListener('online',voltou);
  // Fechar a aba ou sair da página libera a vaga na hora.
  const ausente=()=>{if(referencia.current)void fetch('/api/yokira',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({acao:'sala-ausente',salaId})}).catch(()=>{});};window.addEventListener('pagehide',ausente);
  return()=>{window.removeEventListener('pagehide',ausente);ausente();document.removeEventListener('visibilitychange',voltou);window.removeEventListener('online',voltou);cancelado=true;ativo.current=false;abort.abort();clearTimeout(timer);clearTimeout(timerControle.current);controle.current=null;};
 },[salaId,aceitar]);
 const souDono=!!sala&&sala.donoId===usuarioId,tituloSala=sala?.tituloId;
 useEffect(()=>{
  if(!souDono||!tituloSala)return;const c=new AbortController();
  void fetch('/api/yokira?'+new URLSearchParams({acao:'episodios',tituloId:tituloSala}),{signal:c.signal}).then(async r=>{if(r.ok)setEpisodios((await r.json() as {episodios:typeof episodios}).episodios);}).catch(()=>{});
  return()=>c.abort();
 },[souDono,tituloSala]);
 const trocarEpisodio=(id:string)=>void acao('sala-episodio',{episodioId:id}).then(()=>{setEscolha('');setIncorporado('');}).catch(()=>{});
 const atualizar=async()=>aceitar(await lerSala<SalaDetalhe>(salaId));
 const acao=async(nome:string,dados:Record<string,unknown>={})=>{
  if(ocupado)return;setOcupado(true);setErro('');
  try{await apiSala(nome,{salaId,...dados});if(nome==='sala-encerrar'||nome==='sala-sair')onSair();else await atualizar();}
  catch(e){setErro(e instanceof Error?e.message:'Ação não concluída.');throw e;}
  finally{if(ativo.current)setOcupado(false);}
 };
 const sincronizar=useCallback(async function publicarControle(){
  if(syncExecutando.current||!controle.current||!referencia.current||!ativo.current)return;
  const estado=controle.current;controle.current=null;syncExecutando.current=true;
  try{
   await apiSala('sala-sincronizar',{salaId,...estado,revisao:referencia.current.estado.revisao});
   aceitar(await lerSala<SalaDetalhe>(salaId));
  }catch(e){if(ativo.current)setErro(e instanceof Error?e.message:'Não foi possível sincronizar.');}
  finally{syncExecutando.current=false;if(controle.current&&ativo.current)timerControle.current=setTimeout(()=>void publicarControle(),300);}
 },[salaId,aceitar]);
 const controlar=useCallback((pausado:boolean,posicao:number)=>{
  controle.current={pausado,posicao};clearTimeout(timerControle.current);timerControle.current=setTimeout(()=>void sincronizar(),300);
 },[sincronizar]);
 async function copiarConvite(){
  try{const codigo=referencia.current?.convite;if(!codigo)return;await navigator.clipboard.writeText(`${window.location.origin}/?p=salas&convite=${codigo}`);setCopiado(true);}
  catch{setErro('Não foi possível copiar. Copie o código do campo de convite.');}
 }
 async function compartilhar(){
  if(ocupado)return;setOcupado(true);setErro('');
  try{await apiSala('chat-global-enviar',{salaId});setCompartilhada(true);}
  catch(e){setErro(e instanceof Error?e.message:'Não foi possível compartilhar a sala.');}
  finally{if(ativo.current)setOcupado(false);}
 }
 useAtividadeVideo(usuarioId,sala?.episodioId,!!sala);
 usePlayerExterno(!!incorporado);
 const sair=()=>{if(sala?.donoId===usuarioId)setConfirmar('encerrar');else void acao('sala-sair').catch(()=>{});};
 if(!sala)return <section className="salas-pagina"><button className="button" onClick={onSair}>Voltar às salas</button><p role={erro?'alert':'status'}>{erro||'Carregando sala…'}</p></section>;
 const dono=sala.donoId===usuarioId,fonte=sala.episodio.fontes.find(f=>f.id===escolha)||sala.episodio.fontes[0];
 const convite=sala.convite,qualidades:EscolhaQualidade={opcoes:rotularQualidades(sala.episodio.fontes),atual:fonte?.id||'',escolher:id=>{setEscolha(id);setIncorporado('');}};
 return <section className="salas-pagina">
  <header className="sala-cabecalho"><div><span className="eyebrow">{sala.modo==='dupla'?'Sala em dupla':'Sala em grupo'}</span><h1>{sala.episodio.titulo}</h1><p>{sala.participantes}/{sala.modo==='dupla'?2:12} participantes · {dono?'Você controla o vídeo':'O dono controla o vídeo'}</p><span className={`sala-status${sala.trancada?' sala-status-trancada':''}`}>{sala.trancada?'Sala trancada':'Sala aberta'}</span></div><button className="button" disabled={ocupado} onClick={sair}>{dono?'Encerrar sala':'Sair da sala'}</button></header>
  {erro&&<p className="sala-erro" role="alert">{erro}</p>}
  {confirmar&&<div className="sala-confirmacao" role="group" aria-label="Confirmar ação"><p>{confirmar==='encerrar'?'Encerrar a sala para todas as pessoas?':'Expulsar esta pessoa? O convite atual não permitirá seu retorno.'}</p><button className="button" disabled={ocupado} onClick={()=>{void acao(confirmar==='encerrar'?'sala-encerrar':'sala-expulsar',{usuarioId:confirmar}).then(()=>setConfirmar('')).catch(()=>{});}}>Confirmar</button><button className="button" onClick={()=>setConfirmar('')}>Cancelar</button></div>}
  {dono&&<div className="sala-acoes"><ConvidarSala salaId={sala.id} presentes={sala.membros.map(m=>m.usuarioId)}/>{episodios.length>1&&(()=>{const i=episodios.findIndex(e=>e.id===sala.episodioId),seguinte=episodios[i+1];return <div className="sala-episodio"><Seletor aria-label="Episódio da sala" value={sala.episodioId} disabled={ocupado} onChange={e=>{if(e.target.value!==sala.episodioId)trocarEpisodio(e.target.value);}}>{episodios.map(e=><option key={e.id} value={e.id}>{`${e.numero}. ${e.titulo}`}</option>)}</Seletor>{seguinte&&<button type="button" className="button" disabled={ocupado} onClick={()=>trocarEpisodio(seguinte.id)}>Próximo episódio</button>}</div>;})()}<button className="button" disabled={ocupado} onClick={()=>void acao('sala-trancar',{trancada:!sala.trancada}).catch(()=>{})}>{sala.trancada?'Reabrir sala':'Trancar sala'}</button><button className="button" disabled={ocupado} onClick={()=>void compartilhar()}>{compartilhada?'Compartilhar novamente':'Compartilhar no chat global'}</button><p>{sala.trancada?'Os participantes atuais continuam na sala. Novas entradas estão bloqueadas.':'Pessoas com convite podem entrar enquanto houver vagas.'}</p>{compartilhada&&<p role="status">Convite publicado no chat global. Você pode compartilhá-lo novamente.</p>}</div>}
  {dono&&convite&&<div className="sala-convite"><label htmlFor="sala-convite">Convite privado</label><input id="sala-convite" readOnly value={convite}/><button className="button" onClick={()=>void copiarConvite()}>{copiado?'Copiado':'Copiar link'}</button><small>Compartilhe o link ou código com quem você deseja na sala.</small></div>}
  <div className="sala-grade"><div>   {fonte&&idYoutube(fonte.url)?<PlayerYoutube key={sala.episodioId+fonte.id} id={idYoutube(fonte.url)!} titulo={sala.episodio.titulo} poster={sala.episodio.poster} qualidades={qualidades} sincronizacao={{estado:sala.estado,dono,onControle:controlar}}/>:fonte?.tipo==='direto'?<Player key={sala.episodioId+fonte.id} url={fonte.url} titulo={sala.episodio.titulo} poster={sala.episodio.poster} qualidades={qualidades} sincronizacao={{estado:sala.estado,dono,onControle:controlar}}/>:fonte&&<div className="sala-incorporado"><p role="status">Este vídeo não sincroniza na sala. Combinem o play pela conversa.</p><PlayerExterno key={sala.episodioId+fonte.id} url={fonte.url} titulo={sala.episodio.titulo} poster={sala.episodio.poster} qualidades={qualidades} aoAbrir={()=>setIncorporado(fonte.id)}/></div>}
   <section className="sala-participantes" aria-label="Participantes"><h2>Participantes</h2><ul>{sala.membros.map(m=><li key={m.usuarioId}><span className="sala-pessoa"><Retrato pessoa={m} tamanho={30}/>{m.nome}{m.dono?' · Dono':''}{m.usuarioId===usuarioId?' · Você':''}</span>{dono&&!m.dono&&<button className="button" disabled={ocupado} onClick={()=>setConfirmar(m.usuarioId)}>Expulsar</button>}</li>)}</ul></section>
  </div><SalaChat mensagens={sala.mensagens} ocupado={ocupado} enviar={corpo=>acao('sala-mensagem',{corpo})} usuarioId={usuarioId} apagar={id=>acao('sala-apagar-mensagem',{id})}/></div>
 </section>;
}
