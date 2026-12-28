'use client';
import { useEffect, useRef, useState } from 'react';
import { ExternalLink, EyeOff, HeartHandshake, X } from 'lucide-react';
import { enderecoLoja, temAmazon, type Apoio } from '@/lib/lojas';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import { BordaCapa } from './borda-capa';
import BotaoCopiar from './botao-copiar';
import { SeloApoiador } from './selo-apoiador';
import './apoio.css';

/** Onde ver com licença ou comprar. Só aparece se a equipe cadastrou alguma loja. */
export function Lojas({ apoio, anime }: { apoio?: Apoio; anime: string }) {
 const lojas = (apoio?.lojas || []).flatMap(l => { const url = enderecoLoja(l.url, anime); return url ? [{ nome: l.nome, url }] : []; });
 if (!lojas.length) return null;
 return <section className="lojas" aria-label="Onde ver e comprar"><h2>Onde ver e comprar <small>(links patrocinados)</small></h2>
  <div>{lojas.map(l => <a key={l.nome + l.url} href={l.url} target="_blank" rel="sponsored noopener noreferrer">{l.nome}<ExternalLink size={14} aria-hidden="true"/></a>)}</div>
  {temAmazon(apoio!.lojas) && <p>Como Associado da Amazon, o site ganha por compras qualificadas.</p>}</section>;
}
/** Botão discreto do rodapé, para quem quiser ajudar a manter o site. */
type MeuApoio = { ativo: boolean; ate: number; avisou: boolean };
export function Apoiar({ apoio, nome, logado = false }: { apoio?: Apoio; nome: string; logado?: boolean }) {
 const [meu, setMeu] = useState<MeuApoio | null>(null), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false);
 const [aberto, setAberto] = useState(false), janela = useRef<HTMLDialogElement>(null);
 useEffect(() => { const d = janela.current; if (aberto && d && !d.open) d.showModal(); }, [aberto]);
 useEffect(() => { if (!aberto || !logado) return; let vivo = true; requisicaoSocial<MeuApoio>({ acao: 'meu-apoio' }).then(m => { if (vivo) setMeu(m); }).catch(() => { /* Sem a situação, a janela continua útil. */ }); return () => { vivo = false; }; }, [aberto, logado]);
 async function avisar() { setOcupado(true); setErro(''); try { await requisicaoSocial(null, { acao: 'apoio-avisar' }); setMeu(m => ({ ativo: false, ate: 0, ...m, avisou: true })); } catch (e) { setErro(mensagemErro(e)); } finally { setOcupado(false); } }
 if (!apoio?.pix && !apoio?.link) return null;
 return <><button type="button" className="apoiar" onClick={() => setAberto(true)}><HeartHandshake size={17} aria-hidden="true"/>Apoiar</button>
  {aberto && <dialog ref={janela} className="apoio-janela" aria-labelledby="apoio-titulo" onClose={() => setAberto(false)} onClick={e => { if (e.target === e.currentTarget) janela.current?.close(); }}><div>
   <button type="button" className="apoio-fechar" aria-label="Fechar" onClick={() => janela.current?.close()}><X size={19}/></button>
   <span className="apoio-arte" aria-hidden="true"><HeartHandshake size={44}/></span>
   <h2 id="apoio-titulo">Ajude o {nome} a crescer</h2>{meu?.ativo ? <p className="apoio-ok">{meu.ate ? `Seu apoio vale até ${new Date(meu.ate).toLocaleDateString('pt-BR')}. Obrigado!` : 'Você apoia o site. Obrigado!'}</p> : <p>Quem apoia ganha:</p>}
   <ul className="apoio-ganhos"><li><span><EyeOff size={34} aria-hidden="true"/></span>Site sem anúncios</li><li><span><span className="borda-mini"><i className="apoio-capa"/><BordaCapa id="apoiador" canto={24}/></span></span>Borda, moldura e tema</li><li><span><SeloApoiador tamanho={44}/></span>Selo no perfil</li></ul>
   {apoio.pix && <div className="apoio-pix"><span><small>Chave Pix</small><b>{apoio.pix}</b></span><BotaoCopiar texto={apoio.pix}/></div>}
   {apoio.link && <a className="button button-primary" href={apoio.link} target="_blank" rel="noopener noreferrer">Apoiar todo mês<ExternalLink size={15} aria-hidden="true"/></a>}
   {!logado ? <p>Entre na sua conta para receber.</p> : meu?.avisou ? <p className="apoio-ok" role="status">Recebemos! A equipe confere e avisa no sino.</p> : meu && <button type="button" className="button button-subtle" disabled={ocupado} onClick={() => void avisar()}>{meu.ativo ? 'Renovei meu apoio' : 'Já apoiei'}</button>}
   {erro && <p role="alert">{erro}</p>}
  </div></dialog>}</>;
}
