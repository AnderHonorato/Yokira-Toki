'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { X } from 'lucide-react';
import { conquistas, type ConquistaDefinicao } from '@/lib/conquistas';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import { EmblemaConquista } from './emblema-conquista';
import './comparar-estante.css';

type Dados = { nome: string; meus: string[]; dele: string[] };
const maior = (ids: Set<string>, familia: ConquistaDefinicao[]) => [...familia].reverse().find(c => ids.has(c.badgeId));
/** Duas estantes lado a lado, uma linha por família de emblemas. Só entre amigos. */
export default function CompararEstante({ handle, fechar }: { handle: string; fechar: () => void }) {
 const janela = useRef<HTMLDialogElement>(null), [d, setD] = useState<Dados | null>(null), [erro, setErro] = useState(''), [aba, setAba] = useState<'todos' | 'eu' | 'dele'>('todos');
 useEffect(() => { const j = janela.current; if (j && !j.open) j.showModal(); let vivo = true; void requisicaoSocial<Dados>({ acao: 'comparar-estante', handle }).then(r => { if (vivo) setD(r); }).catch(e => { if (vivo) setErro(mensagemErro(e)); }); return () => { vivo = false; }; }, [handle]);
 const familias = [...conquistas.reduce((m, c) => m.set(c.familia, [...(m.get(c.familia) || []), c]), new Map<string, ConquistaDefinicao[]>()).values()], eu = new Set(d?.meus), dele = new Set(d?.dele);
 const linhas = familias.map(f => ({ f, a: maior(eu, f), b: maior(dele, f) })).filter(l => l.a || l.b), nome = d?.nome.split(' ')[0] || '';
 const vence = (l: typeof linhas[number]) => (l.a?.estagio || 0) - (l.b?.estagio || 0), vistas = linhas.filter(l => aba === 'todos' || (aba === 'eu' ? vence(l) > 0 : vence(l) < 0)).sort((x, y) => (y.a?.estagio || 0) + (y.b?.estagio || 0) - (x.a?.estagio || 0) - (x.b?.estagio || 0));
 const lado = (c: ConquistaDefinicao | undefined, f: ConquistaDefinicao[], melhor: boolean) => <span className="comparar-lado" data-melhor={melhor}><EmblemaConquista badgeId={c?.badgeId || f[0].badgeId} tamanho={72} animado={!!c} bloqueado={!c} rotulo={false}/><small>{c ? c.titulo : 'Ainda não'}</small></span>;
 return <dialog ref={janela} className="comparar" aria-labelledby="comparar-titulo" onClose={fechar} onClick={e => { if (e.target === e.currentTarget) janela.current?.close(); }}><div>
  <header><h2 id="comparar-titulo">{d ? `Você e ${nome}` : 'Comparar estantes'}</h2><button type="button" aria-label="Fechar" onClick={() => janela.current?.close()}><X size={20}/></button></header>
  {erro ? <p role="alert">{erro}</p> : !d ? <p role="status">Abrindo as estantes…</p> : <>
   <div className="comparar-placar" style={{ '--parte': eu.size / Math.max(1, eu.size + dele.size) } as CSSProperties}><strong>{eu.size}</strong><i aria-hidden="true"/><strong>{dele.size}</strong></div>
   <nav className="segmentos" aria-label="O que mostrar">{([['todos', 'Todos'], ['eu', 'Você na frente'], ['dele', `${nome} na frente`]] as const).map(([id, n]) => <button type="button" key={id} aria-pressed={aba === id} onClick={() => setAba(id)}>{n}</button>)}</nav>
   <ul>{vistas.map(l => <li key={l.f[0].familia} style={{ '--c': l.f[0].cor } as CSSProperties}>{lado(l.a, l.f, vence(l) > 0)}<b aria-hidden="true">{vence(l) > 0 ? '‹' : vence(l) < 0 ? '›' : '='}</b>{lado(l.b, l.f, vence(l) < 0)}</li>)}</ul>{!vistas.length && <p>Nada por aqui.</p>}</>}
 </div></dialog>;
}
