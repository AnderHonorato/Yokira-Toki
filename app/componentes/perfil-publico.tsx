'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PerfilSocial } from '@/lib/social';
import { requisicaoSocial } from '@/lib/social-cliente';
import PerfilVitrine from './perfil-vitrine';
import VitrineDestaques from './vitrine-destaques';
import AcoesAmizade from './acoes-amizade';
import { Scale } from 'lucide-react';
import CompararEstante from './comparar-estante';
import Mural from './mural';
import Modulo from './modulo';
import { TiersPerfil } from './tier-lists';
import type { Titulo } from './catalogo';
import './social.css';
import './perfil-publico.css';
type Props = { catalogo: Titulo[]; moderador?: boolean; handle: string; usuarioId?: string; navegar?: (pagina: string, params?: Record<string,string>) => void };
export default function PerfilPublico(props: Props) { return <Perfil key={`${props.usuarioId || 'visitante'}:${props.handle}`} {...props}/>; }
function Perfil({ catalogo, moderador, handle, usuarioId, navegar }: Props) {
 const [comparar, setComparar] = useState(false);
 const [perfil, setPerfil] = useState<PerfilSocial | null>(null), [erro, setErro] = useState(''), [carregando, setCarregando] = useState(true), [aba, setAba] = useState<'emblemas' | 'tier' | 'mural' | null>(null);
 const vivo = useRef(true), versao = useRef(0);
 const carregar = useCallback(async () => {
  const atual = ++versao.current;
  try {
   const r = await requisicaoSocial<{perfil:PerfilSocial}>({acao:'perfil-publico',handle});
   if (vivo.current && atual === versao.current) {setPerfil(r.perfil);setErro('');}
  } catch(e) { if(vivo.current && atual === versao.current) {setPerfil(null);setErro(e instanceof Error ? e.message : 'Não foi possível abrir o perfil.');} }
  finally { if(vivo.current && atual === versao.current)setCarregando(false); }
 },[handle]);
 useEffect(() => { vivo.current=true;queueMicrotask(()=>{if(vivo.current)void carregar();});return()=>{vivo.current=false;}; },[carregar]);
 return <section className="perfil-publico-pagina" aria-label="Perfil da comunidade">
  {carregando&&<div className="perfil-publico-estado" role="status">Carregando perfil…</div>}
  {erro&&<div className="social-painel perfil-publico-estado"><p role="alert" className="social-erro">{erro}</p><button type="button" onClick={()=>void carregar()}>Tentar novamente</button></div>}
  {perfil&&<>
   <PerfilVitrine perfil={perfil} acoes={<>
    {usuarioId&&perfil.relacao!=='proprio'&&<AcoesAmizade pessoa={perfil} atualizar={carregar}/>}
    {perfil.relacao==='amigo'&&perfil.mostrarConquistas&&<button type="button" onClick={()=>setComparar(true)}><Scale size={17}/>Comparar</button>}
    {perfil.relacao==='proprio'&&navegar&&<button type="button" onClick={()=>navegar('perfil')}>Editar perfil</button>}
    {!usuarioId&&navegar&&<button type="button" onClick={()=>navegar('perfil')}>Entrar para adicionar</button>}
   </>}/>
   {comparar&&<CompararEstante handle={perfil.handle} fechar={()=>setComparar(false)}/>}
   {(()=>{const temEmblemas=perfil.mostrarConquistas&&perfil.conquistas.some(c=>c.obtidaEm!==null),atual=aba||(temEmblemas?'emblemas':'mural');return navegar&&<><nav className="segmentos" aria-label="Seções do perfil">{([['emblemas','Emblemas'],['tier','Tier lists'],['mural','Mural']] as const).filter(([id])=>id!=='emblemas'||temEmblemas).map(([id,nome])=><button type="button" key={id} aria-pressed={atual===id} onClick={()=>setAba(id)}>{nome}</button>)}</nav>
   <Modulo key={atual} area={atual==='tier'?'tier':'perfil'} compacto>{atual==='emblemas'?<VitrineDestaques conquistas={perfil.conquistas}/>:atual==='tier'?<TiersPerfil handle={perfil.handle} proprio={perfil.relacao==='proprio'} catalogo={catalogo} navegar={navegar}/>:<Mural handle={perfil.handle} nome={perfil.nome} usuarioId={usuarioId||''} moderador={moderador} catalogo={catalogo} navegar={navegar}/>}</Modulo></>;})()}
  </>}
 </section>;
}
