import { useEffect, useState } from 'react';
import type { Horario } from './agenda';
import { requisicaoSocial } from './social-cliente';

const VALE = 5 * 60_000;
let guardado: { em: number; pedido: Promise<Horario[]> } | null = null;
/** Um pedido só para a página do anime e a agenda, guardado por cinco minutos. */
export function lerHorarios(novo = false) {
 if (novo || !guardado || Date.now() - guardado.em > VALE) {
  const pedido = requisicaoSocial<{ horarios: Horario[] }>({ acao: 'agenda' }).then(r => r.horarios);
  const este = guardado = { em: Date.now(), pedido };
  pedido.catch(() => { if (guardado === este) guardado = null; });
 }
 return guardado!.pedido;
}
export function useHorarios() {
 const [horarios, setHorarios] = useState<Horario[] | null>(null), [erro, setErro] = useState(false), [vez, setVez] = useState(0);
 useEffect(() => { let vivo = true; lerHorarios(vez > 0).then(h => { if (vivo) { setHorarios(h); setErro(false); } }).catch(() => { if (vivo) setErro(true); }); return () => { vivo = false; }; }, [vez]);
 return { horarios, erro, tentar: () => setVez(v => v + 1) };
}
