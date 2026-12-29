'use client';

import { useEffect, useRef, useState } from 'react';
import {CalendarHeart,Clapperboard,FlaskConical,Flag,History,LayoutDashboard,Megaphone,MessagesSquare,Palette,RefreshCw,Search,SquarePen,Users,type LucideIcon} from 'lucide-react';
import EditorSite from './admin/site';
import Comunicados from './admin/comunicados';
import Conversas from './admin/conversas';
import Pessoas from './admin/pessoas';
import LimparAcervo from './admin/limpar-acervo';
import CopiaSeguranca from './admin/copia';
import VideosProblema from './admin/videos-problema';
import EventosAdmin from './admin/eventos';
import type {PropsAdmin} from './admin/tipos';
import EvolucaoAdmin from './evolucao-admin';
import AdminGeral from './admin-geral';
import AdminAnuncios from './admin-anuncios';
import AdminEmblemas from './admin-emblemas';
import AparenciaAdmin from './aparencia-admin';
import BannersAdmin from './banners-admin';
import ModeracaoSalas from './moderacao-salas';
import ModeracaoChatGlobal from './moderacao-chat-global';
import './administracao.css';
import './admin-painel.css';
import './administracao-area.css';
import Modulo from './modulo';

type Usuario = {id:string;nome:string;papel:string;suspenso:boolean;criadoEm:number;xp?:number};
type Conteudo = {id:string;titulo?:string;corpo:string;tipo?:string;publicacaoId?:string;autorId:string;autorNome:string;oculto:boolean;criadoEm:number};
type Denuncia = {alvoTitulo?:string|null;alvoCorpo?:string|null;alvoOculto?:boolean;id:string;autorId:string;alvoTipo:string;alvoId:string;motivo:string;resolvida:boolean;criadoEm:number};
type Registro = {id:string;autorId:string;acao:string;alvoTipo:string;alvoId:string;motivo:string;criadoEm:number};
type Dados = {usuarios:Usuario[];publicacoes:Conteudo[];respostas:Conteudo[];denuncias:Denuncia[];registros:Registro[];catalogo:{id:string;nome:string;oculto:boolean}[]};
type Props = {usuario:{id?:string;papel?:string;suspenso?:boolean;xp?:number};catalogo:PropsAdmin['catalogo'];navegar:PropsAdmin['navegar'];notificar:(mensagem:string)=>void;recarregar:()=>void|Promise<void>};
type Acao = {rotulo:string;detalhe:string;dados:Record<string,string|boolean|{lugar:string;id:string}[]>;campos?:('nome'|'titulo'|'corpo')[]};
const rotulos = {nome:'Nome de exibição',titulo:'Título',corpo:'Texto'};
const LUGAR_DENUNCIA:Record<string,string>={publicacao:'Publicação',resposta:'Resposta',chat:'Chat global',sala:'Sala',clube:'Clube',episodio:'Comentário',mural:'Mural',perfil:'Perfil'};
const doForumDenuncia=(t:string)=>t==='publicacao'||t==='resposta';
const minimo = (campo:string,acao:Acao)=>campo==='nome'?2:campo==='corpo'&&acao.dados.alvoTipo==='resposta'?1:3;
const maximo = (campo:string,acao:Acao)=>campo==='nome'?60:campo==='titulo'?160:acao.dados.alvoTipo==='resposta'?4000:10000;
const acoes:Record<string,string> = {'limpar-acervo':'Animes sem vídeo fora do site','restaurar-acervo':'Animes de volta ao site','pedido-atender':'Pedido atendido','pedido-recusar':'Pedido recusado','pedido-reabrir':'Pedido reaberto','pedido-juntar':'Pedidos juntados','pedido-excluir':'Pedido excluído','semana-concorrentes':'Concorrentes da semana','mata-montar':'Mata-mata montado','mata-refazer':'Mata-mata refeito','mata-renomear':'Nome do mata-mata','editar-site':'Edição do site','criar-comunicado':'Aviso criado','editar-comunicado':'Aviso editado','encerrar-comunicado':'Aviso encerrado','excluir-comunicado':'Aviso apagado','apagar-mensagem':'Mensagem apagada','restaurar-mensagem':'Mensagem restaurada','advertir':'Advertência','anotar':'Nota da equipe','apagar-nota':'Nota apagada','apagar-escritos':'Textos apagados','encerrar-sessoes':'Sessões encerradas','suspender-usuario':'Situação da conta','alterar-papel':'Papel da conta','moderar-conteudo':'Visibilidade do conteúdo','moderar-catalogo':'Visibilidade no catálogo','editar-usuario':'Nome da conta','editar-conteudo':'Edição de conteúdo','resolver-denuncia':'Situação da denúncia','denunciar':'Denúncia enviada','salvar-aparencia':'Aparência global do site','editar-chat-global':'Texto do chat global','ocultar-chat-global':'Mensagem do chat global ocultada','restaurar-chat-global':'Mensagem do chat global restaurada'};
type Grupo={nome:string;Icone:LucideIcon;abas:[string,string][]};
const SEM_LISTA=['usuarios','conversas','site','comunicados','eventos','geral','evolucao','emblemas','anuncios','aparencia','banners','salas','chat-global'];
const data = (valor:number)=>new Date(valor).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});

