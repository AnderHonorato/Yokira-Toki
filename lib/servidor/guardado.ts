import { env } from 'cloudflare:workers';

/**
 * Última resposta boa do que é público. Se o banco sair do ar, vídeos, agenda, destaques e acervo continuam abrindo:
 * primeiro vale a memória deste servidor; depois, a cópia que acompanha cada publicação (scripts/guardar-publico.mjs).
 */
const memoria = new Map<string, unknown>();
const pasta = 'https://guardado/guardado/';
async function daPublicacao<T>(nome: string): Promise<T | undefined> {
 const arquivos = (env as unknown as { ASSETS?: { fetch(r: string): Promise<Response> } }).ASSETS;
 try { const r = await arquivos?.fetch(`${pasta}${nome}.json`); return r?.ok && r.headers.get('content-type')?.includes('json') ? await r.json() as T : undefined; } catch { return undefined; }
}
/** `recusa` diz quais erros são resposta de verdade (não encontrado, sem permissão) e não queda. */
export async function comReserva<T>(nome: string, ler: () => Promise<T>, recusa: (erro: unknown) => boolean = () => false): Promise<T> {
 try { const v = await ler(); if (memoria.size > 60) memoria.clear(); memoria.set(nome, v); return v; }
 catch (erro) {
  if (recusa(erro)) throw erro;
  const v = memoria.get(nome) as T | undefined ?? (/^[\w-]{1,80}$/.test(nome) ? await daPublicacao<T>(nome) : undefined);
  if (v === undefined) throw erro;
  console.error('RESERVA', nome);
  return v;
 }
}
