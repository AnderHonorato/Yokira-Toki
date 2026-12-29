'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { confirmar } from './confirmar';
import { requisicaoSocial } from './social-cliente';

/** Mostra quem mais está com o item aberto e lembra a hora em que esta pessoa abriu. */
export function useEdicaoAberta(alvo: string) {
 const [outros, setOutros] = useState<string[]>([]), aberto = useRef(0);
 useEffect(() => {
  if (!alvo) return;
  let vivo = true; aberto.current = 0;
  const bater = () => { if (!document.hidden) void requisicaoSocial<{ agora: number; outros: string[] }>(null, { acao: 'edicao-aqui', alvo }).then(r => { if (vivo) { aberto.current ||= r.agora; setOutros(r.outros); } }).catch(() => {}); };
  bater(); const t = setInterval(bater, 45_000);
  return () => { vivo = false; clearInterval(t); setOutros([]); void requisicaoSocial(null, { acao: 'edicao-aqui', alvo, saiu: true }).catch(() => {}); };
 }, [alvo]);
 /** Depois de salvar aqui, a contagem recomeça. */
 const renovar = useCallback(() => { aberto.current = Date.now() + 1000; }, []);
 const base = useCallback(() => aberto.current || undefined, []);
 return { outros, base, renovar };
}
/** Envia a edição; se outra pessoa salvou no meio, pergunta de quem fica. */
export async function salvarSemAtropelar<T>(dados: Record<string, unknown>): Promise<T> {
 const enviar = (d: Record<string, unknown>) => fetch('/api/yokira', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
 let r = await enviar(dados), j = await r.json() as T & { erro?: string; error?: string };
 if (r.status === 412 && await confirmar({ titulo: 'Outra pessoa também mudou isto', texto: j.erro, acao: 'Ficar com a minha', perigo: true })) { r = await enviar({ ...dados, forcar: true }); j = await r.json() as typeof j; }
 if (!r.ok) throw new Error(r.status === 412 ? 'Nada foi salvo. Volte e abra de novo para ver a outra versão.' : j.erro || j.error || 'Não foi possível salvar.');
 return j;
}
