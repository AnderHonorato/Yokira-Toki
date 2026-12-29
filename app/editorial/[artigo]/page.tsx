import { notFound } from 'next/navigation';
import { lerEndereco } from '../../../lib/enderecos';
import { Pagina, acervo, lerBusca, metadados, type Busca } from '../../pagina';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ artigo: string }>; searchParams: Busca };
const ler = async ({ params, searchParams }: Props) => { const { artigo } = await params; if (!(await acervo()).editoriais.some(e => e.id === artigo)) notFound(); return lerEndereco('/editorial/' + artigo, (await lerBusca(searchParams)).toString(), []); };
export const generateMetadata = async (p: Props) => metadados(await ler(p));
export default async function PaginaArtigo(p: Props) { return <Pagina params={await ler(p)}/>; }
