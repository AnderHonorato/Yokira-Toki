/* eslint-disable @next/next/no-html-link-for-pages -- Volta ao início com a página recarregada. */
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { obterSite, origem } from './pagina';
import './documento.css';

const PAGINAS = [['sobre', 'Sobre'], ['contato', 'Contato'], ['privacidade', 'Privacidade'], ['termos', 'Termos']] as const;
export const metadadosDocumento = async (caminho: string, titulo: string, description: string): Promise<Metadata> => ({ metadataBase: new URL(origem()), title: `${titulo} | ${(await obterSite()).nome}`, description, alternates: { canonical: `${origem()}/${caminho}` } });
/** Páginas de texto do site, no mesmo visual. */
export default async function Documento({ atual, titulo, children }: { atual: string; titulo: string; children: ReactNode }) {
 const { nome } = await obterSite();
 return <main className="documento"><nav aria-label="Informações"><a href="/" className="documento-marca">{nome}</a><div>{PAGINAS.map(([c, n]) => <a key={c} href={'/' + c} aria-current={c === atual ? 'page' : undefined}>{n}</a>)}</div></nav><article><h1>{titulo}</h1>{children}</article></main>;
}
