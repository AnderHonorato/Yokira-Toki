import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extrairPlayerPublicado, buscarFontesAnime } from './busca-fontes-anime.ts';

test('captura iframe oficial publicado dentro da opção de player', () => {
 const html = '<div id="option-1" src="https://player.example/embed/123"><iframe data-src="https://player.example/embed/123"></iframe></div>';
 assert.equal(extrairPlayerPublicado(html,'https://animesonlinecc.to/episodio/naruto/'),'https://player.example/embed/123');
});
test('aceita lazy iframe e não tenta extrair fontes de vídeo', () => {
 const html = '<iframe data-litespeed-src="//player.example/embed/ep-2"></iframe><script>var file="https://cdn.example/video.m3u8"</script>';
 assert.equal(extrairPlayerPublicado(html,'https://animesbrasil.app/episodio/naruto-2'),'https://player.example/embed/ep-2');
});
test('ignora URLs inseguras e não usa iframe de outro site em HTTP', () => {
 const html = '<iframe src="http://player.example/embed/1"></iframe><iframe src="https://127.0.0.1/admin"></iframe><iframe src="https://user:pass@player.example/embed/2"></iframe>';
 assert.equal(extrairPlayerPublicado(html,'https://superanimes.cyou/episodio/one-piece'),null);
});
test('consulta adaptadores específicos, abre a página do episódio e retorna iframe publicado', async () => {
 const chamadas=[];
 const fakeFetch=async input=>{
  const url=new URL(String(input)); chamadas.push(url.href);
  if(/\/(episodio|video)\//.test(url.pathname))
   return new Response('<div id="option-1"><iframe src="https://player.example/embed/ep-1"></iframe></div>',{status:200});
  if(url.hostname.includes('superanimes.cyou')) return new Response('<a href="/episodio/one-piece-ep-1">One Piece Episódio 1</a>',{status:200});
  if(url.hostname.includes('animesbrasil.app')) return new Response('<a href="/episodio/one-piece-ep-1">One Piece Episódio 1</a>',{status:200});
  if(url.hostname.includes('animesonlinecc.to')) return new Response('<a href="/anime/one-piece">One Piece</a>',{status:200});
  if(url.hostname.includes('animesdigital.org')) return new Response('<a href="/anime/a/one-piece">One Piece</a>',{status:200});
  if(url.pathname.includes('/anime/a/')) return new Response('<div class="item_ep"><a href="/video/a/one-piece-ep-1">One Piece Episódio 1</a></div>',{status:200});
  if(url.pathname.includes('/anime/')) return new Response('<div class="episodios"><a href="/episodio/one-piece-ep-1">One Piece Episódio 1</a></div>',{status:200});
  return new Response('',{status:404});
 };
 const itens=await buscarFontesAnime('One Piece Episódio 1',fakeFetch);
 assert.equal(itens.length,4);
 assert.ok(itens.every(x=>x.estado==='incorporavel' && x.embedUrl==='https://player.example/embed/ep-1'));
 assert.equal(chamadas.length,10);
});
test('não segue redirecionamento do provedor para domínio externo', async () => {
 const fakeFetch=async()=>new Response(null,{status:302,headers:{location:'https://169.254.169.254/latest/meta-data/'}});
 await assert.rejects(()=>buscarFontesAnime('One Piece',fakeFetch),/Redirecionamento para domínio não autorizado/);
});
test('recusa consulta vazia sem acessar a rede',async()=>{
 let calls=0;
 await assert.rejects(()=>buscarFontesAnime(' ',async()=>{calls++;return new Response('');}),/Digite/);
 assert.equal(calls,0);
});
