/* eslint-disable @next/next/no-html-link-for-pages -- Volta ao início com a página recarregada. */
import Documento, { metadadosDocumento } from '../documento';
import { obterSite } from '../pagina';
import { clienteAdsense, emailContato } from '../../lib/servidor/publicidade';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => metadadosDocumento('privacidade', 'Política de privacidade', 'Quais dados guardamos, para que servem e como você decide sobre eles.');

export default async function Privacidade() {
  const site = await obterSite(), anuncios = clienteAdsense(site);
  const email = site.buscadores.contato || emailContato();
  return (
    <Documento atual="privacidade" titulo="Política de privacidade">
      <h2>Quem cuida dos seus dados</h2>
      <p>O Yōkira é o responsável pelos dados usados neste site.{email ? <> Fale com a gente por <a href={'mailto:' + email}>{email}</a>.</> : ' Fale com a equipe pela administração do site.'}</p>
      <h2>O que guardamos e por quê</h2>
      <ul>
        <li><b>Conta:</b> nome, e-mail e senha embaralhada, para você entrar. Se usar outro serviço para entrar, recebemos dele o nome e o e-mail.</li>
        <li><b>Segurança:</b> endereço de internet e navegador de cada entrada, para reconhecer acessos estranhos e barrar robôs.</li>
        <li><b>Seu perfil e sua lista:</b> foto, descrição, animes, notas, episódios vistos, tempo assistido e conquistas, para o site funcionar do seu jeito.</li>
        <li><b>O que você publica:</b> mensagens, comentários, recados e imagens. Mensagens privadas aparecem só para vocês dois; a equipe lê apenas o trecho que alguém denunciar.</li>
        <li><b>Planos:</b> qual plano você avisou que pagou e até quando vale. Não recebemos dados de cartão nem de banco.</li>
      </ul>
      <p>Usamos esses dados para prestar o serviço que você pediu, para manter o site seguro e, quando for o caso, com a sua permissão. Não vendemos dados.</p>
      <h2>Por quanto tempo</h2>
      <p>Enquanto a conta existir. Ao excluir a conta, seus dados saem do site na hora. Cópias de segurança e registros de moderação sem o seu nome podem durar mais um pouco, só para recuperar o site ou cumprir a lei. Cada entrada na conta vence em até 7 dias sem uso.</p>
      <h2>Com quem dividimos</h2>
      <p>O site fica hospedado na Cloudflare, que guarda os dados e pode processá-los fora do Brasil. Os avisos no aparelho passam pelo serviço do seu navegador, sem o texto da mensagem. Fora isso, só entregamos dados se a lei obrigar.</p>
      <h2>Menores de idade</h2>
      <p>Crianças e adolescentes devem usar o site com a autorização e o acompanhamento de um responsável, que pode pedir a exclusão da conta.</p>
      <h2>Cookies e armazenamento</h2>
      <p>Usamos cookies para manter sua sessão e o armazenamento do navegador para lembrar idioma, tema e suas escolhas. Esses são necessários para o site funcionar.</p>
      <p>Você decide sobre os demais na primeira visita e pode mudar de ideia quando quiser em “Ajustes”, no rodapé.</p>
      <h2>Chat</h2>
      <p>As mensagens do chat global são apagadas sozinhas depois do prazo mostrado na conversa.</p>
      <h2>Câmera e verificação de idade</h2>
      <p>Só pedimos a câmera quando você escolhe tirar a foto do perfil ou verificar a idade. Na verificação, a leitura do rosto acontece no seu aparelho: a foto e a idade estimada não são enviadas nem guardadas. Registramos apenas se a verificação passou e a data. A estimativa pode errar e não comprova a idade.</p>
      <h2>Som e notificações</h2>
      <p>O som ambiente e os avisos do aparelho só ligam com a sua permissão. As escolhas ficam guardadas no seu navegador.</p>
      <h2>Contas e segurança</h2>
      <p>No cadastro e na entrada fazemos uma verificação contra robôs. Você pode excluir sua conta em Perfil, Personalizar, Conta e segurança.</p>
      <p>Alguns episódios tocam pelo YouTube. O vídeo só é carregado quando você aperta play e, a partir daí, valem os <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">termos do YouTube</a> e a <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">política de privacidade do Google</a>.</p>
      {anuncios && (<>
        <h2>Publicidade</h2>
        <p>Exibimos anúncios do Google AdSense. O Google e seus parceiros podem usar cookies para mostrar anúncios com base em visitas anteriores a este e a outros sites. Se você não permitir os cookies de anúncios, pedimos ao Google anúncios sem personalização, que ainda podem usar cookies para contagem e segurança. Você também pode desativar a publicidade personalizada nas <a href="https://adssettings.google.com" target="_blank" rel="noreferrer">configurações de anúncios do Google</a>.</p>
      </>)}
      <h2>Seus direitos</h2>
      <p>Pela LGPD, você pode saber o que guardamos, corrigir, levar uma cópia, apagar e retirar permissões. Quase tudo está em Perfil, Personalizar, Conta e segurança: <b>Baixar meus dados</b>, <b>Sair de todos os aparelhos</b> e <b>Excluir minha conta</b>.</p>
      <p>Para outros pedidos{email ? <>, escreva para <a href={'mailto:' + email}>{email}</a></> : ', fale com a equipe'}. Se não ficar satisfeito com a resposta, você pode procurar a Autoridade Nacional de Proteção de Dados (ANPD).</p>
    </Documento>
  );
}
