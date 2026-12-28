import { and, eq } from 'drizzle-orm';
import { novidadesVistas } from '../../../db/schema';
import { VERSAO_NOVIDADES } from '../../../lib/novidades';
import { contexto } from '../../../lib/servidor/yokira';
import { ErroApi } from '../../../lib/servidor/validacao';

const json = (valor: unknown, status = 200) => Response.json(valor, { status, headers: { 'Cache-Control': 'private, no-store' } });

function falha(erro: unknown) {
  if (erro instanceof ErroApi) return json({ erro: erro.message }, erro.status);
  console.error('novidades_api_error');
  return json({ erro: 'Não foi possível salvar.' }, 500);
}

export async function GET(request: Request) {
  try {
    const { db, usuario } = await contexto(request);
    const [linha] = await db.select().from(novidadesVistas)
      .where(and(eq(novidadesVistas.usuarioId, usuario.id), eq(novidadesVistas.versao, VERSAO_NOVIDADES))).limit(1);
    return json({ vista: Boolean(linha) });
  } catch (erro) { return falha(erro); }
}

export async function POST(request: Request) {
  try {
    const origem = request.headers.get('origin');
    if (origem && origem !== new URL(request.url).origin) throw new ErroApi('Origem não permitida.', 403);
    const { db, usuario } = await contexto(request);
    await db.insert(novidadesVistas).values({ usuarioId: usuario.id, versao: VERSAO_NOVIDADES, vistoEm: Date.now() }).onConflictDoNothing();
    return json({ vista: true });
  } catch (erro) { return falha(erro); }
}
