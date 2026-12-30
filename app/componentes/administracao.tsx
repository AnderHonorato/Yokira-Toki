'use client';

import Saude from './admin/saude';
import { AjusteDuasEtapas } from './duas-etapas';
import {salvarSimulacao} from '@/lib/simulacao-anuncios';
import { useEffect, useRef, useState } from 'react';
import {CalendarHeart,ChartNoAxesColumn,Clapperboard,FlaskConical,Flag,History,LayoutDashboard,Megaphone,MessagesSquare,Palette,RefreshCw,Search,SquarePen,Users,Wallet,type LucideIcon} from 'lucide-react';
import EditorSite from './admin/site';
import Comunicados from './admin/comunicados';
import Conversas from './admin/conversas';
import Pessoas from './admin/pessoas';
import LimparAcervo from './admin/limpar-acervo';
import CopiaSeguranca from './admin/copia';
import VideosProblema from './admin/videos-problema';
import EventosAdmin from './admin/eventos';
import Historico from './admin/historico';
import Denuncias from './admin/denuncias';
import Caixa from './admin/caixa';
import Audiencia from './admin/audiencia';
import PublicarHoje from './admin/hoje';
import Espaco from './admin/espaco';
import {alcanca,daEquipe,editaVideos,type AreaEquipe} from '@/lib/areas-equipe';
import type {PropsAdmin} from './admin/tipos';
import EvolucaoAdmin from './evolucao-admin';
import AdminGeral from './admin-geral';
import AdminAnuncios from './admin-anuncios';
import AdminEmblemas from './admin-emblemas';
import AparenciaAdmin from './aparencia-admin';
import BannersAdmin from './banners-admin';
import './administracao.css';
import './admin-painel.css';
import './administracao-area.css';
import Modulo from './modulo';

type Usuario = {id:string;nome:string;papel:string;suspenso:boolean;criadoEm:number;xp?:number};
type Conteudo = {id:string;titulo?:string;corpo:string;tipo?:string;publicacaoId?:string;autorId:string;autorNome:string;oculto:boolean;criadoEm:number};
type Dados = {usuarios:Usuario[];publicacoes:Conteudo[];respostas:Conteudo[];catalogo:{id:string;nome:string;oculto:boolean}[]};
type Props = {usuario:{areas?:AreaEquipe[]|null;id?:string;papel?:string;suspenso?:boolean;xp?:number};catalogo:PropsAdmin['catalogo'];navegar:PropsAdmin['navegar'];notificar:(mensagem:string)=>void;recarregar:()=>void|Promise<void>};
type Acao = {rotulo:string;detalhe:string;dados:Record<string,string|boolean|{lugar:string;id:string}[]>;campos?:('nome'|'titulo'|'corpo')[]};
const rotulos = {nome:'Nome de exibição',titulo:'Título',corpo:'Texto'};
const minimo = (campo:string,acao:Acao)=>campo==='nome'?2:campo==='corpo'&&acao.dados.alvoTipo==='resposta'?1:3;
const maximo = (campo:string,acao:Acao)=>campo==='nome'?60:campo==='titulo'?160:acao.dados.alvoTipo==='resposta'?4000:10000;
type Grupo={nome:string;Icone:LucideIcon;abas:[string,string][]};
const SEM_LISTA=['usuarios','conversas','denuncias','registros','caixa','audiencia','site','comunicados','eventos','geral','evolucao','emblemas','anuncios','aparencia','banners'];
const data = (valor:number)=>new Date(valor).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});

