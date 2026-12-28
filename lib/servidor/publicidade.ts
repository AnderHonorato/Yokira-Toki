import { env } from 'cloudflare:workers';

export type Publicidade = { cliente: string; bloco: string };

const variaveis = () => env as unknown as Record<string, string | undefined>;

/** ID de editor do AdSense (ca-pub-…), ou nulo quando não configurado. */
export function clienteAdsense(): string | null {
  const cliente = variaveis().ADSENSE_CLIENT?.trim() || '';
  return /^ca-pub-\d{10,20}$/.test(cliente) ? cliente : null;
}

export function obterPublicidade(): Publicidade | null {
  const cliente = clienteAdsense();
  const bloco = variaveis().ADSENSE_BLOCO?.trim() || '';
  return cliente && /^\d{6,20}$/.test(bloco) ? { cliente, bloco } : null;
}

export function emailContato(): string | null {
  const email = variaveis().CONTATO_EMAIL?.trim() || '';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}
