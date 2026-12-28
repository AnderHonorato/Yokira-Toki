'use client';
import { useEffect, useRef, useState } from 'react';
import { ExternalLink, HeartHandshake, X } from 'lucide-react';
import { enderecoLoja, temAmazon, type Apoio } from '@/lib/lojas';
import BotaoCopiar from './botao-copiar';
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
export function Apoiar({ apoio, nome }: { apoio?: Apoio; nome: string }) {
 const [aberto, setAberto] = useState(false), janela = useRef<HTMLDialogElement>(null);
 useEffect(() => { const d = janela.current; if (aberto && d && !d.open) d.showModal(); }, [aberto]);
 if (!apoio?.pix && !apoio?.link) return null;
 return <><button type="button" className="apoiar" onClick={() => setAberto(true)}><HeartHandshake size={17} aria-hidden="true"/>Apoiar</button>
  {aberto && <dialog ref={janela} className="apoio-janela" aria-labelledby="apoio-titulo" onClose={() => setAberto(false)} onClick={e => { if (e.target === e.currentTarget) janela.current?.close(); }}><div>
   <button type="button" className="apoio-fechar" aria-label="Fechar" onClick={() => janela.current?.close()}><X size={19}/></button>
   <span className="apoio-arte" aria-hidden="true"><HeartHandshake size={44}/></span>
   <h2 id="apoio-titulo">Ajude o {nome} a crescer</h2><p>Qualquer valor ajuda a manter o site no ar.</p>
   {apoio.pix && <div className="apoio-pix"><span><small>Chave Pix</small><b>{apoio.pix}</b></span><BotaoCopiar texto={apoio.pix}/></div>}
   {apoio.link && <a className="button button-primary" href={apoio.link} target="_blank" rel="noopener noreferrer">Apoiar todo mês<ExternalLink size={15} aria-hidden="true"/></a>}
  </div></dialog>}</>;
}
