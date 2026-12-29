'use client';
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { Clock, Heart, MessageCircle, Play, Repeat, Share2, Star, Tv, X, ImageDown } from 'lucide-react';
import { PONTOS_CATEGORIA as P } from '@/lib/categorias';
import { nomesRaridades, obterConquista } from '@/lib/conquistas';
import { dataBonita, EVENTO_EMBLEMA, fraseEmblema, fraseNivel, LANCAMENTO_NIVEIS, lancamentoEmblema, type AlvoEmblema } from '@/lib/emblemas';
import type { Notificacao } from '@/lib/notificacoes';
import Celebracao from './celebracao';
import EmblemaConquista, { temAsas } from './emblema-conquista';
import ImagemPronta from './imagem-pronta';
import { desenharEmblema } from '@/lib/cartao-imagem';
import { EmblemaNivel, NomeNivel, NivelTexto, perfilNivel } from './emblema-nivel';
import './detalhe-emblema.css';

const ROMANOS = ['I', 'II', 'III', 'IV', 'V'];
const FORMAS = [{ Icone: Clock, nome: 'Por minuto assistido', valor: P.minuto }, { Icone: Tv, nome: 'Por episódio completo', valor: P.episodio }, { Icone: Repeat, nome: 'Por reassistir', valor: P.reassistir }, { Icone: Heart, nome: 'Por favoritar', valor: P.favorito },
 { Icone: Star, nome: 'Por dar nota', valor: P.nota }, { Icone: MessageCircle, nome: 'Por comentar um episódio', valor: P.comentario }, { Icone: Share2, nome: 'Por compartilhar', valor: P.compartilhar }];
const evento = (tipo: 'nivel' | 'conquista', titulo: string, badgeId: string | null): Notificacao => ({ id: 'rever', tipo, titulo, descricao: '', destino: '/?p=perfil', badgeId, criadoEm: 0, lidaEm: 0, celebradaEm: 0 });

