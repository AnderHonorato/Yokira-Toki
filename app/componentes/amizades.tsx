'use client';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Search, X } from 'lucide-react';
import type { PainelAmizades, PessoaSocial } from '@/lib/social';
import { requisicaoSocial } from '@/lib/social-cliente';
import AcoesAmizade from './acoes-amizade';
import { AvatarComunidade } from './cartao-perfil';
import { PessoasSugeridas } from './sugestoes';
import { EmblemaNivel } from './emblema-nivel';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import './social.css';
import './privadas.css';
type Aba='amigos'|'recebidas'|'enviadas'|'bloqueados';
type Props = { abaInicial?:string; usuarioId: string; navegar?: (pagina: string, params?: Record<string,string>) => void };
export default function Amizades(props: Props) { return <Painel key={`${props.usuarioId}:${props.abaInicial||'amigos'}`} {...props}/>; }
function Painel({ navegar,abaInicial }: Props) {
 const [painel, setPainel] = useState<PainelAmizades | null>(null), [busca, setBusca] = useState(''), [termo, setTermo] = useState('');
 const [erro, setErro] = useState(''), [carregando, setCarregando] = useState(true), [aba, setAba] = useState<Aba>(['amigos','recebidas','enviadas','bloqueados'].includes(abaInicial||'')?abaInicial as Aba:'amigos');
 const vivo = useRef(true), versao = useRef(0);
 const carregar = useCallback(async () => {
  const atual=++versao.current;setCarregando(true);
  try {
   const r=await requisicaoSocial<PainelAmizades>({acao:'amizades',busca:termo});
   if(vivo.current && atual===versao.current){setPainel(r);setErro('');}
  }catch(e){if(vivo.current && atual===versao.current)setErro(e instanceof Error ? e.message:'Não foi possível carregar as amizades.');}
  finally{if(vivo.current && atual===versao.current)setCarregando(false);}
 },[termo]);
 useEffect(()=>{vivo.current=true;queueMicrotask(()=>{if(vivo.current)void carregar();});return()=>{vivo.current=false;};},[carregar]);
 const cartoes=(pessoas:PessoaSocial[])=><ul className="amizades-lista">{pessoas.map((p,i)=><li key={p.id} className="amizades-cartao" style={{'--i':i} as CSSProperties}>
  <button type="button" className="amizades-pessoa" aria-label={`Abrir perfil de ${p.nome}`} disabled={!navegar || p.relacao==='bloqueado'} onClick={()=>navegar?.('perfil-publico',{handle:p.handle})}>
   <span className="amizades-retrato" data-online={!!p.online}><AvatarComunidade nome={p.nome} avatar={p.avatar} pequeno/><EmblemaNivel nivel={p.nivel} tamanho={30}/></span>
   <span><b>{p.nome}</b><small>{p.online ? 'Online agora' : `@${p.handle}`}</small></span></button>
  <AcoesAmizade pessoa={p} atualizar={carregar}/></li>)}</ul>;
 const abas = [['amigos','Amigos'],['recebidas','Recebidos'],['enviadas','Enviados'],['bloqueados','Bloqueados']] as const;
 const trocarOnline=async()=>{const ativo=!painel?.mostroOnline;try{await requisicaoSocial(null,{acao:'online-mostrar',ativo});setPainel(p=>p&&{...p,mostroOnline:ativo});avisarPortal(ativo?'Seus amigos veem quando você está online.':'Ninguém vê que você está online.');}catch(e){setErro(mensagemErro(e));}};
 const limpar=()=>{setBusca('');setTermo('');};
 return <section className="social-painel" aria-labelledby="amizades-titulo">
  <div className="amizades-topo"><h1 id="amizades-titulo">Amizades</h1>{painel && <button type="button" className="online-chave" aria-pressed={!!painel.mostroOnline} title="Seus amigos veem quando você está no site" onClick={()=>void trocarOnline()}><i aria-hidden="true"/>{painel.mostroOnline?'Apareço online':'Estou invisível'}</button>}
   <form onSubmit={e=>{e.preventDefault();if(termo&&busca.trim()===termo)limpar();else setTermo(busca.trim());}}><input type="search" aria-label="Buscar pessoas" minLength={2} maxLength={60} value={busca} onChange={e=>{setBusca(e.target.value);if(!e.target.value)setTermo('');}} placeholder="Buscar por @ ou nome"/><button type="submit" disabled={carregando} aria-label={termo&&busca.trim()===termo?'Limpar busca':'Buscar'}>{termo&&busca.trim()===termo?<X size={18}/>:<Search size={18}/>}</button></form></div>
  {erro && <p role="alert" className="social-erro">{erro} <button type="button" onClick={()=>void carregar()}>Tentar novamente</button></p>}
  {carregando && !painel && <p role="status">Carregando amizades…</p>}
  {termo && painel ? <><h2>Resultados</h2>{painel.resultados.length ? cartoes(painel.resultados) : <p className="social-vazio">{carregando?'Buscando…':'Ninguém com perfil público encontrado.'}</p>}</>
  : <><div className="social-abas amizades-abas" role="group" aria-label="Filtrar relações">{abas.map(([id,rotulo])=><button key={id} type="button" aria-pressed={aba===id} data-novo={id==='recebidas'&&!!painel?.recebidas.length} onClick={()=>setAba(id)}>{rotulo} <span>{painel?.[id].length || 0}</span></button>)}</div>
  {painel && (painel[aba].length ? <div key={aba}>{cartoes(painel[aba])}</div> : <p className="social-vazio">{aba==='amigos' ? 'Sua turma começa aqui. Chame alguém!' : aba==='recebidas' ? 'Nenhum pedido esperando você.' : aba==='enviadas' ? 'Nenhum pedido pendente.' : 'Você não bloqueou ninguém.'}</p>)}{painel&&aba==='amigos'&&<PessoasSugeridas logado navegar={navegar} aoMudar={carregar}/>}</>}
 </section>;
}
