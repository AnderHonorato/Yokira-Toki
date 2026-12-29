/* eslint-disable @next/next/no-html-link-for-pages -- Página de texto, sem navegação interna do portal. */
import Documento, { metadadosDocumento } from '../documento';
import { obterSite } from '../pagina';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => metadadosDocumento('termos', 'Termos de uso', 'As regras para usar o site e participar da comunidade.');
export default async function Termos() {
 const { nome } = await obterSite();
 return <Documento atual="termos" titulo="Termos de uso">
  <p>Ao usar o {nome}, você concorda com as regras abaixo.</p>
  <h2>Sua conta</h2><p>Guarde sua senha e não use o nome ou a foto de outra pessoa. Você responde pelo que publica e pode excluir a conta quando quiser.</p>
  <h2>Convivência</h2><p>Não são permitidos assédio, discriminação, ameaças, conteúdo sexual, spam, golpes nem exposição de dados de outras pessoas. Marque spoilers.</p>
  <h2>Moderação</h2><p>A equipe pode apagar conteúdo, silenciar, advertir ou suspender quem descumprir as regras. As conversas públicas podem ser lidas pela moderação.</p>
  <h2>O que você publica</h2><p>O conteúdo continua seu. Você permite que ele apareça no site enquanto estiver publicado e garante que tem direito de publicá-lo.</p>
  <h2>Obras de terceiros</h2><p>Nomes, imagens e marcas pertencem aos seus donos. Pedidos de retirada são recebidos pela página de <a href="/contato">contato</a>.</p>
  <h2>Emblemas, níveis e jogos</h2><p>São só diversão: não têm valor em dinheiro e não podem ser vendidos ou trocados.</p>
  <h2>Mudanças</h2><p>O site pode mudar, ficar fora do ar ou atualizar estes termos. A versão que vale é sempre a desta página.</p>
 </Documento>;
}
