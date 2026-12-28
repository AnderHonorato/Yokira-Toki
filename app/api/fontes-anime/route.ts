import { contexto } from '../../../lib/servidor/yokira';
import { ErroApi } from '../../../lib/servidor/validacao';
import { buscarFontesAnime } from '../../../lib/servidor/busca-fontes-anime';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { usuario } = await contexto(request);
        if (usuario.suspenso || usuario.papel !== 'administrador') return new Response('Not Found', { status: 404 });
        const consulta = new URL(request.url).searchParams.get('q') || '';
        const resultados = await buscarFontesAnime(consulta);
        return Response.json({ resultados }, { headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
    } catch (erro) {
        // Para quem não entrou, a rota também não existe.
        if (erro instanceof ErroApi && erro.status === 401) return new Response('Not Found', { status: 404 });
        const status = erro instanceof ErroApi ? erro.status : 500;
        const mensagem = erro instanceof Error ? erro.message : 'Não foi possível pesquisar fontes.';
        return Response.json({ erro: mensagem }, { status, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
    }
}
