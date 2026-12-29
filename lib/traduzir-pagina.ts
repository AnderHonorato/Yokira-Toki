'use client';
import { definirLocal } from './local';
import { montarTradutor } from './tradutor';

const ATRIBUTOS = ['aria-label', 'title', 'placeholder', 'alt'];
/** O que as pessoas escreveram fica como está. */
const LIVRE = '[translate=no],.administracao,.editor-acervo,textarea,script,style,[contenteditable=true]';
let ligado = '';
/**
 * As telas são escritas em português e ganham o outro idioma na hora de aparecer.
 * O dicionário só é baixado por quem escolheu inglês ou espanhol.
 */
export async function traduzirPagina(idioma: string) {
 if (ligado || (idioma !== 'en' && idioma !== 'es')) return;
 ligado = idioma;
 let dicionario: Record<string, string>;
 try { dicionario = (idioma === 'en' ? await import('./idiomas/en.json') : await import('./idiomas/es.json')).default; } catch { ligado = ''; return; }
 definirLocal(idioma);
 const traduzir = montarTradutor(dicionario);
 const texto = (no: Text) => { if (no.parentElement?.closest(LIVRE)) return; const t = traduzir(no.data); if (t !== null && t !== no.data) no.data = t; };
 const atributos = (e: Element) => { if (e.closest('[translate=no],.administracao,.editor-acervo')) return; for (const a of ATRIBUTOS) { const v = e.getAttribute(a), t = v && traduzir(v); if (t && t !== v) e.setAttribute(a, t); } };
 const percorrer = (raiz: Node) => {
  if (raiz instanceof Text) { texto(raiz); return; }
  if (!(raiz instanceof Element)) return;
  atributos(raiz);
  const passo = document.createTreeWalker(raiz, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  while (passo.nextNode()) if (passo.currentNode instanceof Text) texto(passo.currentNode); else atributos(passo.currentNode as Element);
 };
 percorrer(document.body);
 new MutationObserver(mudancas => {
  for (const m of mudancas) {
   if (m.type === 'childList') m.addedNodes.forEach(percorrer);
   else if (m.type === 'characterData') texto(m.target as Text);
   else atributos(m.target as Element);
  }
 }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS });
}
