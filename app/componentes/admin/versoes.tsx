'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { History, Undo2, X } from 'lucide-react';
import { haQuanto } from '@/lib/comunidade';
import { confirmar } from '@/lib/confirmar';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import './pessoas.css';
import './painel-equipe.css';

type Versao = { id: string; criadoEm: number; autor: string | null; nome: string; resumo: string };
/** Botão discreto que abre as versões guardadas do item. */
export default function Versoes({ tipo, id, aoVoltar, disabled }: { tipo: 'titulo' | 'editorial' | 'episodio'; id: string; aoVoltar: () => void; disabled?: boolean }) {
 const [aberto, setAberto] = useState(false), [lista, setLista] = useState<Versao[] | null>(null), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false), janela = useRef<HTMLDialogElement>(null);
 useEffect(() => {
  if (!aberto) return; const d = janela.current; if (d && !d.open) d.showModal();
  const c = new AbortController(); void requisicaoSocial<{ versoes: Versao[] }>({ acao: 'versoes', tipo, id }, undefined, c.signal).then(r => { setLista(r.versoes); setErro(''); }).catch(e => { if (!c.signal.aborted) setErro(mensagemErro(e)); });
  return () => c.abort();
 }, [aberto, tipo, id]);
 async function voltar(v: Versao) {
  if (!await confirmar({ titulo: 'Voltar para esta versão?', texto: 'O que está agora também fica guardado, então dá para desfazer.', acao: 'Voltar' })) return;
  setOcupado(true); try { await requisicaoSocial(null, { acao: 'versao-restaurar', id: v.id }); setAberto(false); aoVoltar(); } catch (e) { setErro(mensagemErro(e)); } finally { setOcupado(false); }
 }
 return <><button type="button" className="vd-icone eq-versoes-botao" aria-label="Versões anteriores" title="Versões anteriores" disabled={disabled} onClick={() => { setLista(null); setAberto(true); }}><History size={18}/></button>
  {aberto && <dialog ref={janela} className="ps-janela eq-versoes" aria-label="Versões anteriores" onClose={() => setAberto(false)} onClick={e => { if (e.target === janela.current) janela.current?.close(); }}><div>
   <header><History size={21} aria-hidden="true"/><h2>Versões anteriores</h2><button type="button" aria-label="Fechar" onClick={() => janela.current?.close()}><X size={19}/></button></header>
   {erro && <p role="alert">{erro}</p>}{!lista ? !erro && <i className="eq-fantasma"/> : lista.length ? <ul>{lista.map((v, i) => <li key={v.id} style={{ '--i': i } as CSSProperties}><div><b>{v.nome}</b><small>{v.resumo} · até {haQuanto(v.criadoEm)}{v.autor && `, quando ${v.autor} mudou`}</small></div><button type="button" className="button button-subtle" disabled={ocupado} onClick={() => void voltar(v)}><Undo2 size={15}/>Voltar</button></li>)}</ul> : <p className="eq-nada">Cada mudança guarda aqui como estava antes.</p>}
  </div></dialog>}</>;
}
