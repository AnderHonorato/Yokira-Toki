import * as plataforma from 'cloudflare:workers';

const guardados = new Map<string, { em: number; valor: unknown }>();
/**
 * No ar, o que é igual para todo mundo é lido uma vez por instante, e não a cada visita. Fora dele (testes), lê sempre.
 * Guarda só o resultado pronto: esperar a consulta de outra visita trava no servidor.
 */
export async function porInstantes<T>(chave: string, ms: number, ler: () => Promise<T>): Promise<T> {
 if (!(plataforma.env as unknown as { VERSAO?: string }).VERSAO) return ler();
 const pronto = guardados.get(chave);
 if (pronto && Date.now() - pronto.em < ms) return pronto.valor as T;
 const valor = await ler();
 if (guardados.size > 300) guardados.clear();
 guardados.set(chave, { em: Date.now(), valor });
 return valor;
}
