import { notFound } from 'next/navigation';
import { lerEndereco } from '../../../lib/enderecos';
import { Pagina, acervo, lerBusca, metadados, type Busca } from '../../pagina';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }>; searchParams: Busca };
const ler = async ({ params, searchParams }: Props) => { const { slug } = await params, { catalogo } = await acervo(), p = lerEndereco('/genero/' + slug, (await lerBusca(searchParams)).toString(), catalogo); if (!catalogo.some(t => t.generos.includes(p.get('genero') || ''))) notFound(); return p; };
export const generateMetadata = async (p: Props) => metadados(await ler(p));
export default async function PaginaGenero(p: Props) { return <Pagina params={await ler(p)}/>; }
