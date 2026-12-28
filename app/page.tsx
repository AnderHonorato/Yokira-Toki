import Portal from './portal';
import {getDb} from '../db';
import {obterAcervo} from '../lib/servidor/catalogo-administrativo';
import {obterAparencia} from '../lib/servidor/aparencia';
import {catalogo,editoriais} from '../lib/catalogo';
import {obterPublicidade} from '../lib/servidor/publicidade';

export const dynamic='force-dynamic';

export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const recebidos=await searchParams;
 const parametros=new URLSearchParams();
 for(const [chave,valor] of Object.entries(recebidos||{})){
  const primeiro=Array.isArray(valor)?valor[0]:valor;
  if(primeiro!==undefined)parametros.set(chave,primeiro);
 }
 // Se o banco falhar, o site abre com o acervo que vem no próprio código.
 const [acervoInicial,aparenciaInicial]=await Promise.all([
  (async()=>obterAcervo(getDb()))().catch(()=>{console.error('ACERVO-03');return {catalogo,editoriais};}),
  (async()=>obterAparencia(getDb()))().catch(()=>undefined),
 ]);
 return <Portal parametrosIniciais={parametros.toString()} acervoInicial={acervoInicial} aparenciaInicial={aparenciaInicial} publicidade={obterPublicidade()}/>;
}