const CHAVE_TESTES='yokira-area-testes',DE_TESTE=['anuncios','evolucao','emblemas'];
export default function Administracao({usuario,catalogo,navegar,notificar,recarregar}:Props) {
 const permitido=daEquipe(usuario);
 const administrador=usuario?.papel==='administrador';
 const [dados,setDados]=useState<Dados|null>(null);
 const [abaPedida,setAba]=useState(()=>{const s=new URLSearchParams(location.search).get('s')||'geral';return s==='chat-global'||s==='salas'?'conversas':s;});const [alvo,setAlvo]=useState(()=>new URLSearchParams(location.search).get('alvo')||'');
 const [testes,setTestes]=useState(()=>{try{return localStorage.getItem(CHAVE_TESTES)==='sim';}catch{return false;}}),aba=!testes&&DE_TESTE.includes(abaPedida)?'geral':abaPedida;
 const comLista=!SEM_LISTA.includes(aba);
 const [busca,setBusca]=useState('');const [consulta,setConsulta]=useState('');const [versao,setVersao]=useState(0);
 const [carregando,setCarregando]=useState(false);const [enviando,setEnviando]=useState(false);
 const [erro,setErro]=useState('');const [sucesso,setSucesso]=useState('');
 const [pendente,setPendente]=useState<Acao|null>(null);const [motivo,setMotivo]=useState('');
 const motivoRef=useRef<HTMLTextAreaElement>(null);
 const acaoPendente=pendente?.dados.acao;const alvoPendente=pendente?.dados.alvoId||pendente?.dados.usuarioId||pendente?.dados.denunciaId||pendente?.dados.tituloId;const campoInicial=pendente?.campos?.[0];
 useEffect(()=>{if(acaoPendente){if(campoInicial)document.getElementById('administracao-editar-'+campoInicial)?.focus();else motivoRef.current?.focus();}},[acaoPendente,alvoPendente,campoInicial]);
 useEffect(()=>{
  if(!permitido||!comLista||!(alcanca(usuario,'denuncias')||alcanca(usuario,'videos')))return;
  const controle=new AbortController();
  async function carregar(){
   setCarregando(true);setErro('');
   try{
    const resposta=await fetch('/api/yokira?acao=moderacao&busca='+encodeURIComponent(consulta),{signal:controle.signal,cache:'no-store'});
    const resultado=await resposta.json() as Dados&{erro?:string;error?:string};
    if(!resposta.ok)throw new Error(resultado.erro||resultado.error||'Não foi possível carregar o painel.');
    setDados(resultado);
   }catch(falha){if(!controle.signal.aborted)setErro(falha instanceof Error?falha.message:'Não foi possível carregar o painel.');}
   finally{if(!controle.signal.aborted)setCarregando(false);}
  }
  void carregar();return()=>controle.abort();
 },[permitido,comLista,usuario?.id,consulta,versao]);
 function preparar(acao:Acao){document.querySelectorAll<HTMLDetailsElement>('.admin-menu[open]').forEach(m=>{m.open=false;});setPendente(acao);setMotivo('');setErro('');setSucesso('');}
 async function confirmar(){
  if(!pendente||enviando||!edicaoValida||motivo.trim().length<3)return;
  setEnviando(true);setErro('');
  try{
   const resposta=await fetch('/api/yokira',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...pendente.dados,motivo:motivo.trim()})});
   const resultado=await resposta.json() as {erro?:string;error?:string};
   if(!resposta.ok)throw new Error(resultado.erro||resultado.error||'Não foi possível concluir a ação.');
   setPendente(null);setMotivo('');setSucesso('Alteração registrada com sucesso.');setVersao(v=>v+1);notificar('Alteração registrada com sucesso.');
   await recarregar();
  }catch(falha){setErro(falha instanceof Error?falha.message:'Não foi possível concluir a ação.');}
  finally{setEnviando(false);}
 }
 const bloqueado=carregando||enviando;
 const edicaoValida=!pendente||!(pendente.campos||[]).some(campo=>String(pendente.dados[campo]||'').trim().length<minimo(campo,pendente));
 function moderar(item:Pick<Conteudo,'id'|'titulo'|'corpo'|'oculto'>,alvoTipo:string){preparar({rotulo:item.oculto?'Restaurar conteúdo':'Ocultar conteúdo',detalhe:item.titulo||item.corpo,dados:{acao:'moderar-conteudo',alvoTipo,alvoId:item.id,oculto:!item.oculto}});}
 const pode=(a:AreaEquipe)=>alcanca(usuario,a),videos=editaVideos(usuario);
 const grupos:Grupo[]=[
  {nome:'Visão geral',Icone:LayoutDashboard,abas:[['geral','Visão geral']]},
  ...(administrador?[{nome:'Audiência',Icone:ChartNoAxesColumn,abas:[['audiencia','Audiência']]},{nome:'Caixa',Icone:Wallet,abas:[['caixa','Caixa']]}] satisfies Grupo[]:[]),
  ...(pode('pessoas')?[{nome:'Pessoas',Icone:Users,abas:[['usuarios','Pessoas']]} satisfies Grupo]:[]),
  ...(pode('conversas')?[{nome:'Conversas',Icone:MessagesSquare,abas:[['conversas','Conversas']]} satisfies Grupo]:[]),
  ...(pode('denuncias')?[{nome:'Denúncias',Icone:Flag,abas:[['denuncias','Denúncias'],['conteudo','Publicações']]} satisfies Grupo]:[]),
  ...(pode('avisos')?[{nome:'Avisos',Icone:Megaphone,abas:[['comunicados','Avisos']]} satisfies Grupo]:[]),
  ...(administrador?[{nome:'Site',Icone:Palette,abas:[['site','Editor do site'],['banners','Banners'],['aparencia','Cenário']]} satisfies Grupo]:[]),
  ...(pode('videos')&&usuario.papel!=='editor'?[{nome:'Acervo',Icone:Clapperboard,abas:[['catalogo','Acervo']]} satisfies Grupo]:[]),
  ...(pode('eventos')?[{nome:'Eventos',Icone:CalendarHeart,abas:[['eventos','Eventos']]} satisfies Grupo]:[]),
  ...(administrador&&testes?[{nome:'Testes',Icone:FlaskConical,abas:[['anuncios','Propaganda'],['evolucao','Níveis'],['emblemas','Emblemas']]} satisfies Grupo]:[]),
  ...(pode('historico')?[{nome:'Histórico',Icone:History,abas:[['registros','Histórico']]} satisfies Grupo]:[]),
 ];
 const grupo=grupos.find(g=>g.abas.some(([id])=>id===aba))||grupos[0];
 const abrir=(id:string,novoAlvo='')=>{setAba(id);setAlvo(novoAlvo);setPendente(null);setSucesso('');const q=new URLSearchParams({p:'admin'});if(id!=='geral')q.set('s',id);if(novoAlvo)q.set('alvo',novoAlvo);window.history.replaceState({},'','/?'+q);};
 /** Desligar também encerra o que estava sendo simulado. */
 const mudarTestes=(liga:boolean)=>{setTestes(liga);try{localStorage.setItem(CHAVE_TESTES,liga?'sim':'nao');}catch{/* Vale só agora. */}if(!liga)salvarSimulacao({anuncios:false,bloqueador:'desligado'});};
 const comuns:PropsAdmin={usuario:{id:usuario.id||'',papel:usuario.papel||'',xp:usuario.xp},administrador,catalogo,notificar,recarregar,navegar,abrir,alvo};
 const faixa=useRef<HTMLElement>(null);
 // No celular a faixa rola sozinha até a área aberta, sem mexer na página.
 useEffect(()=>{const n=faixa.current,b=n?.querySelector<HTMLElement>('[aria-current]');if(n&&b)n.scrollTo({left:b.offsetLeft-(n.clientWidth-b.offsetWidth)/2,behavior:'smooth'});},[grupo.nome]);
 if(!permitido)return null;
 return <section className="administracao administracao-area">
  <header className="administracao-cabecalho"><h1>Administração</h1><span className="administracao-selo">{administrador?'Administrador':usuario.papel==='editor'?'Editor de vídeos':'Moderador'}</span></header>
  <nav ref={faixa} className="admin-abas" aria-label="Áreas da administração">{grupos.map(g=><button type="button" key={g.nome} aria-current={g===grupo?'page':undefined} disabled={enviando} onClick={()=>abrir(g.abas[0][0])}><g.Icone size={18} aria-hidden="true"/><span>{g.nome}</span></button>)}</nav>
  {grupo.abas.length>1&&<nav className="segmentos" aria-label={grupo.nome}>{grupo.abas.map(([id,rotulo])=><button type="button" key={id} aria-current={aba===id?'page':undefined} disabled={enviando} onClick={()=>abrir(id)}>{rotulo}</button>)}</nav>}
  <div className="admin-cena" key={aba}>
  <Modulo area="admin" compacto>
  {aba==='geral'&&administrador&&<Saude/>}
  {aba==='geral'&&administrador&&<CopiaSeguranca notificar={notificar}/>}
  {aba==='geral'&&videos&&!administrador&&<button type="button" className="button button-primary eq-editar" onClick={()=>navegar('acervo-admin')}><SquarePen size={17}/>Vídeos e acervo</button>}
  {aba==='geral'&&pode('videos')&&<PublicarHoje navegar={navegar} podeEditar={videos}/>}
  {aba==='geral'&&pode('videos')&&<VideosProblema notificar={notificar} navegar={navegar}/>}
  {aba==='geral'&&usuario.papel!=='editor'&&<AdminGeral abrir={abrir}/>}
  {aba==='geral'&&administrador&&<Espaco notificar={notificar}/>}
  {aba==='audiencia'&&administrador&&<Audiencia/>}
  {aba==='caixa'&&administrador&&<Caixa abrir={abrir} notificar={notificar}/>}
  {aba==='denuncias'&&pode('denuncias')&&<Denuncias abrir={abrir} notificar={notificar}/>}
  {aba==='registros'&&pode('historico')&&<Historico abrir={abrir}/>}
  {aba==='usuarios'&&pode('pessoas')&&<Pessoas key={alvo} {...comuns}/>}
  {aba==='conversas'&&pode('conversas')&&<Conversas key={alvo} {...comuns}/>}
  {aba==='comunicados'&&pode('avisos')&&<Comunicados {...comuns}/>}
  {aba==='site'&&administrador&&<EditorSite {...comuns}/>}
  {aba==='eventos'&&pode('eventos')&&<EventosAdmin {...comuns}/>}
  {aba==='evolucao'&&administrador&&usuario.id&&<EvolucaoAdmin xp={usuario.xp||0} notificar={notificar} recarregar={recarregar}/>}
  {aba==='anuncios'&&administrador&&<AdminAnuncios/>}
  {aba==='geral'&&administrador&&<Modulo area="admin" silencioso><LimparAcervo notificar={notificar} recarregar={recarregar}/></Modulo>}
  {aba==='geral'&&administrador&&<AjusteDuasEtapas/>}
  {aba==='geral'&&administrador&&<div className="testes-chave"><div><b>Área de testes</b><small>Simular propaganda, níveis e emblemas. Só aparece para você, neste aparelho.</small></div><button type="button" className="button" aria-pressed={testes} onClick={()=>mudarTestes(!testes)}>{testes?'Desligar':'Ligar'}</button></div>}
  {aba==='emblemas'&&administrador&&<AdminEmblemas/>}
  {aba==='aparencia'&&administrador&&<AparenciaAdmin notificar={notificar} recarregar={recarregar}/>}
  {aba==='banners'&&administrador&&<BannersAdmin notificar={notificar}/>}
  {!SEM_LISTA.includes(aba)&&pode(aba==='catalogo'?'videos':'denuncias')&&<>
  <form className="administracao-busca" onSubmit={evento=>{evento.preventDefault();setConsulta(busca.trim());setVersao(v=>v+1);}}><label htmlFor="administracao-busca"><span className="sr-only">Buscar no painel</span><input id="administracao-busca" type="search" value={busca} onChange={evento=>setBusca(evento.target.value)} placeholder="Nome, título ou texto" maxLength={100}/></label><button className="button button-subtle" aria-label="Buscar" disabled={bloqueado}><Search size={17}/></button><button className="button button-subtle" type="button" aria-label="Atualizar" title="Atualizar" disabled={bloqueado} onClick={()=>setVersao(v=>v+1)}><RefreshCw size={16}/></button>{aba==='catalogo'&&administrador&&<button type="button" className="button button-primary admin-link" onClick={()=>navegar('acervo-admin')}><SquarePen size={15}/>Editar títulos</button>}</form>
  {erro&&<div className="administracao-aviso" role="alert"><p>{erro}</p>{!pendente&&<button className="button button-subtle" disabled={bloqueado} onClick={()=>setVersao(v=>v+1)}>Tentar novamente</button>}</div>}
  {sucesso&&<p className="administracao-aviso" role="status">{sucesso}</p>}
  {pendente&&<form className="administracao-confirmacao" aria-labelledby="administracao-acao" onSubmit={evento=>{evento.preventDefault();void confirmar();}}><h2 id="administracao-acao">{pendente.rotulo}</h2><p className="administracao-resumo">{pendente.detalhe}</p>{(pendente.campos||[]).map(campo=><label key={campo} htmlFor={'administracao-editar-'+campo}>{rotulos[campo]}{campo==='corpo'?<textarea id={'administracao-editar-'+campo} value={String(pendente.dados[campo]||'')} onChange={evento=>setPendente({...pendente,dados:{...pendente.dados,[campo]:evento.target.value}})} required minLength={minimo(campo,pendente)} maxLength={maximo(campo,pendente)} disabled={enviando}/>:<input id={'administracao-editar-'+campo} value={String(pendente.dados[campo]||'')} onChange={evento=>setPendente({...pendente,dados:{...pendente.dados,[campo]:evento.target.value}})} required minLength={minimo(campo,pendente)} maxLength={maximo(campo,pendente)} disabled={enviando}/>}</label>)}<label htmlFor="administracao-motivo">Motivo da alteração<textarea ref={motivoRef} id="administracao-motivo" value={motivo} onChange={evento=>setMotivo(evento.target.value)} required minLength={3} maxLength={500} disabled={enviando} aria-describedby="administracao-ajuda-motivo"/></label><p id="administracao-ajuda-motivo" className="administracao-ajuda">De 3 a 500 caracteres. O motivo ficará na auditoria.</p><div className="administracao-acoes"><button className="button button-subtle" type="button" onClick={()=>setPendente(null)} disabled={enviando}>Cancelar</button><button className="button button-primary" disabled={bloqueado||!edicaoValida||motivo.trim().length<3}>{enviando?'Registrando…':'Confirmar alteração'}</button></div></form>}
  <div aria-busy={carregando}>
   {carregando&&<p className="administracao-vazia" role="status">Carregando registros…</p>}
   {!carregando&&dados&&<>
    {aba==='conteudo'&&<div className="administracao-lista"><h2>Publicações e respostas</h2>{!dados.publicacoes.length&&!dados.respostas.length&&<p className="administracao-vazia">Nenhum conteúdo encontrado.</p>}{[...dados.publicacoes.map(item=>({...item,alvoTipo:'publicacao'})),...dados.respostas.map(item=>({...item,alvoTipo:'resposta'}))].map(item=><article className="administracao-item" key={item.alvoTipo+item.id}><div className="administracao-item-corpo"><span className="administracao-selo">{item.alvoTipo==='resposta'?'Resposta':'Publicação'} · {item.oculto?'Oculto':'Visível'}</span><h3>{item.titulo||'Resposta de '+item.autorNome}</h3><p className="administracao-resumo">{item.corpo}</p><small>{item.autorNome} · {data(item.criadoEm)}</small></div><div className="administracao-acoes">{administrador&&<button className="button button-subtle" disabled={bloqueado} onClick={()=>preparar({rotulo:'Editar conteúdo',detalhe:item.titulo||'Resposta de '+item.autorNome,campos:item.alvoTipo==='publicacao'?['titulo','corpo']:['corpo'],dados:{acao:'editar-conteudo',alvoTipo:item.alvoTipo,alvoId:item.id,titulo:item.titulo||'',corpo:item.corpo}})}>Editar</button>}<button className="button button-subtle" disabled={bloqueado} onClick={()=>moderar(item,item.alvoTipo)}>{item.oculto?'Restaurar':'Ocultar'}</button></div></article>)}</div>}
    {aba==='catalogo'&&<div className="administracao-lista"><h2>Visibilidade do catálogo</h2><p className="administracao-ajuda">Títulos ocultos deixam de aparecer no catálogo público.</p>{!dados.catalogo.length&&<p className="administracao-vazia">Nenhum título encontrado.</p>}{dados.catalogo.map(item=><article className="administracao-item" key={item.id}><div className="administracao-item-corpo"><h3>{item.nome}</h3><span className="administracao-selo">{item.oculto?'Oculto':'Visível'}</span></div><button className="button button-subtle" disabled={bloqueado} onClick={()=>preparar({rotulo:item.oculto?'Restaurar título no catálogo':'Ocultar título do catálogo',detalhe:item.nome,dados:{acao:'moderar-catalogo',tituloId:item.id,oculto:!item.oculto}})}>{item.oculto?'Restaurar':'Ocultar'}</button></article>)}</div>}
   </>}
  </div>
  </>}
  </Modulo>
  </div>
 </section>;
}
