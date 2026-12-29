/** Marca posta em cada script que o próprio servidor escreveu. Na entrega, vira um código sorteado para aquela visita. */
const MARCA = '__CODIGO_DA_VISITA__';
export const marcarScripts = (html: string) => html.includes(MARCA) ? html : html.replace(/<(script|link rel="modulepreload")(?=[\s>])/g, `<$1 nonce="${MARCA}"`);
/** Só roda na página o script que traz o código da visita, e o que ele mesmo carregar. Texto injetado por alguém não tem como adivinhar. */
const politica = (codigo: string, anuncios: boolean) => [
  "default-src 'self'", `script-src 'nonce-${codigo}' 'strict-dynamic' 'wasm-unsafe-eval'${anuncios ? " 'unsafe-eval'" : ''} 'unsafe-inline' https:`, "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline' https:", "img-src 'self' data: blob: https:", "font-src 'self' data: https:", "media-src 'self' data: blob: https:",
  "connect-src 'self' data: blob: https:", "frame-src 'self' https:", "worker-src 'self' blob:", "manifest-src 'self'", "form-action 'self'", "frame-ancestors 'self'", "base-uri 'self'", "object-src 'none'",
].join('; ');
export async function trancarScripts(resposta: Response): Promise<Response> {
  if (!resposta.headers.get('content-type')?.includes('text/html') || !resposta.body) return resposta;
  const codigo = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))), html = marcarScripts(await resposta.text());
  const cabecalhos = new Headers(resposta.headers); cabecalhos.delete('content-length');
  cabecalhos.set('Content-Security-Policy', politica(codigo, /ca-pub-\d{10}/.test(html)));
  return new Response(html.replaceAll(MARCA, codigo), { status: resposta.status, statusText: resposta.statusText, headers: cabecalhos });
}
