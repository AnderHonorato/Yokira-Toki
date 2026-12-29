import { clienteAdsense } from '../../lib/servidor/publicidade';
import { obterSite } from '../pagina';

export const dynamic = 'force-dynamic';

export async function GET() {
  const cliente = clienteAdsense(await obterSite());
  if (!cliente) return new Response('Not found', { status: 404 });
  return new Response(`google.com, ${cliente.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
