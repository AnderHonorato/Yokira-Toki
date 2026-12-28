import { env } from 'cloudflare:workers';
import type { SiteConfig } from '../site-config';

export type Publicidade = { cliente: string; bloco: string; meio: string };
type Site = Pick<SiteConfig, 'anuncios'>;
const variaveis = () => env as unknown as Record<string, string | undefined>;

/** ID de editor do AdSense (ca-pub-…), do editor do site ou das variáveis do servidor. */
export function clienteAdsense(site?: Site): string | null {
  const cliente = site?.anuncios.cliente || variaveis().ADSENSE_CLIENT?.trim() || '';
  return /^ca-pub-\d{10,20}$/.test(cliente) ? cliente : null;
}
export function obterPublicidade(site?: Site): Publicidade | null {
  const cliente = clienteAdsense(site), valido = (v = '') => /^\d{6,20}$/.test(v) ? v : '';
  const bloco = valido(site?.anuncios.bloco) || valido(variaveis().ADSENSE_BLOCO?.trim()), meio = valido(site?.anuncios.meio);
  return cliente && (bloco || meio) ? { cliente, bloco, meio } : null;
}
export function emailContato(): string | null {
  const email = variaveis().CONTATO_EMAIL?.trim() || '';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}
