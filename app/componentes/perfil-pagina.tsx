'use client';
import {useCallback,useEffect,useState} from 'react';
import {Bookmark,Eye,LogOut,Palette,ShieldCheck,Trophy,Tv,Users,MessageCircleHeart,Layers} from 'lucide-react';
import type {PerfilSocial as Perfil} from '@/lib/social';
import PerfilVitrine from './perfil-vitrine';
import type {HallConquistas as PainelConquistas} from '@/lib/conquistas';
import PerfilSocial from './perfil-social';
import HallConquistas from './hall-conquistas';
import AcessoConta,{sairConta} from './conta/acesso-conta';
import Mural from './mural';
import type {Titulo} from './catalogo';
import './perfil-pagina.css';

type Props={usuario:Record<string,unknown>|null;navegar:(pagina:string,params?:Record<string,string>)=>void;recarregar:()=>void|Promise<void>;notificar:(mensagem:string)=>void;catalogo:Titulo[];retorno?:string;aoConectar?:()=>void};
const ATALHOS=[['listas','Lista',Bookmark],['colecoes','Coleções',Layers],['amizades','Amigos',Users],['salas','Salas',Tv]] as const;
export default function PerfilPagina(props:Props){
 const id=String(props.usuario?.id||'');
 return id?<PerfilAutenticado key={id} {...props} usuario={props.usuario!}/>:<section className="perfil-pagina"><header className="page-heading"><h1>Minha conta</h1></header><AcessoConta retorno={props.retorno} aoEntrar={()=>{void Promise.resolve(props.recarregar()).then(()=>props.aoConectar?.());}}/></section>;
}
function PerfilAutenticado({usuario,catalogo,navegar,recarregar,notificar}:Props&{usuario:Record<string,unknown>}){
 const [painel,setPainel]=useState<PainelConquistas|null>(null),[erro,setErro]=useState(''),[versao,setVersao]=useState(0),[saindo,setSaindo]=useState(false);
 const [perfil,setPerfil]=useState<Perfil|null>(null),[previa,setPrevia]=useState<Perfil|null>(null),[aba,setAba]=useState<'hall'|'mural'|'personalizar'>('hall');
 const receberPerfil=useCallback((p:Perfil)=>{setPerfil(p);setPrevia(p);},[]);
 const perfilExibido=aba==='personalizar'?(previa||perfil):perfil;
 const emPrevia=aba==='personalizar'&&JSON.stringify(previa)!==JSON.stringify(perfil);
 const id=String(usuario.id),papel=String(usuario.papel||'membro');
 useEffect(()=>{
  const controle=new AbortController();
  void fetch('/api/yokira?acao=conquistas',{signal:controle.signal,cache:'no-store'}).then(async r=>{const dados=await r.json() as PainelConquistas&{erro?:string};if(!r.ok)throw new Error(dados.erro||'Não foi possível carregar as conquistas.');setPainel(dados);setErro('');}).catch(e=>{if(!controle.signal.aborted)setErro(e instanceof Error?e.message:'Não foi possível carregar as conquistas.');});
  return()=>controle.abort();
 },[id,versao]);
 async function salvarDestaques(escolha:{destaques:string[];modo:string;frase:string}){
  const resposta=await fetch('/api/yokira',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({acao:'equipar-conquistas',...escolha})});
  const dados=await resposta.json() as PainelConquistas&{erro?:string};if(!resposta.ok)throw new Error(dados.erro||'Não foi possível salvar o hall.');
  setPainel(dados);
  const conquistas=dados.destaques.flatMap(id=>dados.conquistas.filter(c=>c.badgeId===id)),frase=dados.frase;
  setPerfil(p=>p?{...p,conquistas,frase}:p);setPrevia(p=>p?{...p,conquistas,frase}:p);
  notificar('Perfil atualizado.');
 }
 async function sair(){
  if(saindo)return;setSaindo(true);
  try{await sairConta();await recarregar();navegar('inicio');}
  catch(e){notificar(e instanceof Error?e.message:'Não foi possível sair da conta.');}
  finally{setSaindo(false);}
 }
 return <section className="perfil-pagina">
  {perfilExibido?<PerfilVitrine perfil={perfilExibido} proprio previa={emPrevia} acoes={<>
    <button type="button" className="perfil-icone" aria-label="Ver como os outros veem" title="Ver como os outros veem" onClick={()=>navegar('perfil-publico',{handle:(perfil||perfilExibido).handle})}><Eye size={18}/></button>
    {id.startsWith('conta:')?<button type="button" className="perfil-icone" aria-label="Sair da conta" title="Sair da conta" disabled={saindo} onClick={()=>void sair()}><LogOut size={18}/></button>:null}
   </>}/>:<header className="perfil-vitrine-esqueleto"><h1>Meu perfil</h1></header>}
  {Boolean(usuario.suspenso)&&<p role="alert" className="perfil-erro">Sua conta está suspensa. Algumas ações estão indisponíveis.</p>}
  <nav className="perfil-barra" aria-label="Seções do perfil">
   <button type="button" aria-pressed={aba==='hall'} onClick={()=>setAba('hall')}><Trophy size={18}/><span>Emblemas</span></button>
   <button type="button" aria-pressed={aba==='mural'} onClick={()=>setAba('mural')}><MessageCircleHeart size={18}/><span>Mural</span></button>
   <button type="button" aria-pressed={aba==='personalizar'} onClick={()=>setAba('personalizar')}><Palette size={18}/><span>Personalizar</span></button>
   <i aria-hidden="true"/>
   {ATALHOS.map(([pagina,nome,Icone])=><button key={pagina} type="button" onClick={()=>navegar(pagina)}><Icone size={18}/><span>{nome}</span></button>)}
   {['moderador','administrador'].includes(papel)&&<button type="button" onClick={()=>navegar('admin')}><ShieldCheck size={18}/><span>Admin</span></button>}
  </nav>
  <div className="perfil-secao" hidden={!!perfil&&aba!=='personalizar'}><PerfilSocial usuarioId={id} aoSalvar={recarregar} navegar={navegar} aoPerfil={receberPerfil} aoPrevia={setPrevia}/></div>
  {aba==='mural'&&perfil&&<div className="perfil-secao"><Mural handle={perfil.handle} nome={perfil.nome} usuarioId={id} catalogo={catalogo} navegar={navegar}/></div>}
  <div className="perfil-secao" hidden={aba!=='hall'}>
  {painel?<HallConquistas painel={painel} onSalvar={salvarDestaques}/>:<div className="perfil-hall-estado" aria-live="polite">{erro?<><p role="alert">{erro}</p><button className="button" onClick={()=>setVersao(v=>v+1)}>Tentar novamente</button></>:<p>Carregando conquistas…</p>}</div>}
  </div>
 </section>;
}
