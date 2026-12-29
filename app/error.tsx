'use client';
/* eslint-disable @next/next/no-html-link-for-pages -- Depois de uma falha, recarregar tudo é o que resolve. */
import { useEffect, useState } from 'react';
import { AvisoFalha } from './componentes/modulo';
import { registrarFalha } from '../lib/rede-segura';
import { ehTrocaDeVersao, recarregarNaVersaoNova } from '../lib/versao-nova';

/** Última rede: só aparece se a página inteira não puder ser montada. */
export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
 const [atualizando, setAtualizando] = useState(() => ehTrocaDeVersao(error));
 useEffect(() => {
  if (ehTrocaDeVersao(error)) { if (!recarregarNaVersaoNova()) queueMicrotask(() => setAtualizando(false)); }
  else registrarFalha('site', 1, `${error.name}: ${error.message}`);
 }, [error]);
 if (atualizando) return <main className="main-container"><p role="status" style={{ textAlign: 'center', padding: '30vh 0' }}>Chegou novidade! Atualizando o Yōkira…</p></main>;
 return <main className="main-container"><AvisoFalha area="site" tentar={reset}/><p style={{ textAlign: 'center' }}><a href="/">Voltar ao início</a></p></main>;
}
