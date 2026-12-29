'use client';
import { Children, isValidElement, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import './seletor.css';

type Opcao = { valor: string; rotulo: string; travada: boolean };
type Evento = { target: { value: string }; currentTarget: { value: string } };
type Props = { value?: string | number; onChange?: (e: Evento) => void; children?: ReactNode; disabled?: boolean; id?: string; required?: boolean; autoFocus?: boolean; className?: string; 'aria-label'?: string; 'aria-describedby'?: string };
const texto = (n: ReactNode): string => Children.toArray(n).map(c => isValidElement<{ children?: ReactNode }>(c) ? texto(c.props.children) : String(c)).join('');
const lerOpcoes = (n: ReactNode): Opcao[] => Children.toArray(n).flatMap(c => {
 if (!isValidElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>(c)) return [];
 if (c.type !== 'option') return lerOpcoes(c.props.children);
 const rotulo = texto(c.props.children); return [{ valor: String(c.props.value ?? rotulo), rotulo, travada: !!c.props.disabled }];
});
const simples = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Lista de opções do site, no lugar da do aparelho. Abre junto do campo, pequena, inclusive no celular. Aceita os mesmos `option` de antes. */
export function Seletor({ value, onChange, children, disabled, id, autoFocus, className = '', ...aria }: Props) {
 const opcoes = lerOpcoes(children), atual = opcoes.find(o => o.valor === String(value ?? '')) || opcoes[0];
 const [aberto, setAberto] = useState(false), [busca, setBusca] = useState(''), [lugar, setLugar] = useState<CSSProperties>({}), painel = useRef<HTMLDivElement>(null), botao = useRef<HTMLButtonElement>(null), lista = 'lista-' + useId().replace(/\W/g, ''), digitado = useRef({ t: '', em: 0 });
 const comBusca = opcoes.length > 14, colunas = opcoes.length > 9 && opcoes.every(o => o.rotulo.length < 18) ? 2 : 1, visiveis = busca ? opcoes.filter(o => simples(o.rotulo).includes(simples(busca.trim()))) : opcoes;
 const itens = () => [...(painel.current?.querySelectorAll<HTMLButtonElement>('[role=option]:not(:disabled)') || [])];
 const situar = () => {
  const b = botao.current?.getBoundingClientRect(); if (!b) return;
  const W = document.documentElement.clientWidth, H = window.visualViewport?.height || innerHeight, largura = Math.min(W - 16, Math.max(b.width, colunas === 2 ? 320 : 190)), abaixo = H - b.bottom - 14, acima = b.top - 14, sobe = abaixo < 220 && acima > abaixo;
  setLugar({ zoom: 1 / ((botao.current as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || 1), width: largura, left: Math.max(8, Math.min(b.left, W - largura - 8)), maxHeight: Math.min(340, Math.max(150, sobe ? acima : abaixo)), ...(sobe ? { bottom: window.innerHeight - b.top + 7, top: 'auto' } : { top: b.bottom + 7, bottom: 'auto' }), transformOrigin: sobe ? 'bottom' : 'top' });
 };
 const abrir = () => { const p = painel.current; if (!p || disabled || aberto) return; situar(); if (p.showPopover) p.showPopover(); else setAberto(true); };
 const fechar = () => { const p = painel.current; if (p?.hidePopover) { if (p.matches(':popover-open')) p.hidePopover(); } else setAberto(false); botao.current?.focus({ preventScroll: true }); };
 const escolher = (o: Opcao) => { fechar(); if (o.valor !== String(value ?? '')) onChange?.({ target: { value: o.valor }, currentTarget: { value: o.valor } }); };
 const teclas = (e: KeyboardEvent) => {
  const l = itens(), i = l.indexOf(document.activeElement as HTMLButtonElement), passo = ({ ArrowDown: colunas, ArrowUp: -colunas, ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[e.key], naBusca = (e.target as HTMLElement).tagName === 'INPUT';
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); }
  else if (passo && !(naBusca && Math.abs(passo) === 1 && colunas === 2)) { e.preventDefault(); l[i < 0 ? 0 : Math.max(0, Math.min(l.length - 1, i + passo))]?.focus(); }
  else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); l.at(e.key === 'Home' ? 0 : -1)?.focus(); }
  else if (naBusca) { if (e.key === 'Enter') { e.preventDefault(); if (visiveis[0]) escolher(visiveis[0]); } }
  else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey) { const d = digitado.current; d.t = e.timeStamp - d.em < 700 ? d.t + e.key : e.key; d.em = e.timeStamp; l.find(x => simples(x.textContent || '').startsWith(simples(d.t)))?.focus(); }
 };
 // Fecha se a página rolar por baixo; rolar a própria lista não conta.
 const rolagem = useRef<((e: Event) => void) | null>(null);
 const alternou = (novo: boolean, nasceu: number) => {
  setAberto(novo); if (!novo) setBusca('');
  if (rolagem.current) { removeEventListener('scroll', rolagem.current, true); rolagem.current = null; }
  if (!novo) return;
  rolagem.current = e => { if (!painel.current?.contains(e.target as Node) && e.timeStamp - nasceu > 350 && document.activeElement?.tagName !== 'INPUT') painel.current?.hidePopover?.(); }; addEventListener('scroll', rolagem.current, true);
  requestAnimationFrame(() => { const m = painel.current?.querySelector<HTMLElement>('[aria-selected=true]'); m?.scrollIntoView({ block: 'nearest' }); m?.focus({ preventScroll: true }); });
 };
 return <span className={`seletor ${className}`} data-aberto={aberto}>
  <button ref={botao} type="button" id={id} className="seletor-botao" role="combobox" aria-haspopup="listbox" aria-expanded={aberto} aria-controls={lista} disabled={disabled} autoFocus={autoFocus} {...aria} onPointerDown={e => { if (aberto) e.currentTarget.dataset.fechando = '1'; }} onClick={e => { e.preventDefault(); if (e.currentTarget.dataset.fechando) { delete e.currentTarget.dataset.fechando; if (aberto) fechar(); return; } abrir(); }} onKeyDown={e => { if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); abrir(); } }}><span>{atual?.rotulo || '—'}</span><ChevronDown size={16} aria-hidden="true"/></button>
  <div ref={painel} popover="auto" className="seletor-painel" data-aberto={aberto} style={lugar} onToggle={e => alternou((e as unknown as ToggleEvent).newState === 'open', e.timeStamp)} onKeyDown={teclas} onClick={e => { e.preventDefault(); e.stopPropagation(); }}>
   {aberto && <>{comBusca && <div className="seletor-busca"><Search size={15} aria-hidden="true"/><input type="text" value={busca} placeholder="Filtrar" aria-label="Filtrar opções" onChange={e => setBusca(e.target.value)}/></div>}
   <div id={lista} role="listbox" aria-label={aria['aria-label']} className="seletor-lista" data-colunas={colunas}>{visiveis.map((o, i) => <button key={o.valor + i} type="button" role="option" tabIndex={-1} aria-selected={o === atual} disabled={o.travada} onClick={() => escolher(o)}><span>{o.rotulo}</span>{o === atual && <Check size={15} aria-hidden="true"/>}</button>)}{!visiveis.length && <p>Nada com esse nome.</p>}</div></>}
  </div>
 </span>;
}
