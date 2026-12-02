'use client';
import { useState } from 'react';
import './busca-fontes-anime.css';
type Resultado = { provedor: string; titulo: string; url: string; resumo: string };
export function BuscaFontesAnime() {
 const [consulta,setConsulta]=useState(''); const [resultados,setResultados]=useState<Resultado[]>([]);
 const [carregando,setCarregando]=useState(false); const [erro,setErro]=useState('');
 async function pesquisar(evento:React.FormEvent) {
  evento.preventDefault(); if(carregando||consulta.trim().length<2)return;
  setCarregando(true);setErro('');setResultados([]);
  try {
   const resposta=await fetch('/api/fontes-anime?q='+encodeURIComponent(consulta.trim()),{cache:'no-store'});
   const dados=await resposta.json() as {resultados?:Resultado[];erro?:string};
   if(!resposta.ok)throw new Error(dados.erro||'Não foi possível pesquisar.');
   setResultados(dados.resultados||[]);if(!dados.resultados?.length)setErro('Nenhuma página encontrada nos provedores consultados.');
  } catch(falha){setErro(falha instanceof Error?falha.message:'Falha na pesquisa.');}
  finally{setCarregando(false);}
 }
 return <section className="busca-fontes-anime" aria-label="Descobrir fontes externas de anime">
  <h3>Descobrir fontes na internet</h3>
  <p>Pesquisa paralela por páginas públicas do anime. Os resultados são links externos para revisão; o Yokira não baixa vídeos nem extrai arquivos de mídia.</p>
  <form onSubmit={evento=>void pesquisar(evento)}>
   <label>Anime ou episódio<input value={consulta} maxLength={120} onChange={evento=>setConsulta(evento.target.value)} placeholder="Ex.: Frieren episódio 12"/></label>
   <button className="button button-primary" disabled={carregando||consulta.trim().length<2}>{carregando?'Pesquisando…':'Pesquisar fontes'}</button>
  </form>
  {erro&&<p role="status">{erro}</p>}
  {!!resultados.length&&<ul>{resultados.map(item=><li key={item.url}><div><strong>{item.titulo}</strong><small>{item.provedor}{item.resumo?' · '+item.resumo:''}</small></div><a href={item.url} target="_blank" rel="noopener noreferrer">Abrir página</a></li>)}</ul>}
  {!!resultados.length&&<p className="busca-fontes-nota">Para incorporar, use somente o endereço de embed/player que o próprio provedor disponibilizar e permitir. Cole esse endereço no campo “Player incorporado” do episódio.</p>}
 </section>;
}