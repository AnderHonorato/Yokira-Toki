'use client';
import { useEffect, useRef, useState } from 'react';
import { Flag, X } from 'lucide-react';
import { pedirDenuncia, type AlvoDenuncia } from '@/lib/denuncia';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import './denuncia.css';

const MOTIVOS = ['Ofensa ou assédio', 'Spam ou golpe', 'Conteúdo impróprio', 'Spoiler sem aviso', 'Se passa por outra pessoa'];
export function BotaoDenunciar(alvo: AlvoDenuncia) { return <button type="button" className="denunciar" aria-label={`Denunciar ${alvo.nome}`} title="Denunciar" onClick={() => pedirDenuncia(alvo)}><Flag size={15}/></button>; }
/** Uma janela só para o site todo. */
export default function JanelaDenuncia() {
 const [alvo, setAlvo] = useState<AlvoDenuncia | null>(null), [motivo, setMotivo] = useState(''), [mais, setMais] = useState(''), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState(''), janela = useRef<HTMLDialogElement>(null);
 useEffect(() => { const abrir = (e: Event) => { setAlvo((e as CustomEvent<AlvoDenuncia>).detail); setMotivo(''); setMais(''); setErro(''); janela.current?.showModal(); }; window.addEventListener('yokira:denunciar', abrir); return () => window.removeEventListener('yokira:denunciar', abrir); }, []);
 const fechar = () => janela.current?.close();
 async function enviar() {
  if (!alvo || !motivo) return; setOcupado(true); setErro('');
  try { await requisicaoSocial(null, { acao: 'denunciar', alvoTipo: alvo.tipo, alvoId: alvo.id, motivo: mais.trim() ? `${motivo}: ${mais.trim()}` : motivo }); fechar(); avisarPortal('Recebemos sua denúncia. Obrigado por cuidar do site!'); } catch (e) { setErro(mensagemErro(e)); } finally { setOcupado(false); }
 }
 return <dialog ref={janela} className="denuncia" aria-labelledby="denuncia-titulo" onClick={e => { if (e.target === e.currentTarget) fechar(); }}><div>
  <header><h2 id="denuncia-titulo">{alvo?.tipo === 'perfil' ? `Denunciar ${alvo.nome}` : 'Denunciar mensagem'}</h2><button type="button" aria-label="Fechar" onClick={fechar}><X size={20}/></button></header>
  <div role="radiogroup" aria-label="Motivo">{MOTIVOS.map(m => <button key={m} type="button" role="radio" aria-checked={motivo === m} onClick={() => setMotivo(m)}>{m}</button>)}</div>
  <input value={mais} maxLength={200} onChange={e => setMais(e.target.value)} placeholder="Quer contar mais? (opcional)" aria-label="Detalhes"/>
  {erro && <p role="alert">{erro}</p>}<small>Só a equipe vê. A pessoa não é avisada.</small>
  <button type="button" className="button button-primary" disabled={!motivo || ocupado} onClick={() => void enviar()}>{ocupado ? 'Enviando…' : 'Enviar'}</button></div></dialog>;
}
