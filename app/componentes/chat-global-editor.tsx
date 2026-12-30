'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { MensagemChat } from '../../lib/chat';
import { Retrato } from './cartao-perfil';
import ImagemComunidade from './imagem-comunidade';
import { EyeOff, Reply, SendHorizontal } from 'lucide-react';
import { Icone } from './icones';

type Props = { resposta: MensagemChat | null; soltar: () => void; pessoas: { handle: string; nome: string; avatar?: string; moldura?: string; progresso?: number; premium?: boolean }[]; fechado: boolean; ativo: boolean; autenticado: boolean; entrar: () => void; enviar: (dados: Record<string, unknown>) => Promise<unknown>; aoEnviar: () => void; digitar: (ativo: boolean) => void };
export default function ChatGlobalEditor({ resposta, soltar, pessoas, fechado, ativo, autenticado, entrar, enviar, aoEnviar, digitar }: Props) {
 const [corpo, setCorpo] = useState(''), [imagem, setImagem] = useState(''), [erro, setErro] = useState('');
 const [enviando, setEnviando] = useState(false), [upload, setUpload] = useState(false), [revisao, setRevisao] = useState(0);
 const tentativa = useRef<{ assinatura: string; id: string } | null>(null);
 const [spoiler, setSpoiler] = useState(false), [chamando, setChamando] = useState<{ de: number; texto: string } | null>(null), [marcada, setMarcada] = useState(0), campo = useRef<HTMLTextAreaElement>(null);
 const achadas = chamando ? pessoas.filter(p => p.handle.startsWith(chamando.texto) || p.nome.toLowerCase().startsWith(chamando.texto)).slice(0, 5) : [];
 useEffect(() => { if (resposta) campo.current?.focus(); }, [resposta]);
 /** Procura um @ que esteja sendo escrito logo antes do cursor. */
 const procurar = (texto: string, ate: number) => { const m = /(?:^|[^\w@])@([a-z0-9_]{0,24})$/i.exec(texto.slice(0, ate)); setChamando(m ? { de: ate - m[1].length, texto: m[1].toLowerCase() } : null); setMarcada(0); };
 const chamar = (handle: string) => { if (!chamando) return; const ate = chamando.de + chamando.texto.length, novo = `${corpo.slice(0, chamando.de)}${handle} ${corpo.slice(ate)}`.slice(0, 1000), lugar = chamando.de + handle.length + 1; setCorpo(novo); setChamando(null); requestAnimationFrame(() => { campo.current?.focus(); campo.current?.setSelectionRange(lugar, lugar); }); };
 const trava = useRef(false), formulario = useRef<HTMLFormElement>(null);
 const publicar = async (e: FormEvent) => {
  e.preventDefault();
  if (trava.current || upload || !ativo || (!corpo.trim() && !imagem)) return;
  trava.current = true; setEnviando(true); setErro('');
  try {
   const assinatura = JSON.stringify([corpo.trim(), imagem, spoiler, resposta?.id]);
   if (tentativa.current?.assinatura !== assinatura) tentativa.current = { assinatura, id: crypto.randomUUID() };
   await enviar({ requisicaoId: tentativa.current.id, ...(corpo.trim() ? { corpo: corpo.trim() } : {}), ...(imagem ? { imagem } : {}), ...(resposta ? { respostaId: resposta.id } : {}), ...(spoiler && corpo.trim() ? { spoiler: true } : {}) });
   tentativa.current = null; digitar(false); setCorpo(''); setSpoiler(false); setChamando(null); soltar(); setImagem(''); setRevisao(v => v + 1); aoEnviar();
  } catch (e) { setErro(e instanceof Error ? e.message : 'Mensagem não enviada. Tente novamente.'); }
  finally { trava.current = false; setEnviando(false); }
 };
 if (fechado) return <div className="chat-global-acesso"><p>O chat está fechado agora. Volte daqui a pouco!</p></div>;
 if (!ativo) return <div className="chat-global-acesso">{autenticado ? <p>Sua conta precisa estar ativa para participar.</p> : <><p>Entre na sua conta para conversar e compartilhar fotos.</p><button type="button" className="button button-primary" onClick={entrar}>Entrar ou criar conta</button></>}</div>;
 return <form className="chat-global-editor" ref={formulario} onSubmit={e => void publicar(e)}>
  {resposta && <div className="chat-respondendo"><Reply size={16}/><span><b>{resposta.autor.nome}</b><small>{resposta.spoiler ? 'Spoiler' : resposta.corpo || 'Foto'}</small></span><button type="button" aria-label="Cancelar resposta" onClick={soltar}><Icone nome="fechar" tamanho={14}/></button></div>}
  {achadas.length > 0 && <div className="chat-mencoes" role="listbox" aria-label="Mencionar alguém">{achadas.map((p, i) => <button type="button" role="option" aria-selected={i === marcada} key={p.handle} onPointerDown={e => e.preventDefault()} onClick={() => chamar(p.handle)}><Retrato pessoa={p} tamanho={28}/><b>{p.nome}</b><small>@{p.handle}</small></button>)}</div>}
  {imagem && <div className="chat-global-anexo"><img src={imagem} alt="Foto anexada à sua mensagem"/><span>Pronta para enviar</span><button type="button" onClick={() => { setImagem(''); setRevisao(v => v + 1); }} disabled={enviando} aria-label="Remover foto"><Icone nome="fechar" tamanho={14}/></button></div>}
  <div className="chat-global-linha"><ImagemComunidade key={revisao} compacto finalidade="chat" onEnviada={setImagem} onOcupado={ocupado=>{setUpload(ocupado);if(ocupado)setImagem('');}} disabled={enviando || upload}/>
   <textarea ref={campo} id="chat-global-texto" aria-label="Sua mensagem" rows={1} maxLength={1000} value={corpo} disabled={enviando} placeholder="Mensagem"
    onChange={e => { setCorpo(e.target.value); procurar(e.target.value, e.target.selectionStart); digitar(!!e.target.value.trim()); }} onKeyDown={e => { if (achadas.length) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setMarcada(v => (v + (e.key === 'ArrowDown' ? 1 : achadas.length - 1)) % achadas.length); return; } if ((e.key === 'Enter' && !e.nativeEvent.isComposing) || e.key === 'Tab') { e.preventDefault(); chamar(achadas[marcada].handle); return; } if (e.key === 'Escape') { e.preventDefault(); setChamando(null); return; } } if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); formulario.current?.requestSubmit(); } }}/>
   {!!corpo.trim() && <button type="button" className="chat-spoiler" aria-pressed={spoiler} aria-label="Marcar como spoiler" title="Spoiler" onClick={() => setSpoiler(v => !v)}><EyeOff size={18}/></button>}
   <button type="submit" className="chat-global-enviar" data-pronto={!!(corpo.trim() || imagem)} aria-label={enviando ? 'Enviando' : 'Enviar'} disabled={enviando || upload || (!corpo.trim() && !imagem)}><SendHorizontal size={20}/></button></div>
  {corpo.length > 800 && <small className="chat-contador">{corpo.length}/1000</small>}
  {erro && <p className="chat-global-erro" role="alert">{erro}</p>}
 </form>;
}
