'use client';
import { areaDaAcao, codigoErro, erroCompleto, type Area, type Motivo } from './erros';

type Pedir = (entrada: RequestInfo | URL, opcoes?: RequestInit) => Promise<Response>;
let original: Pedir | null = null;
const vistos = new Map<string, number>();
/** Conta a falha para o painel, no máximo uma vez por minuto para cada código. */
export function registrarFalha(area: Area, motivo: Motivo, detalhe = '') {
 const codigo = codigoErro(area, motivo), agora = Date.now();
 if (motivo === 2 || motivo === 4 || agora - (vistos.get(codigo) || 0) < 60000) return;
 vistos.set(codigo, agora);
 void (original || fetch)('/api/yokira', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'registrar-falha', codigo, detalhe: detalhe.slice(0, 200) }) }).catch(() => {});
}
/**
 * Todo pedido ao nosso servidor passa por aqui: quedas de rede e respostas quebradas viram
 * uma mensagem em português com código, em vez de um erro técnico em inglês.
 */
export function instalarRedeSegura() {
 if (original || typeof window === 'undefined') return;
 original = window.fetch.bind(window) as Pedir;
 window.fetch = (async (entrada: RequestInfo | URL, opcoes?: RequestInit) => {
  const url = new URL(entrada instanceof Request ? entrada.url : String(entrada), location.href);
  if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return original!(entrada, opcoes);
  let acao = url.searchParams.get('acao') || url.pathname;
  if (typeof opcoes?.body === 'string') { try { acao = String(JSON.parse(opcoes.body).acao || acao); } catch { /* Corpo livre: vale o endereço. */ } }
  const area = url.pathname.startsWith('/api/auth') ? 'conta' : areaDaAcao(acao);
  let resposta: Response;
  try { resposta = await original!(entrada, opcoes); }
  catch (erro) {
   if (opcoes?.signal?.aborted || (erro as Error)?.name === 'AbortError') throw erro;
   throw new Error(erroCompleto(area, 2));
  }
  if (resposta.ok || resposta.headers.get('content-type')?.includes('json')) {
   if (resposta.status >= 500) registrarFalha(area, 3, `${acao} ${resposta.status}`);
   return resposta;
  }
  const motivo: Motivo = resposta.status === 429 ? 4 : 3, erro = erroCompleto(area, motivo);
  registrarFalha(area, motivo, `${acao} ${resposta.status}`);
  return Response.json({ erro, error: erro }, { status: resposta.status });
 }) as typeof fetch;
}
