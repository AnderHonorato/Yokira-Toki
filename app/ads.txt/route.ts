import { clienteAdsense } from '../../lib/servidor/publicidade';

export const dynamic = 'force-dynamic';

export function GET() {
  const cliente = clienteAdsense();
  if (!cliente) return new Response('Not found', { status: 404 });
  return new Response(`google.com, ${cliente.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
