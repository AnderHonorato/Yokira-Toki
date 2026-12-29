import './nome-vivo.css';

/** Nome com efeito. `compacto` tira as gotas, que não cabem em uma linha de conversa. */
export function NomeVivo({ nome, efeito = 'simples', compacto = false }: { nome: string; efeito?: string; compacto?: boolean }) {
 if (efeito === 'simples') return <>{nome}</>;
 return <span className="nome-vivo" data-efeito={efeito} data-compacto={compacto || undefined}><span className="nome-vivo-texto" data-nome={efeito === 'holograma' ? nome : undefined}>{nome}</span>
  {efeito === 'veneno' && !compacto && <span className="nome-vivo-gotas" aria-hidden="true"><i/><i/><i/><i/></span>}</span>;
}
