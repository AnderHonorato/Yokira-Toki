/* eslint-disable @next/next/no-html-link-for-pages -- Depois de uma falha, recarregar tudo é o que resolve. */
export default function NaoEncontrada() {
 return <main className="main-container"><section className="empty-state"><h1>Este caminho ainda não existe</h1><p>Mas tem muito anime do outro lado.</p><a className="button button-primary" href="/">Voltar ao início</a></section></main>;
}
