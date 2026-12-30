'use client';
import {TrocarSenha} from './conta/senhas';
import {MeusDados} from './conta/meus-dados';
import {useEffect,useRef,useState} from 'react';
import {ImageIcon,ShieldCheck,Sparkles,UserRound} from 'lucide-react';
import type {EdicaoPerfil,PerfilSocial as Perfil} from '@/lib/social';
import type {HallConquistas} from '@/lib/conquistas';
import {abrirPlanos} from '@/lib/planos';
import {EVENTO_PERFIL} from './premios-bau';
import {recompensasPerfil,visualDoPerfil,type ItemInventarioPerfil,type RecompensaPerfil} from '@/lib/personalizacao-perfil';
import {requisicaoSocial} from '@/lib/social-cliente';
import {avisarPortal} from '@/lib/favoritos';
import {FRASE_EXCLUSAO} from '@/lib/conta';
import {confirmar} from '@/lib/confirmar';
import VerificacaoIdade from './verificacao-idade';
import PersonalizacaoPerfil from './personalizacao-perfil';
import PerfilImagensEditor from './perfil-imagens-editor';
import './social.css';
import './perfil-editor.css';

type Props={usuarioId:string;aoSalvar?:()=>void|Promise<void>;navegar?:(pagina:string,params?:Record<string,string>)=>void;aoPerfil?:(perfil:Perfil)=>void;aoPrevia?:(perfil:Perfil)=>void;aoPainel?:(painel:HallConquistas)=>void};
type Resposta={painel?:HallConquistas;perfil:Perfil;inventario?:ItemInventarioPerfil[]};
const PARTES=[['imagens','Imagens',ImageIcon],['visual','Visual',Sparkles],['dados','Dados',UserRound],['conta','Conta',ShieldCheck]] as const;
const editar=(p:Perfil):EdicaoPerfil=>({nome:p.nome,handle:p.handle,bio:p.bio,publico:p.publico,mostrarConquistas:p.mostrarConquistas,avatar:p.avatar,banner:p.banner,compartilharAtividade:p.compartilharAtividade,visual:visualDoPerfil(p)});
const basicos=()=>recompensasPerfil.map(item=>({...item,liberada:!item.conquista&&!item.nivel&&!item.temporada&&!item.apoiador&&!item.yokira}));
export default function PerfilSocial(props:Props){return <EditorPerfil key={props.usuarioId} {...props}/>;}
function EditorPerfil({aoSalvar,navegar,aoPerfil,aoPrevia,aoPainel}:Props){
 const [prova,setProva]=useState<RecompensaPerfil|null>(null);
 const [perfil,setPerfil]=useState<Perfil|null>(null),[edicao,setEdicao]=useState<EdicaoPerfil|null>(null),[inventario,setInventario]=useState<ItemInventarioPerfil[]>([]);
 const [erro,setErro]=useState(''),[ocupado,setOcupado]=useState(false),[consulta,setConsulta]=useState(''),[tentativa,setTentativa]=useState(0);
 const [envios,setEnvios]=useState({avatar:false,banner:false});
 const trava=useRef(false),vivo=useRef(true),versaoConsulta=useRef(0),callbacks=useRef({aoPerfil,aoPrevia,aoPainel});
 const [parte,setParte]=useState<typeof PARTES[number][0]>('imagens');
 const imagemPendente=envios.avatar||envios.banner,mudou=!!perfil&&!!edicao&&JSON.stringify(editar(perfil))!==JSON.stringify(edicao);
 useEffect(()=>{callbacks.current={aoPerfil,aoPrevia,aoPainel};},[aoPerfil,aoPrevia,aoPainel]);
 useEffect(()=>{const mudou=()=>setTentativa(t=>t+1);addEventListener(EVENTO_PERFIL,mudou);return()=>removeEventListener(EVENTO_PERFIL,mudou);},[]);
 useEffect(()=>{
  vivo.current=true;const controle=new AbortController();
  void requisicaoSocial<Resposta>({acao:'perfil-social',completo:'1'},undefined,controle.signal).then(({perfil:p,inventario:i,painel})=>{
   if(!p)throw new Error('Não foi possível carregar seu perfil.');
   if(controle.signal.aborted)return;setPerfil(p);setEdicao(editar(p));setInventario(i||basicos());setErro('');callbacks.current.aoPerfil?.(p);if(painel)callbacks.current.aoPainel?.(painel);
  }).catch(e=>{if(!controle.signal.aborted)setErro(e.message);});
  return()=>{vivo.current=false;controle.abort();};
 },[tentativa]);
 useEffect(()=>{
  if(perfil&&edicao)callbacks.current.aoPrevia?.({...perfil,...edicao,avatar:edicao.avatar||'',banner:edicao.banner||'',compartilharAtividade:!!edicao.compartilharAtividade,visual:prova?{...visualDoPerfil(edicao),[prova.tipo]:prova.id}:visualDoPerfil(edicao)});
 },[edicao,perfil,prova]);
 const mudar=(mudanca:Partial<EdicaoPerfil>)=>{setEdicao(antes=>antes?{...antes,...mudanca}:antes);};
 async function salvar(e:React.FormEvent){
  e.preventDefault();if(!edicao||trava.current||imagemPendente)return;
  trava.current=true;setOcupado(true);setErro('');
  try{
   const {perfil:p,inventario:i}=await requisicaoSocial<Resposta>(null,{acao:'salvar-perfil-social',...edicao,visual:visualDoPerfil(edicao)});window.dispatchEvent(new Event('yokira:retrato'));
   if(!vivo.current)return;setPerfil(p);setEdicao(editar(p));setInventario(i||basicos());callbacks.current.aoPerfil?.(p);avisarPortal('Perfil salvo!');await aoSalvar?.();
  }catch(e){if(vivo.current)setErro(e instanceof Error?e.message:'Não foi possível salvar. Sua personalização continua na prévia.');}
  finally{trava.current=false;if(vivo.current)setOcupado(false);}
 }
 /** Foto e banner valem na hora: salva só eles, sem publicar o resto que ainda está sendo editado. */
 async function salvarImagem(mudanca:Partial<EdicaoPerfil>){
  mudar(mudanca);if(!perfil)return;
  try{
   const base=editar(perfil),{perfil:p}=await requisicaoSocial<Resposta>(null,{acao:'salvar-perfil-social',...base,...mudanca,visual:mudanca.visual?{...visualDoPerfil(base),capa:mudanca.visual.capa}:visualDoPerfil(base)});window.dispatchEvent(new Event('yokira:retrato'));
   if(!vivo.current)return;setPerfil(p);callbacks.current.aoPerfil?.(p);avisarPortal(mudanca.avatar||mudanca.banner?'Ficou ótimo! Imagem salva no seu perfil.':'Imagem removida.');await aoSalvar?.();
  }catch(e){if(vivo.current)setErro(e instanceof Error?e.message:'Não foi possível salvar a imagem.');}
 }
 async function excluir(){
  if(!await confirmar({titulo:'Excluir sua conta?',texto:'Seu perfil, emblemas, listas, tier lists, mensagens e publicações somem para sempre. Não dá para voltar atrás.',acao:'Excluir para sempre',perigo:true,frase:FRASE_EXCLUSAO}))return;
  setOcupado(true);
  try{await requisicaoSocial(null,{acao:'excluir-conta',frase:FRASE_EXCLUSAO});await fetch('/api/auth/sign-out',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).catch(()=>{});location.assign('/?conta=excluida');}
  catch(e){if(vivo.current){setOcupado(false);avisarPortal(e instanceof Error?e.message:'Não foi possível excluir agora.');}}
 }
 async function verificar(){
  if(!edicao||trava.current||imagemPendente)return;const versao=++versaoConsulta.current;setConsulta('Consultando disponibilidade…');
  try{const r=await requisicaoSocial<{disponivel:boolean;sugestao:string}>({acao:'handle-disponivel',handle:edicao.handle});if(vivo.current&&versao===versaoConsulta.current)setConsulta(r.disponivel?'Este @ está disponível.':`Já está em uso. Sugestão disponível: @${r.sugestao}`);}
  catch(e){if(vivo.current&&versao===versaoConsulta.current)setConsulta(e instanceof Error?e.message:'Tente novamente.');}
 }
 return <section className="social-painel perfil-editor" aria-label="Personalizar perfil">
  <nav className="segmentos perfil-partes" aria-label="O que personalizar">{PARTES.map(([id,nome,Icone])=><button key={id} type="button" aria-pressed={parte===id} onClick={()=>{setParte(id);setProva(null);}}><Icone size={16} aria-hidden="true"/>{nome}</button>)}</nav>
  {erro&&<p role="alert" className="social-erro">{erro}</p>}
  {!edicao?<p role="status">{erro?<button type="button" onClick={()=>setTentativa(t=>t+1)}>Tentar novamente</button>:'Carregando seu perfil…'}</p>:<form onSubmit={salvar} onInvalid={()=>setParte('dados')}>
   <div hidden={parte!=='imagens'}><PerfilImagensEditor edicao={edicao} ocupado={ocupado} envios={envios} aoOcupar={(tipo,ativo)=>setEnvios(v=>({...v,[tipo]:ativo}))} aoMudar={m=>void salvarImagem(m)}/></div>
   {parte==='visual'&&<PersonalizacaoPerfil valor={visualDoPerfil(edicao)} inventario={inventario} banner={edicao.banner} disabled={ocupado||imagemPendente} prova={prova?prova.tipo+prova.id:''} aoProvar={setProva} aoMudar={visual=>mudar({visual})}/>}
   <div className="perfil-cartao" hidden={parte!=='dados'}><div className="social-campos"><label>Nome público<input required={parte==='dados'} minLength={2} maxLength={60} value={edicao.nome} disabled={ocupado} onChange={e=>mudar({nome:e.target.value})}/></label>
    <label>Seu @<span className="perfil-arroba"><input required={parte==='dados'} minLength={3} maxLength={24} pattern="[a-zA-Z0-9][a-zA-Z0-9_]{2,23}" autoCapitalize="none" spellCheck={false} aria-describedby="social-handle-ajuda" value={edicao.handle} disabled={ocupado} onChange={e=>{mudar({handle:e.target.value});versaoConsulta.current++;setConsulta('');}}/><button type="button" disabled={ocupado||imagemPendente} onClick={()=>void verificar()}>Verificar</button></span></label></div>
    <p id="social-handle-ajuda" className="social-ajuda" role="status">{consulta||'De 3 a 24 letras minúsculas, números ou sublinhado.'}</p>
    <label>Biografia<textarea maxLength={280} rows={3} value={edicao.bio} disabled={ocupado} onChange={e=>mudar({bio:e.target.value})}/><small>{edicao.bio.length}/280</small></label>
   </div>
   <div className="perfil-cartao perfil-chaves" hidden={parte!=='conta'}>
    <label className="som-chave"><span><b>Perfil público</b><small>Desligado, só você e seus amigos abrem.</small></span><input type="checkbox" role="switch" checked={edicao.publico} disabled={ocupado} onChange={e=>mudar({publico:e.target.checked})}/></label>
    <label className="som-chave"><span><b>Mostrar conquistas</b><small>Seus emblemas em destaque no perfil.</small></span><input type="checkbox" role="switch" checked={edicao.mostrarConquistas} disabled={ocupado} onChange={e=>mudar({mostrarConquistas:e.target.checked})}/></label>
    <label className="som-chave"><span><b>Mostrar o que estou vendo</b><small>Anime e episódio, para quem pode abrir seu perfil.</small></span><input type="checkbox" role="switch" checked={!!edicao.compartilharAtividade} disabled={ocupado} onChange={e=>mudar({compartilharAtividade:e.target.checked})}/></label>
   </div>
   {prova&&parte==='visual'?<div className="perfil-salvar" role="status"><span><b>Provando {prova.nome}</b><small>{prova.nivel?`Nível ${prova.nivel}`:prova.descricao.replace(/\.$/,'')}</small></span><button type="button" className="button button-subtle" onClick={()=>document.querySelector('.perfil-vitrine')?.scrollIntoView({behavior:'smooth',block:'start'})}>Ver</button>{prova.yokira||prova.apoiador?<button type="button" className="button button-primary" onClick={abrirPlanos}>Planos</button>:null}<button type="button" className="button button-subtle" onClick={()=>setProva(null)}>Tirar</button></div>:mudou&&<div className="perfil-salvar" role="region" aria-label="Mudanças"><span>{imagemPendente?'Enviando a imagem…':'Mudanças não salvas'}</span><button type="button" className="button button-subtle" disabled={ocupado} onClick={()=>{setEdicao(editar(perfil!));setConsulta('');}}>Desfazer</button><button type="submit" className="button button-primary" disabled={ocupado||imagemPendente}>{ocupado?'Salvando…':'Salvar'}</button></div>}
  </form>}
  {edicao&&parte==='conta'&&<div className="perfil-cartao conta-risco"><VerificacaoIdade/>{perfil?.id.startsWith('conta:')&&<TrocarSenha/>}<MeusDados comSenha={!!perfil?.id.startsWith('conta:')}/><button type="button" className="conta-excluir" disabled={ocupado} onClick={()=>void excluir()}>Excluir minha conta</button></div>}
 </section>;
}
