'use client';
import {ImageIcon,Trash2} from 'lucide-react';
import {confirmar} from '@/lib/confirmar';
import type {EdicaoPerfil} from '@/lib/social';
import {visualDoPerfil} from '@/lib/personalizacao-perfil';
import ImagemComunidade from './imagem-comunidade';
import {AvatarComunidade} from './cartao-perfil';

type Props={edicao:EdicaoPerfil;ocupado:boolean;envios:{avatar:boolean;banner:boolean};aoOcupar:(tipo:'avatar'|'banner',ativo:boolean)=>void;aoMudar:(mudanca:Partial<EdicaoPerfil>)=>void};
export default function PerfilImagensEditor({edicao,ocupado,envios,aoOcupar,aoMudar}:Props){
 const remover=async(titulo:string,mudanca:Partial<EdicaoPerfil>)=>{if(await confirmar({titulo,acao:'Remover',perigo:true}))aoMudar(mudanca);};
 return <div className="perfil-imagens">
  <section className="perfil-cartao"><h3>Foto</h3><div className="perfil-imagem-previa" data-tipo="avatar"><AvatarComunidade nome={edicao.nome} avatar={edicao.avatar}/></div>
   <div className="perfil-imagem-acoes"><ImagemComunidade finalidade="avatar" onOcupado={ativo=>aoOcupar('avatar',ativo)} disabled={ocupado} onEnviada={avatar=>aoMudar({avatar})}/>{edicao.avatar&&<button type="button" className="perfil-remover" aria-label="Remover foto" title="Remover foto" disabled={ocupado||envios.avatar} onClick={()=>void remover('Remover sua foto?',{avatar:''})}><Trash2 size={18}/></button>}</div></section>
  <section className="perfil-cartao"><h3>Capa</h3><div className="perfil-imagem-previa" data-tipo="banner">{edicao.banner?<img src={edicao.banner} alt="Prévia da sua capa"/>:<ImageIcon size={30} aria-hidden="true"/>}</div>
   <div className="perfil-imagem-acoes"><ImagemComunidade finalidade="banner" onOcupado={ativo=>aoOcupar('banner',ativo)} disabled={ocupado} onEnviada={banner=>aoMudar({banner,visual:{...visualDoPerfil(edicao),capa:'pessoal'}})}/>{edicao.banner&&<button type="button" className="perfil-remover" aria-label="Remover capa" title="Remover capa" disabled={ocupado||envios.banner} onClick={()=>void remover('Remover sua capa?',{banner:'',visual:{...visualDoPerfil(edicao),capa:'origem'}})}><Trash2 size={18}/></button>}</div></section>
  <p className="social-ajuda">Foto ou GIF de até 60 MB. Você ajusta antes de enviar.</p>
 </div>;
}
