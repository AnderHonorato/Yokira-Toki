import {cache} from 'react';
import type {Metadata} from 'next';
import Portal from './portal';
import {getDb} from '../db';
import {obterAcervo} from '../lib/servidor/catalogo-administrativo';
import {obterAparencia} from '../lib/servidor/aparencia';
import {catalogo,editoriais} from '../lib/catalogo';
import {lerSite} from '../lib/servidor/site';
import {SITE_PADRAO,sitePublico} from '../lib/site-config';
import {obterPublicidade} from '../lib/servidor/publicidade';

export const dynamic='force-dynamic';

/** Uma leitura por visita; sem banco, vale o site de fábrica. */
const obterSite=cache(async()=>{try{return await lerSite(getDb());}catch{return SITE_PADRAO;}});
export async function generateMetadata():Promise<Metadata>{
 const {nome,descricao}=await obterSite();
 return {title:nome,description:descricao,...(nome===SITE_PADRAO.nome?{}:{appleWebApp:{capable:true,title:nome,statusBarStyle:'black-translucent'}})};
}

export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const recebidos=await searchParams;
 const parametros=new URLSearchParams();
 for(const [chave,valor] of Object.entries(recebidos||{})){
  const primeiro=Array.isArray(valor)?valor[0]:valor;
  if(primeiro!==undefined)parametros.set(chave,primeiro);
 }
 // Se o banco falhar, o site abre com o acervo que vem no próprio código.
 const [acervoInicial,aparenciaInicial,site]=await Promise.all([
  (async()=>obterAcervo(getDb()))().catch(()=>{console.error('ACERVO-03');return {catalogo,editoriais};}),
  (async()=>obterAparencia(getDb()))().catch(()=>undefined),
  obterSite(),
 ]);
 return <Portal siteInicial={sitePublico(site)} parametrosIniciais={parametros.toString()} acervoInicial={acervoInicial} aparenciaInicial={aparenciaInicial} publicidade={obterPublicidade()}/>;
}
