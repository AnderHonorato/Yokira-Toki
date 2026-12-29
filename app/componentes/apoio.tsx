'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, EyeOff, HeartHandshake, MessageCircle, Quote, Sparkles, X } from 'lucide-react';
import { enderecoLoja, temAmazon, type Apoio } from '@/lib/lojas';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import { BordaCapa } from './borda-capa';
import BotaoCopiar from './botao-copiar';
import { SeloApoiador } from './selo-apoiador';
import { centavosDoPreco, pixCopiaECola } from '@/lib/pix';
import { reaisDe } from '@/lib/reais';
import { EVENTO_PLANOS, NOMES_PLANO, type MeuPlano, type Pagamento, type Plano } from '@/lib/planos';
import { AvatarComunidade } from './cartao-perfil';
import { ContadorPlano } from './contador-plano';
import { FrasePerfil } from './frase-perfil';
import { AnelNivel } from './moldura-perfil';
import { NomeVivo } from './nome-vivo';
import './apoio.css';
import { local } from '@/lib/local';

/** Onde ver com licença ou comprar. Só aparece se a equipe cadastrou alguma loja. */
export function Lojas({ apoio, anime }: { apoio?: Apoio; anime: string }) {
 const lojas = (apoio?.lojas || []).flatMap(l => { const url = enderecoLoja(l.url, anime); return url ? [{ nome: l.nome, url }] : []; });
 if (!lojas.length) return null;
 return <section className="lojas" aria-label="Onde ver e comprar"><h2>Onde ver e comprar <small>(links patrocinados)</small></h2>
  <div>{lojas.map(l => <a key={l.nome + l.url} href={l.url} target="_blank" rel="sponsored noopener noreferrer">{l.nome}<ExternalLink size={14} aria-hidden="true"/></a>)}</div>
  {temAmazon(apoio!.lojas) && <p>Como Associado da Amazon, o site ganha por compras qualificadas.</p>}</section>;
}
const ETAPAS = [['enviado', 'Enviado'], ['conferindo', 'Conferindo'], ['fim', 'Ativado']] as const;
const quando = (t: number) => new Date(t).toLocaleDateString(local(), { day: 'numeric', month: 'short' });
/** Onde está o "Já paguei": enviado, conferindo e o resultado. */
function Acompanhar({ p }: { p: Pagamento }) {
 const passo = p.estado === 'enviado' ? 0 : p.estado === 'conferindo' ? 1 : 2, datas = [p.criadoEm, p.conferindoEm, p.resolvidoEm];
 return <div className="apoio-acompanhar" data-estado={p.estado} role="status"><small>Pagamento do {NOMES_PLANO[p.plano]}</small><ol>{ETAPAS.map(([id, nome], i) => <li key={id} data-feito={i <= passo} data-atual={i === passo}><i aria-hidden="true"/><b>{i === 2 && p.estado === 'recusado' ? 'Não encontrado' : nome}</b><span>{i <= passo && datas[i] ? quando(datas[i]!) : ''}</span></li>)}</ol>
  {p.estado === 'recusado' && <p>Confira o comprovante e avise de novo.</p>}</div>;
}
type Situacao = MeuPlano & { recebidoEm: number };
const GANHOS_YOKIRA = [[EyeOff, 'Zero anúncios'], [Sparkles, 'Nome animado'], [MessageCircle, 'Destaque no chat'], [Quote, 'Frases exclusivas']] as const;
/** Botão discreto do rodapé e a janela dos planos, que também abre por `abrirPlanos()` ou `?plano=1`. */
export function Apoiar({ apoio, nome, usuario }: { apoio?: Apoio; nome: string; usuario?: { nome?: string; avatar?: string } | null }) {
 const [meu, setMeu] = useState<Situacao | null>(null), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false);
 const [aberto, setAberto] = useState(false), [plano, setPlano] = useState<Plano>('yokira'), janela = useRef<HTMLDialogElement>(null), logado = !!usuario;
 useEffect(() => { const abrir = () => setAberto(true); addEventListener(EVENTO_PLANOS, abrir); const t = setTimeout(() => { if (new URLSearchParams(location.search).has('plano')) abrir(); }, 600); return () => { removeEventListener(EVENTO_PLANOS, abrir); clearTimeout(t); }; }, []);
 useEffect(() => { const d = janela.current; if (aberto && d && !d.open) d.showModal(); }, [aberto]);
 useEffect(() => { if (!aberto || !logado) return; let vivo = true; requisicaoSocial<MeuPlano>({ acao: 'meu-apoio' }).then(m => { if (vivo) { setMeu({ ...m, recebidoEm: performance.now() }); if (m.plano) setPlano(m.plano); } }).catch(() => { /* Sem a situação, a janela continua útil. */ }); return () => { vivo = false; }; }, [aberto, logado]);
 const acabou = useCallback(() => { setMeu(m => m && { ...m, ativo: false, plano: null }); window.dispatchEvent(new Event('yokira:plano-acabou')); }, []);
 async function avisar() { setOcupado(true); setErro(''); try { await requisicaoSocial(null, { acao: 'apoio-avisar', plano }); setMeu(m => m && { ...m, avisou: true, pagamento: { plano, estado: 'enviado', criadoEm: Date.now(), conferindoEm: null, resolvidoEm: null } }); } catch (e) { setErro(mensagemErro(e)); } finally { setOcupado(false); } }
 const pode = !!(apoio?.pix || apoio?.link || apoio?.yokiraLink), yokira = plano === 'yokira', link = yokira ? apoio?.yokiraLink : apoio?.link, preco = yokira ? apoio?.yokiraPreco : apoio?.preco, este = meu?.ativo && meu.plano === plano;
 const valorPix = centavosDoPreco(preco || '');
 return <>{pode && <button type="button" className="apoiar" onClick={() => setAberto(true)}><HeartHandshake size={17} aria-hidden="true"/>Planos</button>}
  {aberto && <dialog ref={janela} className="apoio-janela" data-plano={plano} aria-labelledby="apoio-titulo" onClose={() => setAberto(false)} onClick={e => { if (e.target === e.currentTarget) janela.current?.close(); }}><div>
   <button type="button" className="apoio-fechar" aria-label="Fechar" onClick={() => janela.current?.close()}><X size={19}/></button>
   <nav className="segmentos apoio-planos" aria-label="Planos">{(['yokira', 'apoio'] as const).map(p => <button type="button" key={p} aria-pressed={plano === p} onClick={() => setPlano(p)}>{NOMES_PLANO[p]}</button>)}</nav>
   <div className="apoio-vitrine" key={plano}>{yokira ? <><AnelNivel moldura="yokira" nivel={100} progresso={72} tamanho={104} premium><AvatarComunidade nome={usuario?.nome || 'Y'} avatar={usuario?.avatar}/></AnelNivel><strong><NomeVivo nome={usuario?.nome || 'Seu nome'} efeito="veneno"/></strong><FrasePerfil texto="O veneno corre em mim."/><BordaCapa id="yokira" canto={54}/></>
    : <><AnelNivel moldura="apoiador" nivel={30} progresso={72} tamanho={84}><AvatarComunidade nome={usuario?.nome || 'Y'} avatar={usuario?.avatar}/></AnelNivel><strong>{usuario?.nome || 'Seu nome'}<SeloApoiador tamanho={26}/></strong></>}</div>
   <h2 id="apoio-titulo">{yokira ? 'Plano Yokira' : `Apoie o ${nome}`}{preco && <small>{preco}</small>}</h2>
   {yokira ? <ul className="apoio-lista">{GANHOS_YOKIRA.map(([Icone, t]) => <li key={t}><Icone size={17} aria-hidden="true"/>{t}</li>)}</ul> : <ul className="apoio-lista"><li><EyeOff size={17} aria-hidden="true"/>Zero anúncios</li><li><HeartHandshake size={17} aria-hidden="true"/>Selo e moldura</li></ul>}
   {este && <div className="apoio-prazo">{meu.ate ? <><small>Seu plano termina em</small><ContadorPlano key={meu.ate} ate={meu.ate} servidorEm={meu.servidorEm} recebidoEm={meu.recebidoEm} aoAcabar={acabou}/></> : <b>Seu plano não tem prazo. Obrigado!</b>}</div>}
   {este && meu.depois !== 0 && <p>Depois dele, {meu.depois < 0 ? 'o Apoiador continua sem prazo' : `seus ${Math.ceil(meu.depois / 86_400_000)} dias de Apoiador começam sozinhos`}.</p>}
   {meu?.ativo && !este && <p>{yokira ? 'Seus dias de Apoiador ficam guardados para depois do Yokira.' : 'Os dias de Apoiador começam quando o Yokira terminar.'}</p>}
   {apoio?.pix && (meu?.codigos ? <div className="apoio-pix"><span><small>Pix copia e cola{valorPix > 0 && ` · ${reaisDe(valorPix)}`}</small><b>Pedido {meu.codigos[plano]}</b></span><BotaoCopiar texto={pixCopiaECola({ chave: apoio.pix, nome: apoio.pixNome || nome, cidade: apoio.pixCidade || 'BRASIL', centavos: valorPix, codigo: meu.codigos[plano] })}/></div>
    : <div className="apoio-pix"><span><small>Chave Pix</small><b>{apoio.pix}</b></span><BotaoCopiar texto={apoio.pix}/></div>)}
   {link && <a className="button button-primary" href={link} target="_blank" rel="noopener noreferrer">{este ? 'Renovar' : 'Assinar'}<ExternalLink size={15} aria-hidden="true"/></a>}
   {!pode ? !este && <p>Em breve.</p> : !logado ? <p>Entre na sua conta para receber.</p> : meu?.avisou ? <p className="apoio-ok">A equipe confere e avisa no sino.</p> : meu && <button type="button" className="button button-subtle" disabled={ocupado} onClick={() => void avisar()}>{este ? 'Já renovei' : 'Já paguei'}</button>}
   {meu?.pagamento && (meu.pagamento.estado !== 'ativado' || (meu.pagamento.resolvidoEm || 0) > meu.servidorEm - 3 * 86_400_000) && <Acompanhar p={meu.pagamento}/>}
   {erro && <p role="alert">{erro}</p>}
  </div></dialog>}</>;
}
