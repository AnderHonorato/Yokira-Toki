'use client';

import { useEffect, useRef, useState } from 'react';

const XP_POR_NIVEL = 100;
const NIVEL_MAXIMO = 60; // passa da conquista de 5.000 XP
const INTERVALO_MS = 1800;

type Props = { xp: number; notificar: (mensagem: string) => void; recarregar: () => void | Promise<void> };

/** Ferramenta de teste: o administrador muda o próprio XP para ver a evolução do perfil. */
export default function EvolucaoAdmin({ xp, notificar, recarregar }: Props) {
  const nivel = Math.floor(xp / XP_POR_NIVEL) + 1;
  const [alvo, setAlvo] = useState(String(nivel));
  const [automatico, setAutomatico] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const nivelAtual = useRef(nivel);
  nivelAtual.current = nivel;

  async function aplicar(novo: number): Promise<boolean> {
    const limitado = Math.min(NIVEL_MAXIMO, Math.max(1, Math.round(novo) || 1));
    setEnviando(true);
    try {
      const resposta = await fetch('/api/yokira', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ acao: 'simular-evolucao', xp: (limitado - 1) * XP_POR_NIVEL }),
      });
      const resultado = await resposta.json() as { erro?: string };
      if (!resposta.ok) throw new Error(resultado.erro || 'Não foi possível mudar o nível.');
      setAlvo(String(limitado));
      await recarregar();
      return true;
    } catch (erro) {
      notificar(erro instanceof Error ? erro.message : 'Não foi possível mudar o nível.');
      return false;
    } finally { setEnviando(false); }
  }

  useEffect(() => {
    if (!automatico) return;
    let ativo = true;
    let espera: ReturnType<typeof setTimeout>;
    const passo = async () => {
      const proximo = nivelAtual.current + 2;
      const deu = await aplicar(proximo);
      if (!ativo) return;
      if (!deu || proximo >= NIVEL_MAXIMO) setAutomatico(false);
      else espera = setTimeout(passo, INTERVALO_MS);
    };
    espera = setTimeout(passo, 300);
    return () => { ativo = false; clearTimeout(espera); };
    // aplicar usa apenas a referência do nível atual.
  }, [automatico]); // eslint-disable-line react-hooks/exhaustive-deps

  return <section className="evolucao-admin" aria-label="Testar evolução">
    <h2>Testar evolução</h2>
    <p>Seu nível: <strong>{nivel}</strong> · {xp} XP. Só altera a sua conta.</p>
    <progress max={NIVEL_MAXIMO} value={nivel} />
    <div>
      <label>Nível <input type="number" min={1} max={NIVEL_MAXIMO} value={alvo} onChange={e => setAlvo(e.target.value)} /></label>
      <button type="button" className="button button-subtle" disabled={enviando || automatico} onClick={() => aplicar(Number(alvo))}>Aplicar</button>
      <button type="button" className="button button-primary" onClick={() => setAutomatico(v => !v)}>{automatico ? 'Pausar' : 'Evoluir sozinho'}</button>
      <button type="button" className="button button-quiet" disabled={enviando || automatico} onClick={() => aplicar(1)}>Voltar ao nível 1</button>
    </div>
  </section>;
}
