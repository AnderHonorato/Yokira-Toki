'use client';

import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { EmblemaNivel, NomeNivel, PalavraInfinito } from './emblema-nivel';

const XP_POR_NIVEL = 100;
const NIVEL_INFINITO = 150;
const TETO_TECNICO = 100_000; // apenas evita números absurdos no banco; a evolução não tem fim
const INTERVALO_MS = 1800;

type Props = { xp: number; notificar: (mensagem: string) => void; recarregar: () => void | Promise<void> };

/** Ferramenta de teste: o administrador muda o próprio XP para ver a evolução do perfil. */
export default function EvolucaoAdmin({ xp, notificar, recarregar }: Props) {
  const nivel = Math.floor(xp / XP_POR_NIVEL) + 1;
  const [alvo, setAlvo] = useState(String(nivel));
  const [automatico, setAutomatico] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const nivelAtual = useRef(nivel);
  useEffect(() => { nivelAtual.current = nivel; }, [nivel]);

  async function aplicar(novo: number, restaurar = false): Promise<boolean> {
    const escolhido = Math.min(TETO_TECNICO, Math.max(1, Math.round(novo) || 1));
    setEnviando(true);
    try {
      const resposta = await fetch('/api/yokira', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(restaurar ? { acao: 'simular-evolucao', restaurar: true } : { acao: 'simular-evolucao', xp: (escolhido - 1) * XP_POR_NIVEL }),
      });
      const resultado = await resposta.json() as { erro?: string; xp?: number };
      if (!resposta.ok) throw new Error(resultado.erro || 'Não foi possível mudar o nível.');
      setAlvo(String(Math.floor((resultado.xp ?? 0) / XP_POR_NIVEL) + 1));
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
      // Acelera conforme sobe, para chegar ao Infinito em cerca de um minuto.
      const deu = await aplicar(nivelAtual.current + Math.max(2, Math.floor(nivelAtual.current / 12)));
      if (!ativo) return;
      if (deu) espera = setTimeout(passo, INTERVALO_MS); else setAutomatico(false);
    };
    espera = setTimeout(passo, 300);
    return () => { ativo = false; clearTimeout(espera); };
    // aplicar usa apenas a referência do nível atual.
  }, [automatico]); // eslint-disable-line react-hooks/exhaustive-deps

  const ocupado = enviando || automatico;
  return <section className="evolucao-admin" aria-label="Testar evolução">
    <div className="evolucao-topo"><EmblemaNivel nivel={nivel} tamanho={120}/>
      <div><strong>Nível {nivel.toLocaleString('pt-BR')}</strong><span><NomeNivel nivel={nivel}/></span><small>{xp.toLocaleString('pt-BR')} XP · limite: <PalavraInfinito/></small></div></div>
    <div>
      <button type="button" className="button button-primary admin-link" onClick={() => setAutomatico(v => !v)}>{automatico ? <Pause size={15}/> : <Play size={15}/>}{automatico ? 'Pausar' : 'Evoluir sozinho'}</button>
      <button type="button" className="button button-subtle" aria-label="Ir para o nível Infinito" disabled={ocupado} onClick={() => aplicar(NIVEL_INFINITO)}><PalavraInfinito/></button>
      <form onSubmit={e => { e.preventDefault(); void aplicar(Number(alvo)); }}><label>Ir ao nível<input type="number" min={1} max={TETO_TECNICO} value={alvo} onChange={e => setAlvo(e.target.value)} /></label><button className="button button-subtle" disabled={ocupado}>Ir</button></form>
      <button type="button" className="button button-subtle" disabled={ocupado} onClick={() => aplicar(1, true)}><RotateCcw size={16}/>Meu nível de verdade</button>
    </div>
  </section>;
}
