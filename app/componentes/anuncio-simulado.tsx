import './anuncio.css';

const FORMATOS = { faixa: '970 × 250', retangulo: '300 × 250', celular: '320 × 100' } as const;
export type FormatoAnuncio = keyof typeof FORMATOS;

/** Peça de mentira, no mesmo lugar e tamanho em que o anúncio real entra. */
export function AnuncioSimulado({ formato = 'faixa', rotulo = 'Publicidade' }: { formato?: FormatoAnuncio; rotulo?: string }) {
  return <aside className="anuncio-simulado" data-formato={formato} aria-label={`${rotulo} simulada`}>
    <small>{rotulo} · simulação</small>
    <div><i aria-hidden="true"/><b>Seu anúncio aqui</b><span>{FORMATOS[formato]}</span></div>
  </aside>;
}
