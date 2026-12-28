import { clienteAdsense, emailContato } from '../../lib/servidor/publicidade';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Privacidade · Yokira' };

export default function Privacidade() {
  const anuncios = clienteAdsense();
  const email = emailContato();
  return (
    <main className="main-container" style={{ maxWidth: 760 }}>
      <p><a href="/">← Voltar ao Yokira</a></p>
      <h1>Política de privacidade</h1>
      <h2>Dados que guardamos</h2>
      <p>Ao criar uma conta, guardamos os dados de acesso e de perfil que você informa, sua lista, seu progresso de exibição e o que você publica na comunidade, nas salas e no chat, inclusive imagens.</p>
      <h2>Cookies e armazenamento</h2>
      <p>Usamos cookies para manter sua sessão e o armazenamento do navegador para lembrar idioma e tema.</p>
      {anuncios && (<>
        <h2>Publicidade</h2>
        <p>Exibimos anúncios do Google AdSense. O Google e seus parceiros podem usar cookies para mostrar anúncios com base em visitas anteriores a este e a outros sites. Você pode desativar a publicidade personalizada nas <a href="https://adssettings.google.com" target="_blank" rel="noreferrer">configurações de anúncios do Google</a>.</p>
      </>)}
      <h2>Seus direitos</h2>
      <p>Pela LGPD, você pode pedir acesso, correção ou exclusão dos seus dados.{email && <> Escreva para <a href={'mailto:' + email}>{email}</a>.</>}</p>
    </main>
  );
}
