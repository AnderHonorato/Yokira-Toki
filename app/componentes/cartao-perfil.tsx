'use client';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { AtividadePerfil, CartaoPerfil as Cartao, PessoaSocial } from '@/lib/social';
import { requisicaoSocial } from '@/lib/social-cliente';
import {AnelNivel} from './moldura-perfil';
import {abrirEmblema} from '@/lib/emblemas';
import {coresTema,recompensaPerfil,visualDoPerfil} from '@/lib/personalizacao-perfil';
import {useMovimentoVisivel} from './movimento-visivel';
import { conversarCom } from '@/lib/pulso';
import AcoesAmizade from './acoes-amizade';
import { EmblemaConquista } from './emblema-conquista';
import { EmblemaNivel } from './emblema-nivel';
import { Reacoes } from './mural';
import { SeloApoiador } from './selo-apoiador';
import { BordaCapa } from './borda-capa';
import { NomeVivo } from './nome-vivo';
import { FrasePerfil } from './frase-perfil';
import './social.css';
import './cartao-perfil.css';
import { local } from '@/lib/local';

type Props = { pessoa: PessoaSocial; usuarioId?: string; navegar?: (pagina: string, params?: Record<string,string>) => void; children?: ReactNode };
export function AvatarComunidade({ nome, avatar, pequeno = false }: { nome: string; avatar?: string; pequeno?: boolean }) {
 const [falhou, setFalhou] = useState('');
 return <span className={`social-avatar${pequeno ? ' pequeno' : ''}`} aria-hidden="true">{avatar && falhou !== avatar ? <img src={avatar} alt="" loading="lazy" onError={() => setFalhou(avatar)}/> : nome.slice(0,1).toUpperCase()}</span>;
}
type Retratado = { nome: string; avatar?: string; moldura?: string; progresso?: number; premium?: boolean };
/** A foto de alguém, sempre com a mesma borda, em qualquer lugar do site. */
export function Retrato({ pessoa, tamanho = 36, animado = true }: { pessoa: Retratado; tamanho?: number; animado?: boolean }) {
 return <span className="retrato"><AnelNivel moldura={pessoa.moldura} progresso={pessoa.progresso} premium={pessoa.premium} tamanho={tamanho} animado={animado}><AvatarComunidade nome={pessoa.nome} avatar={pessoa.avatar} pequeno/></AnelNivel></span>;
}
export function AtividadeComunidade({ atividade }: { atividade: AtividadePerfil | null }) {
 const [relogio, setRelogio] = useState(0);
 useEffect(() => {queueMicrotask(() => setRelogio(Date.now()));const timer = setInterval(() => setRelogio(Date.now()),30000);return () => clearInterval(timer);}, []);
 if (!atividade) return null;
 const agora = relogio > 0 && relogio - atividade.atualizadoEm < 120000;
 return <p className="perfil-atividade"><strong>{agora ? 'Assistindo agora' : 'Última atividade compartilhada'}</strong>
 <span>{atividade.titulo} · Episódio {atividade.episodio}</span><time dateTime={new Date(atividade.atualizadoEm).toISOString()}>{new Date(atividade.atualizadoEm).toLocaleString(local())}</time></p>;
}
export default function CartaoPerfil({ pessoa, usuarioId, navegar, children }: Props) {
 const [aberto, setAberto] = useState(false), [perfil, setPerfil] = useState<Cartao | null>(null), [erro, setErro] = useState('');
 const [mural, setMural] = useState<{reacoes:Record<string,number>;minha:string|null} | null>(null);
 const {referencia:movimentoRef,ativo:movimentoAtivo}=useMovimentoVisivel<HTMLDivElement>(aberto);
 const [posicao, setPosicao] = useState({left:8,top:8}), id = useId();
 const gatilho = useRef<HTMLButtonElement>(null), cartao = useRef<HTMLDivElement>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
 // Aberto pelo toque, o cartão só sai ao tocar fora, fechar ou levar o foco embora: a página se mexer embaixo do dedo não conta.
 const fixo = useRef(false);
 const vivo = useRef(true), pedido = useRef(0);
 const cancelar = () => { if (timer.current) clearTimeout(timer.current); };
 const abrir = () => { cancelar(); if(!aberto){setPerfil(null);setErro('');}setAberto(true); };
 const fecharDepois = () => { cancelar(); if (fixo.current) return; timer.current = setTimeout(() => setAberto(false), 200); };
 const carregar = useCallback(async () => {
  const atual = ++pedido.current;
  try { const r = await requisicaoSocial<{perfil:Cartao}>({acao:'cartao-perfil',usuarioId:pessoa.id}); if (vivo.current && atual === pedido.current) {setPerfil(r.perfil);setErro('');}
   if (r.perfil.acessivel && r.perfil.relacao !== 'proprio') { const m = await requisicaoSocial<{reacoes:Record<string,number>;minha:string|null}>({acao:'mural',handle:r.perfil.handle}).catch(() => null); if (vivo.current && atual === pedido.current) setMural(m); } }
  catch(e) { if (vivo.current && atual === pedido.current) {setPerfil(null);setErro(e instanceof Error ? e.message : 'Não foi possível abrir o cartão.');} }
 }, [pessoa.id]);
 useEffect(() => { vivo.current = true; return () => {vivo.current=false;cancelar();}; }, []);
 useEffect(() => { if (!aberto) fixo.current=false; else queueMicrotask(() => {if(vivo.current)void carregar();}); }, [aberto, carregar]);
 const posicionar = useCallback(() => {
  const rect = gatilho.current?.getBoundingClientRect(); if (!rect) return;
  const largura = Math.min(340, window.innerWidth - 16), altura = cartao.current?.offsetHeight || 400;
  const top = rect.bottom + 8 + altura <= window.innerHeight - 8 ? rect.bottom + 8 : Math.max(8, rect.top - altura - 8);
  setPosicao({left: Math.max(8,Math.min(rect.left,window.innerWidth-largura-8)),top: Math.min(top, Math.max(8,window.innerHeight-altura-8))});
 }, []);
 useLayoutEffect(() => {
  if (!aberto) return;
  posicionar(); const observer = new ResizeObserver(posicionar); if(cartao.current) observer.observe(cartao.current);
  window.addEventListener('resize',posicionar); window.addEventListener('scroll',posicionar,true);
  function fora(e: PointerEvent) { if (!cartao.current?.contains(e.target as Node) && !gatilho.current?.contains(e.target as Node)) setAberto(false); }
  document.addEventListener('pointerdown',fora);
  return () => {observer.disconnect();window.removeEventListener('resize',posicionar);window.removeEventListener('scroll',posicionar,true);document.removeEventListener('pointerdown',fora);};
 }, [aberto,posicionar]);
 const atual = perfil || pessoa,visual=visualDoPerfil(perfil||{});
 const capa=perfil?.acessivel?(visual.capa==='pessoal'?perfil.banner:recompensaPerfil('capa',visual.capa)?.imagem):'';
 const vincularCartao=(el:HTMLDivElement|null)=>{cartao.current=el;movimentoRef.current=el;if(el?.showPopover&&!el.matches(':popover-open'))el.showPopover();};
 return <span className="cartao-perfil-ancora" onMouseEnter={abrir} onMouseLeave={fecharDepois}>
  <button type="button" ref={gatilho} className="cartao-perfil-gatilho" aria-label={`Ver perfil de ${pessoa.nome}`} aria-haspopup="dialog" aria-expanded={aberto} aria-controls={aberto ? id : undefined}
   onFocus={abrir} onBlur={e => {if (e.relatedTarget && !cartao.current?.contains(e.relatedTarget as Node)) {fixo.current=false;fecharDepois();}}} onClick={() => {fixo.current=true;abrir();}}
   onKeyDown={e => {if(e.key==='Escape'){e.stopPropagation();cancelar();setAberto(false);}if(aberto && (e.key==='ArrowDown' || (e.key==='Tab' && !e.shiftKey))){e.preventDefault();cartao.current?.querySelector<HTMLButtonElement>('button')?.focus();}}}>
   {children || <><Retrato pessoa={pessoa}/><span>{pessoa.nome}</span></>}
  </button>
  {aberto && createPortal(<div id={id} ref={vincularCartao} popover="manual" data-moldura={visual.moldura} data-aura={visual.aura} data-veneno={visual.borda==='yokira'||undefined} data-animado={movimentoAtivo} role="dialog" aria-label={`Perfil de ${pessoa.nome}`} className="cartao-perfil social-painel" style={{...posicao,...coresTema(visual.tema)}}
   onMouseEnter={cancelar} onMouseLeave={fecharDepois} onFocus={cancelar} onBlur={e => {if (!e.currentTarget.contains(e.relatedTarget as Node) && e.relatedTarget && e.relatedTarget !== gatilho.current) {fixo.current=false;fecharDepois();}}}
   onKeyDown={e => {if(e.key==='Escape'){e.stopPropagation();gatilho.current?.focus();cancelar();setAberto(false);}if(e.key==='Tab' && e.shiftKey && e.target===cartao.current?.querySelector('button')){e.preventDefault();gatilho.current?.focus();}}}>
   <div className="cartao-perfil-rolagem">
   <div className="cartao-perfil-capa" aria-hidden="true">{capa&&<img src={capa} alt=""/>}<span/></div>
   <button type="button" className="cartao-perfil-fechar" aria-label="Fechar cartão de perfil" onClick={() => {gatilho.current?.focus();cancelar();setAberto(false);}}>Fechar</button>
   <div className="cartao-perfil-identidade"><AnelNivel moldura={perfil?visual.moldura:pessoa.moldura} progresso={perfil?.progresso??pessoa.progresso} tamanho={58} premium={perfil?.plano==='yokira'} animado={movimentoAtivo}><AvatarComunidade nome={atual.nome} avatar={atual.avatar}/></AnelNivel><div><strong><NomeVivo nome={atual.nome} efeito={visual.nome} compacto/>{perfil?.plano==='apoio'&&<SeloApoiador tamanho={18}/>}</strong>{atual.handle&&<span>@{atual.handle}</span>}</div><EmblemaNivel nivel={atual.nivel} tamanho={50}/></div>
   {!perfil && !erro && <p role="status">Carregando perfil…</p>}{erro && <p role="alert" className="social-erro">{erro}</p>}
   {perfil && <>{perfil.frase&&<FrasePerfil texto={perfil.frase} compacta/>}<div className="cartao-perfil-emblemas">{perfil.conquistas.map(c => <button key={c.badgeId} type="button" title={c.titulo} aria-label={`Ver ${c.titulo}`} onClick={()=>{setAberto(false);abrirEmblema({tipo:'conquista',badgeId:c.badgeId,obtidaEm:c.obtidaEm,dono:perfil.relacao==='proprio'});}}><EmblemaConquista badgeId={c.badgeId} tamanho={52} rotulo={false}/></button>)}</div>
    <AtividadeComunidade atividade={perfil.atividade}/>{!perfil.acessivel && <p className="social-ajuda">Perfil privado. Envie uma solicitação de amizade para conhecer esta pessoa.</p>}
    {perfil.acessivel && perfil.relacao !== 'proprio' && <Reacoes key={perfil.id+(mural?'-pronto':'')} alvoId={perfil.id} contagem={mural?.reacoes} minha={mural?.minha||null} proprio={false} compacto/>}
    {usuarioId && perfil.relacao !== 'proprio' && perfil.relacao !== 'amigo' && <AcoesAmizade pessoa={perfil} atualizar={carregar}/>}
    {usuarioId && perfil.relacao === 'amigo' && <button type="button" onClick={() => {setAberto(false);conversarCom(perfil.handle);}}>Enviar mensagem</button>}
    {perfil.acessivel && navegar && <button type="button" onClick={() => {setAberto(false);navegar('perfil-publico',{handle:perfil.handle});}}>Ver perfil completo</button>}
   </>}
   </div>{visual.borda==='yokira'&&<BordaCapa id="yokira" canto={50}/>}
  </div>,document.body)}
 </span>;
}
