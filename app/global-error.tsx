'use client';
/* eslint-disable @next/next/no-html-link-for-pages -- Depois de uma falha, recarregar tudo é o que resolve. */
/** Sem depender de nenhum estilo ou componente do site, que podem ser justamente a causa. */
export default function ErroGlobal() {
 return <html lang="pt-BR"><body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#050709', color: '#e6ebf3', fontFamily: 'system-ui,sans-serif', textAlign: 'center' }}>
  <main style={{ padding: 24 }}><h1 style={{ fontSize: 22 }}>O Yōkira tropeçou numa pedrinha.</h1><p style={{ color: '#9aa7bd' }}>Já estamos levantando. Tente de novo em instantes.</p>
   <button onClick={() => location.assign('/')} style={{ padding: '12px 22px', border: 0, borderRadius: 99, background: '#4f8bff', color: '#fff', fontSize: 15 }}>Recarregar</button><p style={{ fontSize: 12, color: '#8896ad' }}>SITE-01</p></main>
 </body></html>;
}
