'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PenLine, X } from 'lucide-react';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import './pessoas.css';
import type { Mensagem } from '@/lib/servidor/conversas';

/** Correção de texto no chat e nas salas. A visibilidade continua a mesma, e o motivo fica no histórico. */
export function EditarMensagem({ mensagem: m, aoFechar, aoSalvar }: { mensagem: Mensagem; aoFechar: () => void; aoSalvar: (corpo: string) => void }) {
 const janela = useRef<HTMLDialogElement>(null), [corpo, setCorpo] = useState(m.corpo), [motivo, setMotivo] = useState(''), [erro, setErro] = useState(''), [enviando, setEnviando] = useState(false);
 useEffect(() => { const d = janela.current; if (d && !d.open) d.showModal(); }, []);
 const vazio = !corpo.trim() && !m.imagemId && !m.convite, pronto = !vazio && corpo !== m.corpo && motivo.trim().length >= 8;
 async function salvar(e: FormEvent) {
  e.preventDefault(); if (!pronto || enviando) return; setEnviando(true); setErro('');
  try { await requisicaoSocial(null, { acao: m.lugar === 'chat' ? 'chat-global-moderar' : 'moderar-mensagem-sala', id: m.id, oculto: false, corpo, motivo: motivo.trim() }); aoSalvar(corpo); } catch (f) { setErro(mensagemErro(f)); setEnviando(false); }
 }
 return <dialog ref={janela} className="ps-janela" aria-labelledby="editar-mensagem" onClose={aoFechar} onClick={e => { if (e.target === janela.current && !enviando) janela.current?.close(); }}><form onSubmit={e => void salvar(e)}>
  <header><PenLine size={21} aria-hidden="true"/><h2 id="editar-mensagem">Editar texto de {m.autor.nome}</h2><button type="button" aria-label="Fechar" disabled={enviando} onClick={() => janela.current?.close()}><X size={19}/></button></header>
  <label>Texto<textarea autoFocus rows={4} maxLength={1000} value={corpo} onChange={e => setCorpo(e.target.value)}/></label>
  <label>Motivo (só a equipe vê)<input minLength={8} maxLength={500} value={motivo} placeholder="Ao menos 8 letras" onChange={e => setMotivo(e.target.value)}/></label>{erro && <p className="ps-erro" role="alert">{erro}</p>}
  <button className="button button-primary" disabled={!pronto || enviando}>{enviando ? 'Salvando…' : 'Salvar'}</button></form></dialog>;
}
