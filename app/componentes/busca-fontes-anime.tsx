'use client';
import { useState } from 'react';
import './busca-fontes-anime.css';
type Resultado = { provedor:string; titulo:string; url:string; embedUrl:string|null; resumo:string; estado:'incorporavel'|'somente-origem' };
type Props = { onSelecionar:(item:Resultado)=>void; disabled?:boolean };
export function BuscaFontesAnime({onSelecionar,disabled=false}:Props) {
 const [consulta,setConsulta]=useState(''); const [resultados,setResultados]=useState<Resultado[]>([]);
 const [carregando,setCarregando]=useState(false); const [erro,setErro]=useState('');
 async function pesquisar() {
  if(carregando||consulta.trim().length<2)return;
  setCarregando(true);setErro('');setResultados([]);
  try {
   const resposta=await fetch('/api/fontes-anime?q='+encodeURIComponent(consulta.trim()),{cache:'no-store'});
   const dados=await resposta.json() as {resultados?:Resultado[];erro?:string};
   if(!resposta.ok)throw new Error(dados.erro||'Não foi possível pesquisar.');
   setResultados(dados.resultados||[]);if(!dados.resultados?.length)setErro('Nenhum episódio compatível encontrado nas fontes consultadas.');
  } catch(falha){setErro(falha instanceof Error?falha.message:'Falha na pesquisa.');}
  finally{setCarregando(false);}
 }
 return <section className="busca-fontes-anime" aria-label="Encontrar player de episódio">
  <div><h3>Encontrar episódio na internet</h3><p>Os adaptadores consultam cada site, abrem a página pública do episódio e identificam somente o iframe que o próprio site publicou.</p></div>
  <div className="busca-fontes-anime-form">
   <label>Anime / episódio<input value={consulta} maxLength={120} onChange={evento=>setConsulta(evento.target.value)} onKeyDown={evento=>{if(evento.key==='Enter'){evento.preventDefault();void pesquisar();}}} placeholder="Ex.: Frieren episódio 12"/></label>
   <button type="button" className="button button-primary" onClick={()=>void pesquisar()} disabled={disabled||carregando||consulta.trim().length<2}>{carregando?'Buscando nos sites…':'Buscar players'}</button>
  </div>
  {erro&&<p role="status">{erro}</p>}
  {!!resultados.length&&<ul>{resultados.map(item=><li key={item.url}>
   <div><strong>{item.titulo}</strong><small>{item.provedor} · {item.resumo}</small></div>
   {item.embedUrl?<button type="button" className="button button-subtle" disabled={disabled} onClick={()=>onSelecionar(item)}>Adicionar player</button>:<a href={item.url} target="_blank" rel="noopener noreferrer">Abrir origem</a>}
  </li>)}</ul>}
  <p className="busca-fontes-nota">Só são incorporados players HTTPS publicados na página. O RedeCanais informa cobrança de créditos por episódio, por isso não é consultado automaticamente. Fontes com acesso pago, login ou bloqueio de incorporação não são contornadas.</p>
 </section>;
}