'use client';
import { useEffect, useState } from 'react';
import { tempoRestante } from '@/lib/planos';

const dois = (n: number) => String(n).padStart(2, '0');
/** Conta pelo relógio do servidor: mudar a hora do aparelho não estica o plano. */
export function ContadorPlano({ ate, servidorEm, recebidoEm, aoAcabar }: { ate: number; servidorEm: number; recebidoEm: number; aoAcabar?: () => void }) {
 const [agora, setAgora] = useState(servidorEm), t = tempoRestante(ate, agora);
 useEffect(() => { const r = setInterval(() => setAgora(servidorEm + performance.now() - recebidoEm), 1000); return () => clearInterval(r); }, [servidorEm, recebidoEm]);
 useEffect(() => { if (t.acabou) aoAcabar?.(); }, [t.acabou, aoAcabar]);
 return <span className="contador-plano" role="timer" aria-label={`Faltam ${t.dias} dias, ${t.horas} horas e ${t.minutos} minutos`}>{([[t.dias, 'dias'], [t.horas, 'h'], [t.minutos, 'min'], [t.segundos, 's']] as const).map(([n, u]) => <span key={u} data-u={u}><b key={u === 's' ? n : undefined}>{u === 'dias' ? n : dois(n)}</b><small>{u}</small></span>)}</span>;
}
