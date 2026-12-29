import { Pagina, lerBusca, metadados, type Busca } from './pagina';

export const dynamic = 'force-dynamic';
type Props = { searchParams: Busca };
export const generateMetadata = async ({ searchParams }: Props) => metadados(await lerBusca(searchParams));
export default async function Inicio({ searchParams }: Props) { return <Pagina params={await lerBusca(searchParams)}/>; }
