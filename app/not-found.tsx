/* eslint-disable @next/next/no-html-link-for-pages -- Depois de uma falha, recarregar tudo é o que resolve. */
import './perdido.css';

export default function NaoEncontrada() {
 return <main className="perdido"><img src="/marca/emblema-192.webp" alt="" width={150} height={150}/><p className="perdido-numero" aria-hidden="true">404</p><h1>Este caminho ainda não existe</h1><p>Mas tem muito anime do outro lado.</p>
  <nav><a className="button button-primary" href="/">Voltar ao início</a><a className="button button-subtle" href="/acervo">Ver o acervo</a></nav></main>;
}
