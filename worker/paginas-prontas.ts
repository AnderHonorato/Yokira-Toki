import { PAGINAS } from '../lib/site-config';
import { marcarScripts } from './csp';

/**
 * Páginas já montadas. O HTML é igual para todo visitante (o que é pessoal chega depois, pela API),
 * então montar de novo a cada visita só gasta processamento. Cada versão publicada tem as próprias páginas.
 */
type Pronta = { html: string; cabecalhos: string; criadoEm: number };
const VALIDADE = 180_000, MAXIMO = 400, PARAMETROS = ['p', 'id', 'genero', 'artigo'];
/** Só endereço que existe vai para o banco. Qualquer outro é montado na hora e não ocupa lugar de página de verdade. */
const PAGINAS_DO_SITE = new Set([...Object.keys(PAGINAS), 'admin', 'perfil-publico', 'player', 'sala', 'titulo']);
const guardavel = (chave: string) => { const busca = new URLSearchParams(chave.split('?')[1] || ''); return !busca.size || (busca.size === 1 && PAGINAS_DO_SITE.has(busca.get('p') || '')); };
const memoria = new Map<string, Pronta>(), renovando = new Set<string>();

/** Endereço que identifica a página; o resto da busca não muda o que o servidor desenha. */
export function chavePagina(request: Request): string | null {
  if (request.method !== 'GET' || request.headers.has('rsc') || !request.headers.get('accept')?.includes('text/html')) return null;
  const url = new URL(request.url);
  if (/^\/(api|_next)(\/|$)|\.[a-z0-9]+$/i.test(url.pathname) || url.searchParams.has('_rsc')) return null;
  const busca = new URLSearchParams();
  for (const nome of PARAMETROS) { const v = url.searchParams.get(nome); if (v) busca.set(nome, v); }
  const chave = url.pathname + (busca.size ? `?${busca}` : '');
  return chave.length <= 180 ? chave : null;
}
const responder = (p: Pronta) => new Response(p.html, { headers: JSON.parse(p.cabecalhos) as Record<string, string> });

export async function paginaPronta(request: Request, env: { DB?: D1Database; VERSAO?: string }, ctx: Pick<ExecutionContext, 'waitUntil'>, montar: (r: Request) => Promise<Response>): Promise<Response> {
  const chave = chavePagina(request), { DB: banco, VERSAO: versao } = env;
  if (!chave || !banco || !versao) return montar(request);
  const gravar = async (p: Pronta) => {
    try {
      await banco.batch([
        banco.prepare('delete from paginas_prontas where versao<>?1 and criado_em<?2').bind(versao, Date.now() - 600_000),
        banco.prepare('insert into paginas_prontas(versao,chave,html,cabecalhos,criado_em) select ?1,?2,?3,?4,?5 where (select count(*) from paginas_prontas)<?6 or exists(select 1 from paginas_prontas where versao=?1 and chave=?2) on conflict(versao,chave) do update set html=excluded.html,cabecalhos=excluded.cabecalhos,criado_em=excluded.criado_em')
          .bind(versao, chave, p.html, p.cabecalhos, p.criadoEm, MAXIMO),
      ]);
    } catch { console.error('PAGINA-01'); }
  };
  const nova = async (): Promise<Response> => {
    const limpos = new Headers(request.headers); limpos.delete('cookie');
    const r = await montar(new Request(new URL(chave, request.url), { headers: limpos }));
    if (r.status !== 200 || r.headers.has('set-cookie') || !r.headers.get('content-type')?.includes('text/html')) return r;
    const cabecalhos: Record<string, string> = {};
    for (const nome of ['content-type', 'cache-control', 'link', 'vary']) { const v = r.headers.get(nome); if (v) cabecalhos[nome] = v; }
    const p = { html: marcarScripts(await r.text()), cabecalhos: JSON.stringify(cabecalhos), criadoEm: Date.now() };
    if (memoria.size > 40) memoria.clear();
    memoria.set(chave, p); if (guardavel(chave)) ctx.waitUntil(gravar(p));
    return responder(p);
  };
  let p = memoria.get(chave);
  if (guardavel(chave) && (!p || Date.now() - p.criadoEm > VALIDADE)) {
    try { p = await banco.prepare('select html,cabecalhos,criado_em criadoEm from paginas_prontas where versao=?1 and chave=?2').bind(versao, chave).first<Pronta>() || p; } catch { /* Sem a tabela, a página é montada na hora. */ }
    if (p) memoria.set(chave, p);
  }
  if (!p) return nova();
  // Passou da validade: esta visita recebe a guardada e a próxima já encontra a nova.
  if (Date.now() - p.criadoEm > VALIDADE && !renovando.has(chave)) {
    renovando.add(chave);
    ctx.waitUntil(nova().then(() => {}, () => {}).finally(() => renovando.delete(chave)));
  }
  return responder(p);
}
