'use client';
import { useEffect, useRef, useState } from 'react';
import { BadgeCheck, ScanFace } from 'lucide-react';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import { carregarLeitor, IDADE_MINIMA_ESTIMADA, lerRosto } from '@/lib/idade-aparelho';
import Camera from './camera';

export default function VerificacaoIdade() {
 const [adulto, setAdulto] = useState<boolean | null>(null), [aberta, setAberta] = useState(false);
 useEffect(() => { const c = new AbortController(); void requisicaoSocial<{ adulto: boolean }>({ acao: 'idade' }, undefined, c.signal).then(r => setAdulto(r.adulto)).catch(() => {}); return () => c.abort(); }, []);
 async function concluir(passou: boolean, encerrar: () => void) {
  encerrar();
  try { const r = await requisicaoSocial<{ adulto: boolean }>(null, { acao: 'idade-guardar', adulto: passou }); setAdulto(r.adulto); avisarPortal(r.adulto ? 'Verificação concluída!' : 'Não deu para confirmar pela selfie. Tente com mais luz.'); }
  catch (e) { avisarPortal(mensagemErro(e)); }
 }
 if (adulto) return <p className="idade-selo"><BadgeCheck size={20}/>Idade verificada</p>;
 return <><button type="button" className="button button-secondary" onClick={() => setAberta(true)}><ScanFace size={18}/>Verificar idade por selfie</button>
  {aberta && <Camera titulo="Verificação de idade" motivo="A leitura do seu rosto acontece só neste aparelho. A foto e a idade estimada não são enviadas nem guardadas; o Yōkira recebe apenas sim ou não." aoFechar={() => setAberta(false)}>{(video, encerrar) => <Passos video={video} aoConcluir={p => void concluir(p, encerrar)}/>}</Camera>}</>;
}
const PEDIDOS = ['Olhe para a frente', 'Vire o rosto devagar para um lado', 'Agora para o outro lado'];
function Passos({ video, aoConcluir }: { video: HTMLVideoElement; aoConcluir: (passou: boolean) => void }) {
 const [passo, setPasso] = useState(-1), [erro, setErro] = useState(''), terminar = useRef(aoConcluir);
 useEffect(() => { terminar.current = aoConcluir; }, [aoConcluir]);
 useEffect(() => {
  let vivo = true;
  void (async () => {
   try {
    const m = await carregarLeitor(); if (!vivo) return; setPasso(0);
    const idades: number[] = [], fim = Date.now() + 60000; let atual = 0, lado = 0;
    while (vivo && Date.now() < fim) {
     const r = await lerRosto(m, video);
     if (!vivo) return;
     if (r) {
      if (atual === 0 && Math.abs(r.giro) < .16) { idades.push(r.idade); if (idades.length >= 8) { atual = 1; setPasso(1); } }
      else if (atual === 1 && Math.abs(r.giro) > .3) { lado = Math.sign(r.giro); atual = 2; setPasso(2); }
      else if (atual === 2 && Math.abs(r.giro) > .3 && Math.sign(r.giro) === -lado) { idades.sort((a, b) => a - b); terminar.current(idades[Math.floor(idades.length / 2)] >= IDADE_MINIMA_ESTIMADA); return; }
     }
     await new Promise(s => setTimeout(s, 90));
    }
    if (vivo) setErro('O tempo acabou. Feche e tente de novo num lugar mais claro.');
   } catch { if (vivo) setErro('O leitor não abriu neste aparelho. Tente em outro navegador.'); }
  })();
  return () => { vivo = false; };
 }, [video]);
 return <div className="idade-passo" role="status">{erro ? <p className="camera-erro">{erro}</p> : <><b>{passo < 0 ? 'Preparando…' : PEDIDOS[passo]}</b><small>{passo < 0 ? 'A primeira vez leva alguns segundos.' : `${passo + 1} de 3`}</small></>}</div>;
}