/** Uma única tela de detalhe para o site inteiro; quem quiser abrir chama `abrirEmblema`. */
export default function DetalheEmblema() {
 const [alvo, setAlvo] = useState<AlvoEmblema | null>(null), [revendo, setRevendo] = useState(false), dialogo = useRef<HTMLDialogElement>(null);
 useEffect(() => {
  const abrir = (e: Event) => { setRevendo(false); setAlvo((e as CustomEvent<AlvoEmblema>).detail); };
  window.addEventListener(EVENTO_EMBLEMA, abrir);
  return () => window.removeEventListener(EVENTO_EMBLEMA, abrir);
 }, []);
 useEffect(() => { if (alvo) { if (!dialogo.current?.open) dialogo.current?.showModal(); } else dialogo.current?.close(); }, [alvo]);
 const fechar = () => { setAlvo(null); setRevendo(false); };
 // Revendo a cena vale a mesma trava da primeira vez: só o botão dela fecha.
 return <dialog ref={dialogo} className={revendo ? 'notificacoes-celebracao' : 'detalhe-emblema'} aria-label="Detalhes do emblema" onKeyDown={e => { if (revendo && e.key === 'Escape') e.preventDefault(); }}
  onCancel={e => { e.preventDefault(); if (!revendo) fechar(); }} onClose={() => { if (alvo) fechar(); }} onClick={e => { if (!revendo && e.target === e.currentTarget) fechar(); }}>
  {alvo && (revendo ? <Celebracao idTitulo="detalhe-celebracao" fechar={() => setRevendo(false)} antes={alvo.tipo === 'nivel' ? Math.max(1, perfilNivel(alvo.nivel).inicio - 1) : undefined}
    evento={alvo.tipo === 'nivel' ? evento('nivel', `Nível ${alvo.nivel} alcançado`, null) : evento('conquista', obterConquista(alvo.badgeId)?.titulo || '', alvo.badgeId)}/>
   : <Conteudo key={alvo.tipo === 'nivel' ? alvo.nivel : alvo.badgeId} alvo={alvo} trocar={setAlvo} fechar={fechar} rever={() => setRevendo(true)}/>)}
 </dialog>;
}
function Conteudo({ alvo, trocar, fechar, rever }: { alvo: AlvoEmblema; trocar: (a: AlvoEmblema) => void; fechar: () => void; rever: () => void }) {
 const id = useId().replace(/:/g, ''), nivel = alvo.tipo === 'nivel' ? perfilNivel(alvo.nivel) : null, conquista = alvo.tipo === 'conquista' ? obterConquista(alvo.badgeId) : null;
 const [imagem, setImagem] = useState(false), [desde, setDesde] = useState<number | null>(null), inicio = nivel?.inicio || 0, meu = !!alvo.dono && !!nivel;
 useEffect(() => {
  // A data em que a faixa começou está no histórico privado, por isso só o dono a vê.
  if (!meu) return;
  const controle = new AbortController();
  void fetch('/api/yokira?acao=notificacoes', { cache: 'no-store', signal: controle.signal }).then(r => r.json() as Promise<{ notificacoes?: Notificacao[] }>).then(d => {
   setDesde(d.notificacoes?.find(n => n.titulo === `Nível ${Math.max(2, inicio)} alcançado`)?.criadoEm || null);
  }).catch(() => {});
  return () => controle.abort();
 }, [meu, inicio]);
 if (!nivel && !conquista) return null;
 const cor = nivel ? nivel.cor : conquista!.cor, frase = nivel ? fraseNivel(nivel.tier) : fraseEmblema(conquista!.familia);
 const obtida = alvo.tipo === 'conquista' ? alvo.obtidaEm : desde, tem = nivel ? true : obtida !== null, estagios = alvo.tipo === 'conquista' ? alvo.estagios : undefined, atual = estagios?.find(e => alvo.tipo === 'conquista' && e.badgeId === alvo.badgeId);
 const fonte = Math.min(23, 1010 / (frase.length * 2 + 8) / .5);
 return <div className="detalhe-corpo" style={{ '--premio-cor': cor } as CSSProperties}>
  <button type="button" className="detalhe-fechar" aria-label="Fechar" onClick={fechar}><X size={18}/></button>
  <div className="detalhe-palco">
   <svg className="detalhe-frase" viewBox="0 0 400 400" aria-hidden="true"><defs><path id={`${id}-c`} d="M200 34a166 166 0 1 1-.01 0Z"/></defs>
    <circle cx="200" cy="200" r="188"/><circle cx="200" cy="200" r="153"/>
    <text style={{ fontSize: fonte }}><textPath href={`#${id}-c`} textLength="1032" lengthAdjust="spacing">{frase}{'  ✦  '}{frase}{'  ✦  '}</textPath></text></svg>
   <div className="detalhe-emblema-arte">{nivel ? <EmblemaNivel nivel={nivel.nivel} tamanho={236}/> : <EmblemaConquista badgeId={conquista!.badgeId} tamanho={236} animado bloqueado={!tem}/>}</div>
  </div>
  <h2>{nivel ? <NivelTexto nivel={nivel.nivel} rotulo/> : conquista!.titulo}</h2>
  <span className="detalhe-raridade">{nivel ? <NomeNivel nivel={nivel.nivel}/> : nomesRaridades[conquista!.raridade]}</span>
  <p className="sr-only">{frase}</p>
  {conquista && <p className="detalhe-como">{conquista.descricao}</p>}
  {conquista?.categoria && <ul className="detalhe-pontos" aria-label="Como pontuar">{FORMAS.map(({ Icone, nome, valor }) => <li key={nome} title={nome}><Icone size={16} aria-hidden="true"/><span className="sr-only">{nome}: </span>{valor}</li>)}</ul>}
  {!tem && atual && <div className="detalhe-falta"><progress value={atual.progresso} max={atual.meta}/><b>{atual.progresso}/{atual.meta}</b></div>}
  <dl>{obtida && !(alvo.tipo === 'conquista' && alvo.previa) ? <div><dt>Conquistado</dt><dd>{dataBonita(obtida)}</dd></div> : null}<div><dt>Lançamento</dt><dd>{dataBonita(nivel ? LANCAMENTO_NIVEIS : lancamentoEmblema(conquista!.badgeId))}</dd></div>
   {nivel?.seguinte ? <div><dt>Próxima cauda</dt><dd><NivelTexto nivel={nivel.seguinte} rotulo/></dd></div> : null}</dl>
  {estagios && estagios.length > 1 && <div className="detalhe-estagios" role="group" aria-label="Evolução">{estagios.map((e, i) => <button key={e.badgeId} type="button" aria-pressed={alvo.tipo === 'conquista' && e.badgeId === alvo.badgeId} aria-label={`Estágio ${ROMANOS[i]}`}
   onClick={() => trocar({ ...alvo, tipo: 'conquista', badgeId: e.badgeId, obtidaEm: e.obtidaEm })}><EmblemaConquista badgeId={e.badgeId} tamanho={54} bloqueado={e.obtidaEm === null} rotulo={false}/><b>{ROMANOS[i]}</b></button>)}</div>}
  {alvo.dono && tem && <button type="button" className="button button-primary detalhe-rever" onClick={rever}><Play size={16}/>Ver animação</button>}
  {alvo.dono && tem && <button type="button" className="button button-subtle detalhe-rever" onClick={() => setImagem(true)}><ImageDown size={16}/>Compartilhar</button>}
  {imagem && <ImagemPronta titulo="Meu emblema" arquivo="yokira-emblema" fechar={() => setImagem(false)} desenhar={tela => desenharEmblema(tela, { arquivo: nivel ? `nivel-${nivel.tier}` : conquista!.badgeId, asas: nivel ? true : temAsas(conquista!.badgeId), cor, frase,
   titulo: nivel ? nivel.nivel < 100 ? `Nível ${nivel.nivel}` : 'Nível ∞' : conquista!.titulo, linha: [nivel ? nivel.nome : nomesRaridades[conquista!.raridade], obtida ? dataBonita(obtida) : ''].filter(Boolean).join('  ·  ') })}/>}
 </div>;
}
