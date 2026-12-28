'use client';
import { useRef, useState, type FormEvent } from 'react';
import ImagemComunidade from './imagem-comunidade';
import { SendHorizontal } from 'lucide-react';
import { Icone } from './icones';

type Props = { fechado: boolean; ativo: boolean; autenticado: boolean; entrar: () => void; enviar: (dados: Record<string, unknown>) => Promise<unknown>; aoEnviar: () => void; digitar: (ativo: boolean) => void };
export default function ChatGlobalEditor({ fechado, ativo, autenticado, entrar, enviar, aoEnviar, digitar }: Props) {
 const [corpo, setCorpo] = useState(''), [imagem, setImagem] = useState(''), [erro, setErro] = useState('');
 const [enviando, setEnviando] = useState(false), [upload, setUpload] = useState(false), [revisao, setRevisao] = useState(0);
 const tentativa = useRef<{ assinatura: string; id: string } | null>(null);
 const trava = useRef(false), formulario = useRef<HTMLFormElement>(null);
 const publicar = async (e: FormEvent) => {
  e.preventDefault();
  if (trava.current || upload || !ativo || (!corpo.trim() && !imagem)) return;
  trava.current = true; setEnviando(true); setErro('');
  try {
   const assinatura = JSON.stringify([corpo.trim(), imagem]);
   if (tentativa.current?.assinatura !== assinatura) tentativa.current = { assinatura, id: crypto.randomUUID() };
   await enviar({ requisicaoId: tentativa.current.id, ...(corpo.trim() ? { corpo: corpo.trim() } : {}), ...(imagem ? { imagem } : {}) });
   tentativa.current = null; digitar(false); setCorpo(''); setImagem(''); setRevisao(v => v + 1); aoEnviar();
  } catch (e) { setErro(e instanceof Error ? e.message : 'Mensagem não enviada. Tente novamente.'); }
  finally { trava.current = false; setEnviando(false); }
 };
 if (fechado) return <div className="chat-global-acesso"><p>O chat está fechado agora. Volte daqui a pouco!</p></div>;
 if (!ativo) return <div className="chat-global-acesso">{autenticado ? <p>Sua conta precisa estar ativa para participar.</p> : <><p>Entre na sua conta para conversar e compartilhar fotos.</p><button type="button" className="button button-primary" onClick={entrar}>Entrar ou criar conta</button></>}</div>;
 return <form className="chat-global-editor" ref={formulario} onSubmit={e => void publicar(e)}>
  {imagem && <div className="chat-global-anexo"><img src={imagem} alt="Foto anexada à sua mensagem"/><span>Pronta para enviar</span><button type="button" onClick={() => { setImagem(''); setRevisao(v => v + 1); }} disabled={enviando} aria-label="Remover foto"><Icone nome="fechar" tamanho={14}/></button></div>}
  <div className="chat-global-linha"><ImagemComunidade key={revisao} compacto finalidade="chat" onEnviada={setImagem} onOcupado={ocupado=>{setUpload(ocupado);if(ocupado)setImagem('');}} disabled={enviando || upload}/>
   <textarea id="chat-global-texto" aria-label="Sua mensagem" rows={1} maxLength={1000} value={corpo} disabled={enviando} placeholder="Mensagem"
    onChange={e => { setCorpo(e.target.value); digitar(!!e.target.value.trim()); }} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); formulario.current?.requestSubmit(); } }}/>
   <button type="submit" className="chat-global-enviar" data-pronto={!!(corpo.trim() || imagem)} aria-label={enviando ? 'Enviando' : 'Enviar'} disabled={enviando || upload || (!corpo.trim() && !imagem)}><SendHorizontal size={20}/></button></div>
  {corpo.length > 800 && <small className="chat-contador">{corpo.length}/1000</small>}
  {erro && <p className="chat-global-erro" role="alert">{erro}</p>}
 </form>;
}
