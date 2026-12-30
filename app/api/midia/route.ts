import { env } from 'cloudflare:workers';
import { contexto } from '../../../lib/servidor/yokira';
import { ErroApi } from '../../../lib/servidor/validacao';
import { daEquipe } from '../../../lib/areas-equipe';
import { exigirDuasEtapas } from '../../../lib/servidor/duas-etapas';
import { lerAreas } from '../../../lib/servidor/equipe';
import { envioEmPartes, enviarMidia, exigirBucket, falhaMidia } from '../../../lib/servidor/midia';
/** Diz à administração se já dá para enviar arquivos. */
export async function GET(request: Request) {
    try { const { db, usuario } = await contexto(request); if (daEquipe({ ...usuario, areas: await lerAreas(db, usuario) })) return Response.json({ pronto: !!env.BUCKET }, { headers: { 'Cache-Control': 'private, no-store' } }); } catch { /* A rota não existe para quem é de fora. */ }
    return new Response('Not Found', { status: 404 });
}
export async function POST(request: Request) {
    try {
        const { db, usuario } = await contexto(request);
        if (!daEquipe({ ...usuario, areas: await lerAreas(db, usuario) })) return new Response('Not Found', { status: 404 });
        await exigirDuasEtapas(request, db, usuario);
        const etapa = new URL(request.url).searchParams.get('etapa'), bucket = exigirBucket(env.BUCKET);
        const resultado = etapa ? await envioEmPartes(db, usuario, bucket, request, etapa) : await enviarMidia(db, usuario, bucket, request);
        return Response.json(resultado, { status: 201, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
    } catch (erro) {
        // Para quem não entrou, a rota também não existe.
        if (erro instanceof ErroApi && erro.status === 401) return new Response('Not Found', { status: 404 });
        return falhaMidia(erro);
    }
}
