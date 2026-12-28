'use client';
import { useEffect, useRef, useState } from 'react';
import { Download, Share, SquarePlus, X } from 'lucide-react';
import { avisarPortal } from '@/lib/favoritos';
import './cookies.css';
type Convite = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
let guardado: Convite | null = null;
const ouvintes = new Set<() => void>();
if (typeof window !== 'undefined') {
 window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); guardado = e as Convite; ouvintes.forEach(f => f()); });
 window.addEventListener('appinstalled', () => { guardado = null; ouvintes.forEach(f => f()); });
}
export default function InstalarApp({ className, tabIndex }: { className?: string; tabIndex?: number }) {
 const [, atualizar] = useState(0), [ajuda, setAjuda] = useState(false), [modo, setModo] = useState<'instalado' | 'ios' | 'outro'>('instalado'), janela = useRef<HTMLDialogElement>(null);
 useEffect(() => {
  const f = () => atualizar(v => v + 1); ouvintes.add(f);
  queueMicrotask(() => setModo(matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone ? 'instalado' : /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'ios' : 'outro'));
  if ('serviceWorker' in navigator && location.protocol === 'https:') void navigator.serviceWorker.register('/sw.js').catch(() => {});
  return () => { ouvintes.delete(f); };
 }, []);
 useEffect(() => { if (ajuda) janela.current?.showModal(); }, [ajuda]);
 if (modo === 'instalado') return null;
 async function instalar() {
  if (!guardado) { setAjuda(true); return; }
  const c = guardado; guardado = null; await c.prompt(); if ((await c.userChoice).outcome === 'accepted') avisarPortal('Yōkira instalado! Procure o ícone na tela inicial.'); atualizar(v => v + 1);
 }
 return <><button type="button" className={className} tabIndex={tabIndex} onClick={() => void instalar()}><Download size={18}/>Instalar app</button>
  {ajuda && <dialog ref={janela} className="instalar" aria-labelledby="instalar-titulo" onClose={() => setAjuda(false)} onClick={e => { if (e.target === janela.current) setAjuda(false); }}><button type="button" className="instalar-fechar" aria-label="Fechar" onClick={() => setAjuda(false)}><X size={20}/></button><img src="/marca/app-192.png" alt="" width={84} height={84}/><h2 id="instalar-titulo">Yōkira na tela inicial</h2>
   {modo === 'ios' ? <ol><li><Share size={20}/>Abra no Safari e toque em Compartilhar</li><li><SquarePlus size={20}/>Escolha “Adicionar à Tela de Início”</li></ol> : <ol><li><Download size={20}/>Abra o menu do navegador</li><li><SquarePlus size={20}/>Escolha “Instalar app” ou “Adicionar à tela inicial”</li></ol>}</dialog>}</>;
}
