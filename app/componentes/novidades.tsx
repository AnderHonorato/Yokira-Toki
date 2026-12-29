'use client';
import { useEffect, useRef, useState } from 'react';
import { textoDaNovidade, type Novidade } from '../../lib/novidades';
import { useVezDaJanela } from './vez-janela';
import './novidades.css';

const CHAVE = 'yokira-novidades';
type Props = { temAnuncios: boolean; abas: Novidade[]; versao: string; /** Avisa que a vez passou: não havia o que mostrar ou a pessoa fechou. */ aoResolver?: () => void };

export function Novidades({ temAnuncios, abas, versao, aoResolver }: Props) {
  const [aberta, setAberta] = useState(false);
  const resolver = useRef(aoResolver);
  useEffect(() => { resolver.current = aoResolver; }, [aoResolver]);

  useEffect(() => {
    let cancelado = false;
    const lerLocal = () => { try { return localStorage.getItem(CHAVE) === versao; } catch { return false; } };
    void (async () => {
      let vista = lerLocal();
      try {
        const resposta = await fetch('/api/yokira?acao=novidades', { cache: 'no-store' });
        if (resposta.ok) {
          const conta = await resposta.json() as { vista: boolean };
          // Marcado antes de entrar na conta: passa a valer também para ela.
          if (vista && !conta.vista) marcar();
          vista ||= conta.vista;
        }
      } catch { /* Sem rede, vale o que está no navegador. */ }
      if (cancelado) return;
      if (vista) resolver.current?.(); else setAberta(true);
    })();
    return () => { cancelado = true; };
  }, [versao]);

  const depois = () => { setAberta(false); resolver.current?.(); };
  const entendido = () => {
    try { localStorage.setItem(CHAVE, versao); } catch { /* Armazenamento indisponível. */ }
    marcar();
    depois();
  };
  if (!aberta || !abas.length) return null;
  return <JanelaNovidades temAnuncios={temAnuncios} abas={abas} depois={depois} entendido={entendido}/>;
}
const marcar = () => void fetch('/api/yokira', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'novidades-ver' }) }).catch(() => {});

/** Também é a prévia do editor do site. */
export function JanelaNovidades({ temAnuncios, abas, depois, entendido }: { temAnuncios: boolean; abas: Novidade[]; depois: () => void; entendido: () => void }) {
  const janela = useRef<HTMLDialogElement>(null), [ativa, setAtiva] = useState(0);
  useVezDaJanela(true, janela);
  const item = abas[Math.min(ativa, abas.length - 1)];
  return (
    <dialog ref={janela} className="novidades" aria-labelledby="novidades-titulo" onCancel={e => { e.preventDefault(); depois(); }}>
      <div className="novidades-texto">
        <h2 id="novidades-titulo">Novidades</h2>
        <div role="tablist" aria-label="Novidades">
          {abas.map((n, i) => (
            <button key={n.id + i} type="button" role="tab" id={'aba-' + n.id} aria-selected={n === item} aria-controls="novidades-painel" onClick={() => setAtiva(i)}>{n.aba}</button>
          ))}
        </div>
        <div role="tabpanel" id="novidades-painel" aria-labelledby={'aba-' + item.id}>
          <h3>{item.titulo}</h3>
          <p>{textoDaNovidade(item, temAnuncios)}</p>
        </div>
        <div className="novidades-acoes">
          <button type="button" className="button" onClick={depois}>Vejo mais tarde</button>
          <button type="button" className="button button-primary" onClick={entendido}>Entendido</button>
        </div>
      </div>
      <img src={item.imagem} alt={item.alt} />
    </dialog>
  );
}
