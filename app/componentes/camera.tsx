'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Camera as IconeCamera, X } from 'lucide-react';
import './camera.css';

const FALHAS: Record<string, string> = {
 NotAllowedError: 'A câmera está bloqueada para este site. Libere no cadeado, ao lado do endereço, e tente de novo.',
 NotFoundError: 'Não encontramos uma câmera neste aparelho.', NotReadableError: 'Outro aplicativo está usando a câmera. Feche-o e tente de novo.',
};
type Props = { titulo: string; motivo: string; aoFechar: () => void; children: (video: HTMLVideoElement, encerrar: () => void) => ReactNode };
/** Explica por que precisa da câmera e só então pede ao navegador. A imagem é desligada ao fechar. */
export default function Camera({ titulo, motivo, aoFechar, children }: Props) {
 const janela = useRef<HTMLDialogElement>(null), fluxo = useRef<MediaStream | null>(null), vivo = useRef(true);
 const [fase, setFase] = useState<'pedir' | 'abrindo' | 'ligada'>('pedir'), [erro, setErro] = useState(''), [video, setVideo] = useState<HTMLVideoElement | null>(null);
 const parar = useCallback(() => { fluxo.current?.getTracks().forEach(t => t.stop()); fluxo.current = null; }, []);
 useEffect(() => { vivo.current = true; if (!janela.current?.open) janela.current?.showModal(); return () => { vivo.current = false; parar(); }; }, [parar]);
 const receber = useCallback((el: HTMLVideoElement | null) => { if (el && fluxo.current) { el.srcObject = fluxo.current; void el.play().then(() => setVideo(el)).catch(() => {}); } }, []);
 async function permitir() {
  setErro(''); setFase('abrindo');
  try {
   if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NotFoundError' });
   const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } } });
   if (!vivo.current) { s.getTracks().forEach(t => t.stop()); return; }
   fluxo.current = s; setFase('ligada');
  } catch (e) { setErro(FALHAS[(e as Error).name] || 'A câmera não abriu. Tente de novo.'); setFase('pedir'); }
 }
 const fechar = () => { parar(); aoFechar(); };
 return createPortal(<dialog ref={janela} className="camera" aria-labelledby="camera-titulo" onCancel={e => { e.preventDefault(); fechar(); }}>
  <header><h2 id="camera-titulo">{titulo}</h2><button type="button" aria-label="Fechar" onClick={fechar}><X size={20}/></button></header>
  {fase !== 'ligada' ? <div className="camera-pedido"><span aria-hidden="true"><IconeCamera size={36}/></span><p>{motivo}</p>{erro && <p role="alert" className="camera-erro">{erro}</p>}
   <button type="button" className="button button-primary" disabled={fase === 'abrindo'} onClick={() => void permitir()}>{fase === 'abrindo' ? 'Abrindo…' : 'Permitir câmera'}</button><button type="button" className="button button-subtle" onClick={fechar}>Agora não</button></div>
  // eslint-disable-next-line react-hooks/refs -- `fechar` só roda depois, por um toque.
  : <><div className="camera-visor"><video ref={receber} playsInline muted autoPlay/><i aria-hidden="true"/></div>{video && children(video, fechar)}</>}
 </dialog>, document.body);
}
/** Tira a foto espelhada, do jeito que a pessoa se vê. */
export function fotografar(video: HTMLVideoElement): Promise<File> {
 const lado = Math.min(video.videoWidth, video.videoHeight), tela = document.createElement('canvas'); tela.width = tela.height = lado;
 const c = tela.getContext('2d')!; c.translate(lado, 0); c.scale(-1, 1); c.drawImage(video, (video.videoWidth - lado) / 2, (video.videoHeight - lado) / 2, lado, lado, 0, 0, lado, lado);
 return new Promise((ok, falha) => tela.toBlob(b => b ? ok(new File([b], 'foto.jpg', { type: 'image/jpeg' })) : falha(new Error('A foto não saiu. Tente de novo.')), 'image/jpeg', .94));
}
