'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Camera as IconeCamera, ImagePlus } from 'lucide-react';
import Camera, { fotografar } from './camera';
import RecorteImagem from './recorte-imagem';
import { conferirArquivo, prepararParaChat, type FinalidadeImagem } from './imagem-comunidade-preparo';
import './imagem-comunidade.css';

type Props = { finalidade: FinalidadeImagem; onEnviada: (url: string) => void; disabled?: boolean; compacto?: boolean; onOcupado?: (ocupado: boolean) => void };
export function ImagemComunidade({ finalidade, onEnviada, disabled = false, compacto = false, onOcupado }: Props) {
 const id = useId(), entrada = useRef<HTMLInputElement>(null), envio = useRef<XMLHttpRequest | null>(null), geracao = useRef(0);
 const callbacks = useRef({ onEnviada, onOcupado }), urlPrevia = useRef('');
 const [arquivo, setArquivo] = useState<File | null>(null), [previa, setPrevia] = useState('');
 const [ocupado, setOcupado] = useState(false), [progresso, setProgresso] = useState(0), [mensagem, setMensagem] = useState('');
 const [enviada, setEnviada] = useState(false), [recortar, setRecortar] = useState<File | null>(null), [camera, setCamera] = useState(false);
 useEffect(() => { callbacks.current = { onEnviada, onOcupado }; }, [onEnviada, onOcupado]);
 useEffect(() => () => { geracao.current++; if (envio.current) { envio.current.onload = null; envio.current.onabort = null; envio.current.abort(); } callbacks.current.onOcupado?.(false); if (urlPrevia.current) URL.revokeObjectURL(urlPrevia.current); }, []);
 function selecionarArquivo(novo: File) { if (urlPrevia.current) URL.revokeObjectURL(urlPrevia.current); urlPrevia.current = URL.createObjectURL(novo); setArquivo(novo); setPrevia(urlPrevia.current); }
 function marcar(estado: boolean) { setOcupado(estado); callbacks.current.onOcupado?.(estado); }
 function cancelar() { geracao.current++; envio.current?.abort(); envio.current = null; marcar(false); setMensagem('Envio cancelado. Você pode tentar novamente.'); }
 async function enviar(origem: File | null, pronto = false) {
  if (!origem || ocupado || disabled) return;
  const tentativa = ++geracao.current; marcar(true); setEnviada(false); setMensagem('Preparando imagem…'); setProgresso(0);
  try {
   const pronta = pronto || finalidade !== 'chat' ? origem : await prepararParaChat(origem, p => { if (tentativa === geracao.current) setMensagem(`Preparando GIF… ${Math.round(p * 100)}%`); });
   if (tentativa !== geracao.current) return;
   selecionarArquivo(pronta); setMensagem('Enviando imagem…');
   const requisicao = new XMLHttpRequest(); envio.current = requisicao;
   const terminar = (texto: string) => { if (tentativa !== geracao.current) return; envio.current = null; marcar(false); setMensagem(texto); };
   requisicao.open('POST', '/api/comunidade/imagens'); requisicao.timeout = 60000;
   requisicao.setRequestHeader('Content-Type', pronta.type); requisicao.setRequestHeader('X-Finalidade', finalidade);
   requisicao.setRequestHeader('X-Tamanho-Arquivo', String(pronta.size));
   requisicao.upload.onprogress = evento => { if (tentativa === geracao.current && evento.lengthComputable) setProgresso(Math.round(evento.loaded / evento.total * 100)); };
   requisicao.onload = () => {
    if (tentativa !== geracao.current) return;
    let resposta: { url?: string; erro?: string } = {};
    try { resposta = JSON.parse(requisicao.responseText); } catch { /* Mensagem padrão abaixo. */ }
    if (requisicao.status >= 200 && requisicao.status < 300 && resposta.url?.startsWith('/api/comunidade/imagens/')) {
     terminar('Imagem enviada.'); setEnviada(true); callbacks.current.onEnviada(resposta.url);
    } else terminar(resposta.erro || 'Não foi possível enviar. Tente novamente.');
   };
   requisicao.onerror = () => terminar('A conexão falhou. Sua imagem continua aqui para tentar novamente.');
   requisicao.ontimeout = () => terminar('O envio demorou demais. Tente novamente.');
   requisicao.onabort = () => terminar('Envio cancelado. Você pode tentar novamente.');
   requisicao.send(pronta);
  } catch (erro) { if (tentativa === geracao.current) { marcar(false); setMensagem(erro instanceof Error ? erro.message : 'Não foi possível preparar a imagem. Tente novamente.'); } }
 }
 function escolher(selecionada?: File) {
  if (!selecionada) return;
  try { conferirArquivo(selecionada); } catch (e) { setMensagem(e instanceof Error ? e.message : 'Escolha outro arquivo.'); return; }
  setMensagem('');
  if (finalidade === 'chat') { selecionarArquivo(selecionada); void enviar(selecionada); } else setRecortar(selecionada);
 }
 return <div className="imagem-comunidade">
  <input ref={entrada} id={id} type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,image/gif" disabled={disabled || ocupado}
   aria-label={`Escolher imagem para ${finalidade === 'avatar' ? 'foto de perfil' : finalidade === 'banner' ? 'capa do perfil' : 'o chat'}`}
   onChange={evento => { escolher(evento.target.files?.[0]); evento.target.value = ''; }} />
  <div className="imagem-comunidade-acoes">
   <button type="button" className="button button-secondary" disabled={disabled || ocupado} aria-label="Escolher imagem do dispositivo" onClick={() => entrada.current?.click()}>{compacto ? <ImagePlus size={20}/> : <><ImagePlus size={17}/>Escolher foto ou GIF</>}</button>
   {finalidade === 'avatar' && !ocupado && <button type="button" className="button button-secondary" disabled={disabled} onClick={() => setCamera(true)}><IconeCamera size={17}/>Câmera</button>}
   {arquivo && !ocupado && !enviada && <button type="button" className="button button-secondary" disabled={disabled} onClick={() => void enviar(arquivo, true)}>Tentar novamente</button>}
   {ocupado && <button type="button" className="button button-secondary" onClick={cancelar}>Cancelar envio</button>}
  </div>
  {recortar && (finalidade === 'avatar' || finalidade === 'banner') && <RecorteImagem arquivo={recortar} finalidade={finalidade} aoFechar={() => setRecortar(null)} aoPronto={f => { setRecortar(null); selecionarArquivo(f); void enviar(f, true); }}/>}
  {camera && <Camera titulo="Sua foto" motivo="Precisamos da câmera só para tirar a foto do seu perfil. Nada é gravado, e você ajusta antes de enviar." aoFechar={() => setCamera(false)}>{(video, encerrar) => <button type="button" className="button button-primary" onClick={() => void fotografar(video).then(f => { encerrar(); setRecortar(f); }).catch(e => { encerrar(); setMensagem(e.message); })}>Tirar foto</button>}</Camera>}
  {previa && finalidade === 'chat' && (!compacto || !enviada) && <img className="imagem-comunidade-previa" src={previa} alt="Prévia da imagem selecionada" />}
  {ocupado && <progress value={progresso} max={100} aria-label="Progresso do envio da imagem" />}
  {!compacto && <p className="imagem-comunidade-ajuda">Foto ou GIF de até 60 MB. Você ajusta antes de enviar.</p>}
  {mensagem && <p className="imagem-comunidade-status" role="status" aria-live="polite">{mensagem}</p>}
 </div>;
}
export default ImagemComunidade;
