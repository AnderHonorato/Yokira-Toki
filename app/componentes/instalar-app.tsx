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
const VISITAS = 'yokira-visitas', DISPENSOU = 'yokira-convite-app';
/** Da segunda visita em diante, um convite pequeno. Dispensou ou instalou, não volta. */
export function ConviteApp() {
 const [mostrar, setMostrar] = useState(false), [ajuda, setAjuda] = useState(false), [ios, setIos] = useState(false);
 useEffect(() => {
  let vezes = 0, livre = false;
  try {
   vezes = Number(localStorage.getItem(VISITAS)) || 0;
   if (!sessionStorage.getItem(VISITAS)) { sessionStorage.setItem(VISITAS, '1'); localStorage.setItem(VISITAS, String(++vezes)); }
   livre = !localStorage.getItem(DISPENSOU) && !!localStorage.getItem('yokira-permissoes');
  } catch { return; }
  const n = navigator as { standalone?: boolean }, maca = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (vezes < 2 || !livre || matchMedia('(display-mode: standalone)').matches || n.standalone) return;
  const ver = () => { if (guardado || maca) { setIos(maca); setMostrar(true); } }, t = setTimeout(() => { ver(); ouvintes.add(ver); }, 6000);
  return () => { clearTimeout(t); ouvintes.delete(ver); };
 }, []);
 if (!mostrar) return null;
 const fechar = () => { try { localStorage.setItem(DISPENSOU, '1'); } catch { /* Volta na próxima visita. */ } setMostrar(false); };
 async function instalar() {
  if (!guardado) { setAjuda(true); return; }
  const c = guardado; guardado = null; await c.prompt(); if ((await c.userChoice).outcome === 'accepted') avisarPortal('Yōkira instalado! Procure o ícone na tela inicial.'); fechar();
 }
 return <aside className="convite-app" aria-label="Instalar o Yōkira"><span className="convite-app-tela" aria-hidden="true"><img src="/marca/tela-celular.webp" alt="" loading="lazy" width={78} height={139}/></span><div><b>{ajuda ? 'No Safari, toque em Compartilhar' : 'Leve o Yōkira com você'}</b><small>{ajuda ? 'Depois escolha “Adicionar à Tela de Início”.' : 'Abre em tela cheia, direto da tela inicial.'}</small>
  {!(ajuda && ios) && <button type="button" className="button button-primary" onClick={() => void instalar()}><Download size={17}/>Instalar app</button>}</div><button type="button" className="convite-app-fechar" aria-label="Agora não" onClick={fechar}><X size={19}/></button></aside>;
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
