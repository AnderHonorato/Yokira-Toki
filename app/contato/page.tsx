/* eslint-disable @next/next/no-html-link-for-pages -- Página de texto, sem navegação interna do portal. */
import BotaoCopiar from '../componentes/botao-copiar';
import Documento, { metadadosDocumento } from '../documento';
import { obterSite } from '../pagina';
import { emailContato } from '../../lib/servidor/publicidade';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => metadadosDocumento('contato', 'Contato', 'Fale com a equipe: dúvidas, sugestões, privacidade e direitos autorais.');
export default async function Contato() {
 const email = (await obterSite()).buscadores.contato || emailContato();
 return <Documento atual="contato" titulo="Contato">
  {email ? <p>Escreva para <a href={'mailto:' + email} data-copiavel>{email}</a> <BotaoCopiar texto={email}/></p> : <p>Fale com a equipe pelo <a href="/forum">fórum</a>.</p>}
  <h2>Direitos autorais</h2>
  <p>Se você representa o dono de uma obra e quer a retirada de um conteúdo, envie o endereço da página, o nome da obra e a comprovação de que pode falar por ela. Analisamos e retiramos o que for devido.</p>
  <h2>Privacidade</h2>
  <p>Para acessar, corrigir ou apagar seus dados, veja a <a href="/privacidade">política de privacidade</a>. A exclusão da conta fica em Perfil, Personalizar, Conta e segurança.</p>
  <h2>Alguém passou do limite?</h2>
  <p>Use o botão de denúncia na própria publicação. A moderação recebe na hora.</p>
 </Documento>;
}
