'use client';
import { useEffect, useRef, useState } from 'react';
import { novidades, VERSAO_NOVIDADES } from '../../lib/novidades';
import './novidades.css';

const CHAVE = 'yokira-novidades';

export function Novidades({ temAnuncios }: { temAnuncios: boolean }) {
  const janela = useRef<HTMLDialogElement>(null);
  const [aberta, setAberta] = useState(false);
  const [ativa, setAtiva] = useState(0);
  const itens = novidades(temAnuncios);

  useEffect(() => {
    let cancelado = false;
    const lerLocal = () => { try { return localStorage.getItem(CHAVE) === VERSAO_NOVIDADES; } catch { return false; } };
    void (async () => {
      let vista = lerLocal();
      try {
        const resposta = await fetch('/api/novidades', { cache: 'no-store' });
        if (resposta.ok) {
          const conta = await resposta.json() as { vista: boolean };
          // Marcado antes de entrar na conta: passa a valer também para ela.
          if (vista && !conta.vista) void fetch('/api/novidades', { method: 'POST' });
          vista ||= conta.vista;
        }
      } catch { /* Sem rede, vale o que está no navegador. */ }
      if (!cancelado && !vista) setAberta(true);
    })();
    return () => { cancelado = true; };
  }, []);

  useEffect(() => { if (aberta && !janela.current?.open) janela.current?.showModal(); }, [aberta]);

  const depois = () => { janela.current?.close(); setAberta(false); };
  const entendido = () => {
    try { localStorage.setItem(CHAVE, VERSAO_NOVIDADES); } catch { /* Armazenamento indisponível. */ }
    void fetch('/api/novidades', { method: 'POST' }).catch(() => {});
    depois();
  };

  if (!aberta) return null;
  const item = itens[ativa];
  return (
    <dialog ref={janela} className="novidades" aria-labelledby="novidades-titulo" onCancel={e => { e.preventDefault(); depois(); }}>
      <div className="novidades-texto">
        <h2 id="novidades-titulo">Novidades</h2>
        <div role="tablist" aria-label="Novidades">
          {itens.map((n, i) => (
            <button key={n.id} type="button" role="tab" id={'aba-' + n.id} aria-selected={i === ativa} aria-controls="novidades-painel" onClick={() => setAtiva(i)}>{n.aba}</button>
          ))}
        </div>
        <div role="tabpanel" id="novidades-painel" aria-labelledby={'aba-' + item.id}>
          <h3>{item.titulo}</h3>
          <p>{item.texto}</p>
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
