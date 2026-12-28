import { notFound } from 'next/navigation';
import { PAGINAS_PUBLICAS, lerEndereco } from '../../lib/enderecos';
import { Pagina, lerBusca, metadados, type Busca } from '../pagina';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ pagina: string }>; searchParams: Busca };
const ler = async ({ params, searchParams }: Props) => { const { pagina } = await params; if (!Object.hasOwn(PAGINAS_PUBLICAS, pagina)) notFound(); return lerEndereco('/' + pagina, (await lerBusca(searchParams)).toString(), []); };
export const generateMetadata = async (p: Props) => metadados(await ler(p));
export default async function PaginaPublica(p: Props) { return <Pagina params={await ler(p)}/>; }
