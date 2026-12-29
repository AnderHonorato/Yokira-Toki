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
      <h2>Dados que guardamos</h2>
      <p>Ao criar uma conta, guardamos os dados de acesso e de perfil que você informa, sua lista, seu progresso de exibição e o que você publica na comunidade, nas salas e no chat, inclusive imagens.</p>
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
      <p>Pela LGPD, você pode pedir acesso, correção ou exclusão dos seus dados.{email && <> Escreva para <a href={'mailto:' + email}>{email}</a>.</>}</p>
    </Documento>
  );
}