export default function Administracao({usuario,catalogo,navegar,notificar,recarregar}:Props) {
 const permitido=!!usuario&&!usuario.suspenso&&['moderador','administrador'].includes(usuario.papel||'');
 const administrador=usuario?.papel==='administrador';
 const [dados,setDados]=useState<Dados|null>(null);
 const [aba,setAba]=useState(()=>new URLSearchParams(location.search).get('s')||'geral');const [alvo,setAlvo]=useState(()=>new URLSearchParams(location.search).get('alvo')||'');
 const comLista=!SEM_LISTA.includes(aba);
 const [busca,setBusca]=useState('');const [consulta,setConsulta]=useState('');const [versao,setVersao]=useState(0);
 const [carregando,setCarregando]=useState(false);const [enviando,setEnviando]=useState(false);
 const [erro,setErro]=useState('');const [sucesso,setSucesso]=useState('');
 const [pendente,setPendente]=useState<Acao|null>(null);const [motivo,setMotivo]=useState('');
 const motivoRef=useRef<HTMLTextAreaElement>(null);
 const acaoPendente=pendente?.dados.acao;const alvoPendente=pendente?.dados.alvoId||pendente?.dados.usuarioId||pendente?.dados.denunciaId||pendente?.dados.tituloId;const campoInicial=pendente?.campos?.[0];
 useEffect(()=>{if(acaoPendente){if(campoInicial)document.getElementById('administracao-editar-'+campoInicial)?.focus();else motivoRef.current?.focus();}},[acaoPendente,alvoPendente,campoInicial]);
 useEffect(()=>{
  if(!permitido||!comLista)return;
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
 const nome=(id:string)=>dados?.usuarios.find(u=>u.id===id)?.nome||id;
 function moderar(item:Pick<Conteudo,'id'|'titulo'|'corpo'|'oculto'>,alvoTipo:string){preparar({rotulo:item.oculto?'Restaurar conteúdo':'Ocultar conteúdo',detalhe:item.titulo||item.corpo,dados:{acao:'moderar-conteudo',alvoTipo,alvoId:item.id,oculto:!item.oculto}});}
 const grupos:Grupo[]=[
  {nome:'Visão geral',Icone:LayoutDashboard,abas:[['geral','Visão geral']]},
  {nome:'Pessoas',Icone:Users,abas:[['usuarios','Pessoas']]},
  {nome:'Conversas',Icone:MessagesSquare,abas:[['conversas','Todas'],['chat-global','Chat global'],['salas','Salas']]},
  {nome:'Denúncias',Icone:Flag,abas:[['denuncias','Denúncias'],['conteudo','Publicações']]},
  {nome:'Avisos',Icone:Megaphone,abas:[['comunicados','Avisos']]},
  ...(administrador?[{nome:'Site',Icone:Palette,abas:[['site','Editor do site'],['banners','Banners'],['aparencia','Cenário']]} satisfies Grupo]:[]),
  {nome:'Acervo',Icone:Clapperboard,abas:[['catalogo','Acervo']]},
  {nome:'Eventos',Icone:CalendarHeart,abas:[['eventos','Eventos']]},
  ...(administrador?[{nome:'Testes',Icone:FlaskConical,abas:[['anuncios','Propaganda'],['evolucao','Níveis'],['emblemas','Emblemas']]} satisfies Grupo]:[]),
  {nome:'Histórico',Icone:History,abas:[['registros','Histórico']]},
 ];
 const grupo=grupos.find(g=>g.abas.some(([id])=>id===aba))||grupos[0];
 const pendentes=dados?.denuncias.filter(d=>!d.resolvida).length||0;
 const abrir=(id:string,novoAlvo='')=>{setAba(id);setAlvo(novoAlvo);setPendente(null);setSucesso('');const q=new URLSearchParams({p:'admin'});if(id!=='geral')q.set('s',id);if(novoAlvo)q.set('alvo',novoAlvo);window.history.replaceState({},'','/?'+q);};
 const comuns:PropsAdmin={usuario:{id:usuario.id||'',papel:usuario.papel||'',xp:usuario.xp},administrador,catalogo,notificar,recarregar,navegar,abrir,alvo};
 const faixa=useRef<HTMLElement>(null);
 // No celular a faixa rola sozinha até a área aberta, sem mexer na página.
 useEffect(()=>{const n=faixa.current,b=n?.querySelector<HTMLElement>('[aria-current]');if(n&&b)n.scrollTo({left:b.offsetLeft-(n.clientWidth-b.offsetWidth)/2,behavior:'smooth'});},[grupo.nome]);
 if(!permitido)return null;
 return <section className="administracao administracao-area">
  <header className="administracao-cabecalho"><h1>Administração</h1><span className="administracao-selo">{administrador?'Administrador':'Moderador'}</span></header>
  <nav ref={faixa} className="admin-abas" aria-label="Áreas da administração">{grupos.map(g=><button type="button" key={g.nome} aria-current={g===grupo?'page':undefined} disabled={enviando} onClick={()=>abrir(g.abas[0][0])}><g.Icone size={18} aria-hidden="true"/><span>{g.nome}</span>{g.abas.some(([id])=>id==='denuncias')&&pendentes>0&&<em aria-label={`${pendentes} denúncias pendentes`}>{pendentes}</em>}</button>)}</nav>
  {grupo.abas.length>1&&<nav className="segmentos" aria-label={grupo.nome}>{grupo.abas.map(([id,rotulo])=><button type="button" key={id} aria-current={aba===id?'page':undefined} disabled={enviando} onClick={()=>abrir(id)}>{rotulo}</button>)}</nav>}
  <div className="admin-cena" key={aba}>
  <Modulo area="admin" compacto>
  {aba==='geral'&&administrador&&<CopiaSeguranca notificar={notificar}/>}
  {aba==='geral'&&<VideosProblema notificar={notificar} navegar={navegar}/>}
  {aba==='geral'&&<AdminGeral abrir={abrir}/>}
  {aba==='usuarios'&&<Pessoas key={alvo} {...comuns}/>}
  {aba==='conversas'&&<Conversas key={alvo} {...comuns}/>}
  {aba==='comunicados'&&<Comunicados {...comuns}/>}
  {aba==='site'&&administrador&&<EditorSite {...comuns}/>}
  {aba==='eventos'&&<EventosAdmin {...comuns}/>}
  {aba==='evolucao'&&administrador&&usuario.id&&<EvolucaoAdmin xp={usuario.xp||0} notificar={notificar} recarregar={recarregar}/>}
  {aba==='anuncios'&&administrador&&<AdminAnuncios/>}
  {aba==='geral'&&administrador&&<Modulo area="admin" silencioso><LimparAcervo notificar={notificar} recarregar={recarregar}/></Modulo>}
  {aba==='emblemas'&&administrador&&<AdminEmblemas/>}
  {aba==='aparencia'&&administrador&&<AparenciaAdmin notificar={notificar} recarregar={recarregar}/>}
  {aba==='banners'&&administrador&&<BannersAdmin notificar={notificar}/>}
  {aba==='salas'&&<ModeracaoSalas administrador={administrador} notificar={notificar}/>}
  {aba==='chat-global'&&<ModeracaoChatGlobal key={usuario.id+':'+usuario.papel} administrador={administrador} notificar={notificar}/>}
  {!SEM_LISTA.includes(aba)&&<>
  <form className="administracao-busca" onSubmit={evento=>{evento.preventDefault();setConsulta(busca.trim());setVersao(v=>v+1);}}><label htmlFor="administracao-busca"><span className="sr-only">Buscar no painel</span><input id="administracao-busca" type="search" value={busca} onChange={evento=>setBusca(evento.target.value)} placeholder="Nome, título ou texto" maxLength={100}/></label><button className="button button-subtle" aria-label="Buscar" disabled={bloqueado}><Search size={17}/></button><button className="button button-subtle" type="button" aria-label="Atualizar" title="Atualizar" disabled={bloqueado} onClick={()=>setVersao(v=>v+1)}><RefreshCw size={16}/></button>{aba==='catalogo'&&administrador&&<button type="button" className="button button-primary admin-link" onClick={()=>navegar('acervo-admin')}><SquarePen size={15}/>Editar títulos</button>}</form>
  {erro&&<div className="administracao-aviso" role="alert"><p>{erro}</p>{!pendente&&<button className="button button-subtle" disabled={bloqueado} onClick={()=>setVersao(v=>v+1)}>Tentar novamente</button>}</div>}
  {sucesso&&<p className="administracao-aviso" role="status">{sucesso}</p>}
  {pendente&&<form className="administracao-confirmacao" aria-labelledby="administracao-acao" onSubmit={evento=>{evento.preventDefault();void confirmar();}}><h2 id="administracao-acao">{pendente.rotulo}</h2><p className="administracao-resumo">{pendente.detalhe}</p>{(pendente.campos||[]).map(campo=><label key={campo} htmlFor={'administracao-editar-'+campo}>{rotulos[campo]}{campo==='corpo'?<textarea id={'administracao-editar-'+campo} value={String(pendente.dados[campo]||'')} onChange={evento=>setPendente({...pendente,dados:{...pendente.dados,[campo]:evento.target.value}})} required minLength={minimo(campo,pendente)} maxLength={maximo(campo,pendente)} disabled={enviando}/>:<input id={'administracao-editar-'+campo} value={String(pendente.dados[campo]||'')} onChange={evento=>setPendente({...pendente,dados:{...pendente.dados,[campo]:evento.target.value}})} required minLength={minimo(campo,pendente)} maxLength={maximo(campo,pendente)} disabled={enviando}/>}</label>)}<label htmlFor="administracao-motivo">Motivo da alteração<textarea ref={motivoRef} id="administracao-motivo" value={motivo} onChange={evento=>setMotivo(evento.target.value)} required minLength={3} maxLength={500} disabled={enviando} aria-describedby="administracao-ajuda-motivo"/></label><p id="administracao-ajuda-motivo" className="administracao-ajuda">De 3 a 500 caracteres. O motivo ficará na auditoria.</p><div className="administracao-acoes"><button className="button button-subtle" type="button" onClick={()=>setPendente(null)} disabled={enviando}>Cancelar</button><button className="button button-primary" disabled={bloqueado||!edicaoValida||motivo.trim().length<3}>{enviando?'Registrando…':'Confirmar alteração'}</button></div></form>}
  <div aria-busy={carregando}>
   {carregando&&<p className="administracao-vazia" role="status">Carregando registros…</p>}
   {!carregando&&dados&&<>
    {aba==='conteudo'&&<div className="administracao-lista"><h2>Publicações e respostas</h2>{!dados.publicacoes.length&&!dados.respostas.length&&<p className="administracao-vazia">Nenhum conteúdo encontrado.</p>}{[...dados.publicacoes.map(item=>({...item,alvoTipo:'publicacao'})),...dados.respostas.map(item=>({...item,alvoTipo:'resposta'}))].map(item=><article className="administracao-item" key={item.alvoTipo+item.id}><div className="administracao-item-corpo"><span className="administracao-selo">{item.alvoTipo==='resposta'?'Resposta':'Publicação'} · {item.oculto?'Oculto':'Visível'}</span><h3>{item.titulo||'Resposta de '+item.autorNome}</h3><p className="administracao-resumo">{item.corpo}</p><small>{item.autorNome} · {data(item.criadoEm)}</small></div><div className="administracao-acoes">{administrador&&<button className="button button-subtle" disabled={bloqueado} onClick={()=>preparar({rotulo:'Editar conteúdo',detalhe:item.titulo||'Resposta de '+item.autorNome,campos:item.alvoTipo==='publicacao'?['titulo','corpo']:['corpo'],dados:{acao:'editar-conteudo',alvoTipo:item.alvoTipo,alvoId:item.id,titulo:item.titulo||'',corpo:item.corpo}})}>Editar</button>}<button className="button button-subtle" disabled={bloqueado} onClick={()=>moderar(item,item.alvoTipo)}>{item.oculto?'Restaurar':'Ocultar'}</button></div></article>)}</div>}
    {aba==='catalogo'&&<div className="administracao-lista"><h2>Visibilidade do catálogo</h2><p className="administracao-ajuda">Títulos ocultos deixam de aparecer no catálogo público.</p>{!dados.catalogo.length&&<p className="administracao-vazia">Nenhum título encontrado.</p>}{dados.catalogo.map(item=><article className="administracao-item" key={item.id}><div className="administracao-item-corpo"><h3>{item.nome}</h3><span className="administracao-selo">{item.oculto?'Oculto':'Visível'}</span></div><button className="button button-subtle" disabled={bloqueado} onClick={()=>preparar({rotulo:item.oculto?'Restaurar título no catálogo':'Ocultar título do catálogo',detalhe:item.nome,dados:{acao:'moderar-catalogo',tituloId:item.id,oculto:!item.oculto}})}>{item.oculto?'Restaurar':'Ocultar'}</button></article>)}</div>}
    {aba==='denuncias'&&<div className="administracao-lista"><h2>Denúncias</h2>{!dados.denuncias.length&&<p className="administracao-vazia">Nenhuma denúncia encontrada.</p>}{dados.denuncias.map(item=>{
     const alvo=(item.alvoTipo==='resposta'?dados.respostas:dados.publicacoes).find(conteudo=>conteudo.id===item.alvoId)||(item.alvoCorpo!=null?{id:item.alvoId,titulo:item.alvoTitulo||undefined,corpo:item.alvoCorpo,oculto:item.alvoOculto===true}:null);
     return <article className="administracao-item" key={item.id}><div className="administracao-item-corpo"><span className="administracao-selo">{item.resolvida?'Resolvida':'Pendente'}</span><h3>{alvo?.titulo||`${LUGAR_DENUNCIA[item.alvoTipo]||'Conteúdo'}: denúncia`}</h3>{alvo&&<p className="administracao-resumo">{alvo.corpo}</p>}<p><strong>Motivo:</strong> {item.motivo}</p><small>Enviada por {nome(item.autorId)} · {data(item.criadoEm)}</small></div><div className="administracao-acoes">{!doForumDenuncia(item.alvoTipo)&&item.alvoTipo!=='perfil'&&!item.resolvida&&<button className="button button-subtle" disabled={bloqueado} onClick={()=>preparar({rotulo:'Apagar mensagem',detalhe:item.motivo,dados:{acao:'conversas-apagar',itens:[{lugar:item.alvoTipo,id:item.alvoId}]}})}>Apagar mensagem</button>}{alvo&&doForumDenuncia(item.alvoTipo)&&<button className="button button-subtle" disabled={bloqueado} onClick={()=>moderar(alvo,item.alvoTipo)}>{alvo.oculto?'Restaurar conteúdo':'Ocultar conteúdo'}</button>}<button className="button button-subtle" onClick={()=>item.alvoTipo==='perfil'?abrir('usuarios',item.alvoId):abrir('conversas',`msg:${item.alvoTipo}:${item.alvoId}`)}>{item.alvoTipo==='perfil'?'Ver pessoa':'Ver conversa'}</button><button className="button button-subtle" disabled={bloqueado} onClick={()=>preparar({rotulo:item.resolvida?'Reabrir denúncia':'Resolver denúncia',detalhe:item.motivo,dados:{acao:'resolver-denuncia',denunciaId:item.id,resolvida:!item.resolvida}})}>{item.resolvida?'Reabrir':'Resolver'}</button></div></article>;
    })}</div>}
    {aba==='registros'&&<div className="administracao-lista"><h2>Histórico de alterações</h2>{!dados.registros.length&&<p className="administracao-vazia">Ainda não há alterações registradas.</p>}{dados.registros.map(item=><article className="administracao-item" key={item.id}><div className="administracao-item-corpo"><h3>{acoes[item.acao]||item.acao}</h3><p>{item.motivo}</p><small>{nome(item.autorId)} · {data(item.criadoEm)}</small><p className="administracao-identificador">{item.alvoTipo}: {item.alvoId}</p></div></article>)}</div>}
   </>}
  </div>
  </>}
  </Modulo>
  </div>
 </section>;
}
