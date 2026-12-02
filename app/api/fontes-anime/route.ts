import { contexto } from '../../../lib/servidor/yokira';
import { ErroApi } from '../../../lib/servidor/validacao';
import { exigirAtivo } from '../../../lib/servidor/permissoes';
import { buscarFontesAnime } from '../../../lib/servidor/busca-fontes-anime';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { usuario } = await contexto(request);
        exigirAtivo(usuario);
        if (usuario.papel !== 'administrador') throw new ErroApi('Somente administradores podem pesquisar fontes.', 403);
        const consulta = new URL(request.url).searchParams.get('q') || '';
        const resultados = await buscarFontesAnime(consulta);
        return Response.json({ resultados }, { headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
    } catch (erro) {
        const status = erro instanceof ErroApi ? erro.status : 500;
        const mensagem = erro instanceof Error ? erro.message : 'Não foi possível pesquisar fontes.';
        return Response.json({ erro: mensagem }, { status, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
    }
}
