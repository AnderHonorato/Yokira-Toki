/* eslint-disable @next/next/no-html-link-for-pages -- Página de texto, sem navegação interna do portal. */
import Documento, { metadadosDocumento } from '../documento';
import { obterSite } from '../pagina';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => metadadosDocumento('sobre', 'Sobre', 'O que é o site, o que você encontra aqui e como ele se mantém.');
export default async function Sobre() {
 const { nome } = await obterSite();
 return <Documento atual="sobre" titulo={`Sobre o ${nome}`}>
  <p>O {nome} é um ponto de encontro para quem gosta de anime. Aqui você descobre títulos, organiza o que está assistindo e conversa com outros fãs.</p>
  <h2>O que dá para fazer</h2>
  <p>Explore o <a href="/acervo">acervo</a> por gênero, ano e nota, acompanhe a <a href="/agenda">agenda</a>, leia o <a href="/editorial">editorial</a>, monte tier lists e playlists, participe de clubes e ganhe emblemas pelo caminho.</p>
  <h2>De onde vêm as informações</h2>
  <p>Notas e dados técnicos dos títulos têm como referência o <a href="https://anilist.co" target="_blank" rel="noreferrer">AniList</a>. Nomes, imagens e marcas das obras pertencem aos seus donos.</p>
  <h2>Como o site se mantém</h2>
  <p>Com publicidade discreta, nunca dentro do player. Se algo incomodar, <a href="/contato">conte para a gente</a>.</p>
 </Documento>;
}
