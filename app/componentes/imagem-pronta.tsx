'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Share2, X } from 'lucide-react';
import { avisarPortal } from '@/lib/favoritos';
import './imagem-pronta.css';

/** Prévia da imagem com compartilhar e baixar. Onde o aparelho não compartilha arquivos, compartilhar também baixa. */
export default function ImagemPronta({ titulo, arquivo, desenhar, fechar }: { titulo: string; arquivo: string; desenhar: (tela: HTMLCanvasElement) => Promise<void>; fechar: () => void }) {
 const janela = useRef<HTMLDialogElement>(null), tela = useRef<HTMLCanvasElement>(null), [estado, setEstado] = useState<'criando' | 'pronta' | 'falhou'>('criando'), receita = useRef(desenhar);
 useEffect(() => { const d = janela.current; if (d && !d.open) d.showModal(); let vivo = true; receita.current(tela.current!).then(() => { if (vivo) setEstado('pronta'); }).catch(() => { if (vivo) setEstado('falhou'); }); return () => { vivo = false; }; }, []);
 const imagem = () => new Promise<Blob | null>(ok => { try { tela.current!.toBlob(ok, 'image/png'); } catch { ok(null); } });
 async function baixar() { const b = await imagem(); if (!b) { avisarPortal('Não foi possível criar a imagem.'); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${arquivo}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); avisarPortal('Imagem salva!'); }
 async function compartilhar() { const b = await imagem(), f = b && new File([b], `${arquivo}.png`, { type: 'image/png' }); if (f && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: titulo }); } catch { /* A pessoa desistiu. */ } } else await baixar(); }
 return createPortal(<dialog ref={janela} className="imagem-pronta" aria-label={titulo} onClose={fechar} onClick={e => { if (e.target === e.currentTarget) janela.current?.close(); }}><div>
  <button type="button" className="imagem-pronta-fechar" aria-label="Fechar" onClick={() => janela.current?.close()}><X size={19}/></button>
  <div className="imagem-pronta-tela" data-estado={estado}><canvas ref={tela} width={1080} height={1080} role="img" aria-label={titulo}/></div>
  {estado === 'falhou' ? <p role="alert">Não deu para criar a imagem agora. Tente de novo mais tarde.</p> : <footer><button type="button" className="button button-primary" disabled={estado !== 'pronta'} onClick={() => void compartilhar()}><Share2 size={18}/>{estado === 'criando' ? 'Criando…' : 'Compartilhar'}</button><button type="button" className="button button-subtle" disabled={estado !== 'pronta'} onClick={() => void baixar()}><Download size={18}/>Baixar</button></footer>}
 </div></dialog>, document.body);
}
