/** Logins sociais: aparecem sozinhos quando as duas chaves existem na hospedagem. */
export const PROVEDORES = [
 { id: 'google', nome: 'Google', prefixo: 'GOOGLE', painel: 'https://console.cloud.google.com/apis/credentials' },
 { id: 'twitter', nome: 'X', prefixo: 'X', painel: 'https://developer.x.com/en/portal/dashboard' },
 { id: 'github', nome: 'GitHub', prefixo: 'GITHUB', painel: 'https://github.com/settings/developers' },
 { id: 'discord', nome: 'Discord', prefixo: 'DISCORD', painel: 'https://discord.com/developers/applications' },
 { id: 'facebook', nome: 'Facebook', prefixo: 'FACEBOOK', painel: 'https://developers.facebook.com/apps' },
 { id: 'apple', nome: 'Apple', prefixo: 'APPLE', painel: 'https://developer.apple.com/account/resources' },
 { id: 'microsoft', nome: 'Microsoft', prefixo: 'MICROSOFT', painel: 'https://entra.microsoft.com' },
 { id: 'twitch', nome: 'Twitch', prefixo: 'TWITCH', painel: 'https://dev.twitch.tv/console/apps' },
] as const;
export type ProvedorId = typeof PROVEDORES[number]['id'];
export const ehProvedor = (id: unknown): id is ProvedorId => PROVEDORES.some(p => p.id === id);
const ERROS: Record<string, string> = {
 account_not_linked: 'Esse e-mail já tem uma conta. Entre com o método usado no cadastro.',
 signup_disabled: 'Novos cadastros estão fechados no momento.',
 access_denied: 'O acesso foi cancelado.',
 email_not_found: 'Essa conta não informou um e-mail.',
};
export const erroProvedor = (codigo: string | null) => codigo ? ERROS[codigo] || 'Não foi possível entrar por esse serviço. Tente de novo.' : '';
/** Volta do login: apenas caminhos internos. */
export function retornoSeguro(valor: unknown) {
 const padrao = '/?p=perfil';
 if (typeof valor !== 'string' || valor.length > 400 || !/^\/(?!\/)/.test(valor) || /[\\\u0000-\u001f\u007f]/.test(valor)) return padrao;
 try {
  const url = new URL(valor, 'https://app.local');
  return url.origin === 'https://app.local' && url.pathname === '/' ? '/' + url.search + url.hash : padrao;
 } catch { return padrao; }
}
