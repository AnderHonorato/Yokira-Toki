import { redeDoIp } from '../lib/servidor/autenticacao-entrada';

export type Limites = { LIMITE_VISITA?: RateLimit; LIMITE_FALHA?: RateLimit };
/** Bem acima do que uma casa inteira usa: segura robô que baixa o site todo, não gente. Vídeos e imagens não contam. */
export async function passouDoLimite(request: Request, env: Limites): Promise<Response | null> {
  const url = new URL(request.url);
  if (/^\/api\/(midia|comunidade\/imagens)\//.test(url.pathname)) return null;
  const rede = redeDoIp(request.headers.get('cf-connecting-ip') || 'sem-ip');
  const resultado = await env.LIMITE_VISITA?.limit({ key: rede }).catch(() => null);
  if (!resultado || resultado.success) return null;
  const cabecalhos = { 'Retry-After': '60', 'Cache-Control': 'no-store' }, texto = 'Calma, ninja! Foram muitos acessos de uma vez. Espere um minutinho.';
  if (url.pathname.startsWith('/api/')) return Response.json({ erro: texto }, { status: 429, headers: cabecalhos });
  return new Response(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Yōkira</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:20px;text-align:center;padding:24px;box-sizing:border-box;background:#080b13;color:#e8ecf8;font:18px/1.5 system-ui"><img src="/marca/emblema-180.png" alt="" width="96" height="96" style="margin:auto"><p style="margin:0;max-width:22em">${texto}</p>`, { status: 429, headers: { ...cabecalhos, 'Content-Type': 'text/html; charset=utf-8' } });
}
