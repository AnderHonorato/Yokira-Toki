import { env } from 'cloudflare:workers';
import { contexto } from '../../../lib/servidor/yokira';
import { ErroApi } from '../../../lib/servidor/validacao';
import { podeModerar } from '../../../lib/servidor/permissoes';
import { enviarMidia, exigirBucket, falhaMidia } from '../../../lib/servidor/midia';
export async function POST(request: Request) {
    try {
        const { db, usuario } = await contexto(request);
        if (!podeModerar(usuario)) return new Response('Not Found', { status: 404 });
        const resultado = await enviarMidia(db, usuario, exigirBucket(env.BUCKET), request);
        return Response.json(resultado, { status: 201, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
    } catch (erro) {
        // Para quem não entrou, a rota também não existe.
        if (erro instanceof ErroApi && erro.status === 401) return new Response('Not Found', { status: 404 });
        return falhaMidia(erro);
    }
}
