'use client';
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowUp, Check, Send, Sparkles } from 'lucide-react';
import { LIMITES_PEDIDO, chavePedido } from '@/lib/eventos-comunidade';
import { avisarPortal, exigirConta, mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import type { Titulo } from './catalogo';
import { Gema } from './gema';
import './pedir-anime.css';

type Navegar = (p: string, v?: Record<string, string>) => void;
type Pedido = { id: string; nome: string; votos: number; meu: boolean };
type Painel = { pedidos: Pedido[]; atendidos: { id: string; nome: string; tituloId: string }[]; restam: number };
function usePedidos(navegar: Navegar) {
 const [painel, setPainel] = useState<Painel | null>(null), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(''), [feitos, setFeitos] = useState<string[]>([]);
 const carregar = useCallback(() => requisicaoSocial<Painel>({ acao: 'pedidos' }).then(p => { setPainel(p); setErro(''); }).catch(e => setErro(mensagemErro(e))), []);
 useEffect(() => { void carregar(); }, [carregar]);
 async function pedir(nome: string) {
  if (!exigirConta()) return false;
  setOcupado('novo');
  try {
   const r = await requisicaoSocial<{ tituloId?: string; novo?: boolean }>(null, { acao: 'pedir-anime', nome });
   if (r.tituloId) { avisarPortal('Esse já está no acervo!'); navegar('titulo', { id: r.tituloId }); return true; }
   setFeitos(f => [...f, chavePedido(nome)]); avisarPortal(r.novo ? 'Pedido feito! Avisamos no sino quando a equipe responder.' : 'Já tinham pedido: seu voto entrou.');
   await carregar(); return true;
  } catch (e) { avisarPortal(mensagemErro(e)); return false; } finally { setOcupado(''); }
 }
 async function votar(p: Pedido) {
  if (!exigirConta()) return;
  setOcupado(p.id);
  try { await requisicaoSocial(null, { acao: 'pedido-votar', id: p.id, votar: !p.meu }); await carregar(); } catch (e) { avisarPortal(mensagemErro(e)); } finally { setOcupado(''); }
 }
 return { painel, erro, ocupado, feitos, pedir, votar };
}
function MaisPedidos({ pedidos, ocupado, votar }: { pedidos: Pedido[]; ocupado: string; votar: (p: Pedido) => void }) {
 const maior = Math.max(1, ...pedidos.map(p => p.votos));
 return <ol className="pedidos-lista">{pedidos.map((p, i) => <li key={p.id} style={{ '--i': Math.min(i, 12), '--p': p.votos / maior } as CSSProperties}><span>{p.nome}</span>
  <button type="button" aria-pressed={p.meu} aria-label={`${p.meu ? 'Tirar voto de' : 'Votar em'} ${p.nome}, ${p.votos} ${p.votos === 1 ? 'voto' : 'votos'}`} disabled={ocupado === p.id} onClick={() => votar(p)}><ArrowUp size={17}/><b key={p.votos}>{p.votos}</b></button></li>)}</ol>;
}
/** Cartão da busca: aparece quando o acervo não tem o nome procurado. */
export default function PedirAnime({ nome, navegar }: { nome: string; navegar: Navegar }) {
 const { painel, ocupado, feitos, pedir, votar } = usePedidos(navegar), limpo = nome.trim().slice(0, LIMITES_PEDIDO.nome), chave = chavePedido(limpo);
 const feito = feitos.includes(chave) || !!painel?.pedidos.some(p => p.meu && chavePedido(p.nome) === chave), outros = painel?.pedidos.filter(p => chavePedido(p.nome) !== chave).slice(0, 5) || [];
 if (chave.length < 2) return null;
 return <section className="pedir" aria-label="Pedir um anime">
  <div className="pedir-cartao" data-feito={feito}><Gema corte="gota" cor="#5cb6ff" tamanho={84}/><div><h2>{feito ? 'Pedido anotado!' : <>Quer <em>{limpo}</em> por aqui?</>}</h2><p>{feito ? 'O sino avisa quando a equipe responder.' : 'Peça e chame mais gente para votar.'}</p></div>
   {feito ? <span className="pedir-ok"><Check size={26} aria-hidden="true"/></span> : <button type="button" className="button button-primary" disabled={!!ocupado} onClick={() => void pedir(limpo)}><Send size={17}/>{ocupado === 'novo' ? 'Pedindo…' : 'Pedir'}</button>}</div>
  {outros.length > 0 && <div><h3>Mais pedidos</h3><MaisPedidos pedidos={outros} ocupado={ocupado} votar={p => void votar(p)}/></div>}
 </section>;
}
/** Aba "Pedidos" do Para você. */
export function Pedidos({ catalogo, navegar }: { catalogo: Titulo[]; navegar: Navegar }) {
 const { painel, erro, ocupado, pedir, votar } = usePedidos(navegar), [nome, setNome] = useState('');
 async function enviar(e: FormEvent) { e.preventDefault(); if (await pedir(nome)) setNome(''); }
 if (!painel) return <p role={erro ? 'alert' : 'status'}>{erro || 'Carregando pedidos…'}</p>;
 const chegaram = painel.atendidos.flatMap(a => { const t = catalogo.find(x => x.id === a.tituloId); return t ? [{ ...a, t }] : []; });
 return <div className="pedidos"><form className="pedir-cartao" onSubmit={e => void enviar(e)}><Gema corte="gota" cor="#5cb6ff" tamanho={96}/><div><h2>O que está faltando?</h2>
   <input type="text" aria-label="Nome do anime" placeholder="Nome do anime" maxLength={LIMITES_PEDIDO.nome} value={nome} onChange={e => setNome(e.target.value)}/></div>
   <button type="submit" className="button button-primary" disabled={!!ocupado || chavePedido(nome).length < 2}><Send size={17}/>Pedir</button></form>
  {painel.pedidos.length ? <section><h2>Mais pedidos</h2><MaisPedidos pedidos={painel.pedidos} ocupado={ocupado} votar={p => void votar(p)}/></section> : <p className="pedidos-vazio">Ninguém pediu nada ainda. Comece você!</p>}
  {chegaram.length > 0 && <section><h2><Sparkles size={18} aria-hidden="true"/>Chegaram</h2><div className="pedidos-chegaram">{chegaram.map(({ id, t }, i) => <button type="button" key={id} style={{ '--i': i } as CSSProperties} onClick={() => navegar('titulo', { id: t.id })}><img src={t.poster} alt="" loading="lazy"/><span>{t.nome}</span></button>)}</div></section>}
 </div>;
}
