'use client';
/* eslint-disable @next/next/no-html-link-for-pages -- Depois de uma falha, recarregar tudo é o que resolve. */
import { useEffect } from 'react';
import { AvisoFalha } from './componentes/modulo';
import { registrarFalha } from '../lib/rede-segura';

/** Última rede: só aparece se a página inteira não puder ser montada. */
export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
 useEffect(() => registrarFalha('site', 1, `${error.name}: ${error.message}`), [error]);
 return <main className="main-container"><AvisoFalha area="site" tentar={reset}/><p style={{ textAlign: 'center' }}><a href="/">Voltar ao início</a></p></main>;
}
