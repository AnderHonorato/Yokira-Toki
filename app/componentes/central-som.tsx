'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Bell, Camera, Check, Cookie, Music4, Volume2, VolumeX, X, Ban, CalendarDays, PartyPopper, Palmtree, Snowflake } from 'lucide-react';
import { ajustarSom, efeitoSom, responderConvite, useSom } from '@/lib/som';
import { TEMAS_CATEGORIA, TEMAS_GERAIS, temaSom, type TemaSom } from '@/lib/som-temas';
import { concluirPermissoes, pedirAvisos, pedirCamera, usePermissoes, type SituacaoPermissao } from '@/lib/permissoes-aparelho';
import { guardarConsentimento, useConsentimento } from '@/lib/consentimento';
import { ehRobo } from '@/lib/enderecos';
import { TAMANHOS, TELA_PADRAO, ajustarTela, useTela } from '@/lib/tela';
import { useVezDaJanela } from './vez-janela';
import './central-som.css';

const ABRIR = 'yokira:preferencias';
export const abrirPreferencias = () => window.dispatchEvent(new Event(ABRIR));
const Ondas = ({ ativo }: { ativo: boolean }) => <span className="som-ondas" data-ativo={ativo} aria-hidden="true"><i/><i/><i/><i/></span>;

/** Botão rápido do topo: liga, desliga e mostra que está tocando. */
export function BotaoSom({ className }: { className?: string }) {
 const som = useSom(), mudo = !som.ligado || som.pausado;
 return <button type="button" className={className} aria-label={mudo ? 'Ligar som ambiente' : 'Desligar som ambiente'} aria-pressed={!mudo} onClick={() => som.ligado && som.pausado ? responderConvite(true) : ajustarSom({ ligado: !som.ligado, ...(som.ligado ? {} : { efeitos: true }) })}>{som.tocando ? <Ondas ativo/> : mudo ? <VolumeX size={17}/> : <Volume2 size={17}/>}</button>;
}
function Linha({ icone, nome, texto, situacao, pedir, trocar }: { icone: ReactNode; nome: string; texto: string; situacao: SituacaoPermissao; pedir: () => void; trocar?: () => void }) {
 const ok = situacao === 'permitido';
 return <li data-ok={ok}><span className="permissao-icone" aria-hidden="true">{icone}</span><div><b>{nome}</b><small>{situacao === 'negado' ? 'Bloqueado. Libere no cadeado, ao lado do endereço.' : situacao === 'indisponivel' ? 'Este navegador não oferece.' : texto}</small></div>
  {ok && !trocar ? <span className="permissao-ok" role="img" aria-label="Permitido"><Check size={17}/></span> : (situacao === 'pedir' || ok) && <button type="button" onClick={ok ? trocar : pedir}>{ok ? 'Desligar' : 'Permitir'}</button>}</li>;
}
function ListaPermissoes({ comSom = false }: { comSom?: boolean }) {
 const som = useSom(), p = usePermissoes(), cookies = useConsentimento();
 if (!p) return null;
 return <ul className="permissoes">
  {comSom && <Linha icone={<Music4 size={20}/>} nome="Som" texto="Trilha de fundo e efeitos, sem voz." situacao={som.ligado ? 'permitido' : 'pedir'} pedir={() => ajustarSom({ ligado: true, efeitos: true })} trocar={() => ajustarSom({ ligado: false, efeitos: false })}/>}
  {!comSom && <Linha icone={<Bell size={20}/>} nome="Notificações" texto="Episódios, respostas e mensagens, mesmo com o site fechado." situacao={p.avisos} pedir={() => void pedirAvisos()}/>}
  {!comSom && <Linha icone={<Camera size={20}/>} nome="Câmera" texto="Só para tirar sua foto de perfil." situacao={p.camera} pedir={() => void pedirCamera()}/>}
  <Linha icone={<Cookie size={20}/>} nome="Cookies de anúncios" texto="Os necessários já ficam ligados." situacao={cookies === 'todos' ? 'permitido' : 'pedir'} pedir={() => guardarConsentimento('todos')} trocar={() => guardarConsentimento('necessarios')}/>
 </ul>;
}
/** Primeira visita: só som e cookies. Câmera e avisos do aparelho são pedidos na hora em que a pessoa usa cada um. */
export function BoasVindas({ nome }: { nome: string }) {
 const janela = useRef<HTMLDialogElement>(null), p = usePermissoes(), cookies = useConsentimento(), som = useSom();
 const quer = !!p && !p.respondida && !ehRobo(); useVezDaJanela(quer, janela, { atraso: 500 });
 if (!quer) return null;
 const fim = () => { if (cookies !== 'todos') guardarConsentimento('necessarios'); concluirPermissoes(); };
 const tudo = () => { ajustarSom({ ligado: true, efeitos: true }); guardarConsentimento('todos'); concluirPermissoes(); };
 const algo = som.ligado || cookies === 'todos';
 return <dialog ref={janela} className="boas-vindas" aria-labelledby="boas-vindas-titulo" onCancel={e => { e.preventDefault(); fim(); }}>
  <div className="boas-vindas-cena" aria-hidden="true"><i/><i/><i/><img src="/marca/emblema-180.png" alt="" width={76} height={76}/></div>
  <h2 id="boas-vindas-titulo">Boas-vindas ao {nome}</h2><p>Escolha o que o site pode usar. Dá para mudar depois em “Mais”.</p>
  <ListaPermissoes comSom/>
  <div className="boas-vindas-acoes"><button type="button" className="button" onClick={fim}>{algo ? 'Continuar' : 'Agora não'}</button><button type="button" className="button button-primary" onClick={tudo}>Permitir tudo</button></div>
  {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Página de texto, fora do portal. */}
  <a href="/privacidade">Como usamos seus dados</a>
 </dialog>;
}
const Tema = ({ t, ativo, tocando }: { t: TemaSom; ativo: boolean; tocando: boolean }) => <button type="button" className="som-tema" aria-pressed={ativo} style={{ '--s': t.cor } as CSSProperties} onClick={() => ajustarSom({ tema: t.id, ligado: true, ...(t.genero ? { combinar: false } : {}) })}><span aria-hidden="true">{ativo && tocando ? <Ondas ativo/> : <Music4 size={16}/>}</span>{t.nome}</button>;
const FESTAS = [['auto', 'Automático', 'pela data', CalendarDays], ['natal', 'Natal', 'neve e luzes', Snowflake], ['anonovo', 'Ano Novo', 'fogos e ouro', PartyPopper], ['verao', 'Verão', 'lanternas e mar', Palmtree], ['nenhuma', 'Nenhuma', 'sem enfeites', Ban]] as const;
/** O estilo muda a cara do site inteiro; a festa entra por cima de qualquer um. */
function PainelTema({ capas }: { capas: string[] }) {
 const t = useTela();
 return <div className="som-painel"><h3>Estilo do site</h3><div className="tema-cartoes" role="group" aria-label="Estilo do site">{([['yokira', 'Yokira'], ['cinema', 'Cinema']] as const).map(([id, nome]) => <button type="button" key={id} aria-pressed={t.estilo === id} onClick={() => ajustarTela({ estilo: id })}><span className="tema-previa" data-de={id} aria-hidden="true">{capas.slice(0, 4).map(c => <img key={c} src={c} alt=""/>)}</span>{nome}</button>)}</div>
  <h3>Festa</h3><div className="tema-festas" role="group" aria-label="Festa">{FESTAS.map(([id, nome, ajuda, Icone]) => <button type="button" key={id} aria-pressed={t.festa === id} onClick={() => ajustarTela({ festa: id })}><Icone size={23}/>{nome}<small>{ajuda}</small></button>)}</div></div>;
}
const LARGURAS = [['junto', 'Junto', '16px'], ['auto', 'Automático', '9px'], ['cheia', 'Tela cheia', '4px']] as const;
/** Largura, tamanho, contraste e movimento: vale só para quem escolheu, neste aparelho. */
function PainelTela() {
 const t = useTela(), [larga] = useState(() => innerWidth >= 1500);
 const chave = (nome: string, ajuda: string, ligada: boolean, mudar: (v: boolean) => void) => <label className="som-chave"><span><b>{nome}</b><small>{ajuda}</small></span><input type="checkbox" role="switch" checked={ligada} onChange={e => mudar(e.target.checked)}/></label>;
 return <div className="som-painel">
  {larga && <><h3>Largura do site</h3><div className="tela-larguras" role="group" aria-label="Largura do site">{LARGURAS.map(([id, nome, v]) => <button type="button" key={id} aria-pressed={t.largura === id} onClick={() => ajustarTela({ largura: id })}><i style={{ '--v': v } as CSSProperties}/>{nome}</button>)}</div></>}
  <h3>Tamanho do conteúdo</h3><div className="tela-tamanhos" role="group" aria-label="Tamanho do conteúdo">{TAMANHOS.map(n => <button type="button" key={n} aria-pressed={t.tamanho === n} onClick={() => ajustarTela({ tamanho: n })}><b style={{ fontSize: n / 5 - 2 }}>A</b>{n}%</button>)}</div>
  {chave('Mais contraste', 'Textos e bordas mais fortes.', t.contraste, contraste => ajustarTela({ contraste }))}
  {chave('Menos movimento', 'Desliga quase todas as animações.', t.calma, calma => ajustarTela({ calma }))}
  {chave('Luz nos botões', 'O brilho que corre ao passar o mouse.', t.luz, luz => ajustarTela({ luz }))}
  {chave('Efeito de vidro', 'Barras e janelas translúcidas. Desligue se o aparelho esquentar.', t.vidro, vidro => ajustarTela({ vidro }))}
  {chave('Kiri, o mascote', 'O gatinho neon que passeia pelo site e dá dicas.', t.pet, pet => ajustarTela({ pet }))}
  <button type="button" className="button button-subtle tela-voltar" onClick={() => ajustarTela({ ...TELA_PADRAO, estilo: t.estilo, festa: t.festa })}>Voltar ao padrão</button>
 </div>;
}
/** Ajustes: som, tela e permissões. Aberto por "Mais" e pelo rodapé. */
export function CentralPreferencias({ capas = [] }: { capas?: string[] }) {
 const janela = useRef<HTMLDialogElement>(null), som = useSom(), [aba, setAba] = useState<'tema' | 'som' | 'tela' | 'permissoes'>('tema'), [aberta, setAberta] = useState(false);
 useEffect(() => { const f = () => { setAberta(true); janela.current?.showModal(); }; window.addEventListener(ABRIR, f); return () => window.removeEventListener(ABRIR, f); }, []);
 const fechar = () => janela.current?.close();
 return <dialog ref={janela} className="central-som" aria-labelledby="central-som-titulo" onClose={() => setAberta(false)} onClick={e => { if (e.target === janela.current) fechar(); }}>{aberta && <div>
  <header><h2 id="central-som-titulo">Ajustes</h2><button type="button" aria-label="Fechar" onClick={fechar}><X size={20}/></button></header>
  <div className="segmentos" role="group" aria-label="Preferências"><button type="button" aria-pressed={aba === 'tema'} onClick={() => setAba('tema')}>Tema</button><button type="button" aria-pressed={aba === 'som'} onClick={() => setAba('som')}>Som</button><button type="button" aria-pressed={aba === 'tela'} onClick={() => setAba('tela')}>Tela</button><button type="button" aria-pressed={aba === 'permissoes'} onClick={() => setAba('permissoes')}>Permissões</button></div>
  {aba === 'tema' ? <PainelTema capas={capas}/> : aba === 'permissoes' ? <ListaPermissoes/> : aba === 'tela' ? <PainelTela/> : <div className="som-painel">
   <label className="som-chave"><span><b>Som ambiente</b><small>{som.pausado ? 'Em pausa por causa do vídeo' : som.tocando ? `Tocando ${temaSom(som.atual).nome}` : som.ligado ? 'Começa no próximo toque' : 'Desligado'}</small></span><input type="checkbox" role="switch" checked={som.ligado} onChange={e => ajustarSom({ ligado: e.target.checked })}/></label>
   <label className="som-volume"><Volume2 size={18} aria-hidden="true"/><input type="range" min={0} max={100} aria-label="Volume" value={Math.round(som.volume * 100)} style={{ '--v': som.volume } as CSSProperties} onChange={e => ajustarSom({ volume: Number(e.target.value) / 100 })}/><output>{Math.round(som.volume * 100)}</output></label>
   <h3>Trilhas</h3><div className="som-temas">{TEMAS_GERAIS.map(t => <Tema key={t.id} t={t} ativo={som.tema === t.id} tocando={som.tocando}/>)}</div>
   <h3>Por categoria</h3><div className="som-temas" data-miudo>{TEMAS_CATEGORIA.map(t => <Tema key={t.id} t={t} ativo={som.tema === t.id} tocando={som.tocando}/>)}</div>
   <label className="som-chave"><span><b>Combinar com o anime</b><small>Na página de cada anime, toca o tema da categoria.</small></span><input type="checkbox" role="switch" checked={som.combinar} onChange={e => ajustarSom({ combinar: e.target.checked })}/></label>
   <label className="som-chave"><span><b>Efeitos</b><small>Baús, conquistas e avisos.</small></span><input type="checkbox" role="switch" checked={som.efeitos} onChange={e => { ajustarSom({ efeitos: e.target.checked }); if (e.target.checked) efeitoSom('aviso'); }}/></label>
  </div>}
 </div>}</dialog>;
}
/** Depois do vídeo, pergunta por alguns segundos se a trilha volta. */
export function ConviteSom() {
 const { convite } = useSom(), [parado, setParado] = useState(false);
 useEffect(() => { if (!convite || parado) return; const t = setTimeout(() => responderConvite(false), 7000); return () => clearTimeout(t); }, [convite, parado]);
 if (!convite) return null;
 return <div className="convite-som" role="status" data-parado={parado} onPointerEnter={() => setParado(true)} onPointerLeave={() => setParado(false)} onFocus={() => setParado(true)} onBlur={() => setParado(false)}><Ondas ativo={false}/><p>Quer ativar o som ambiente novamente?</p><button type="button" onClick={() => responderConvite(true)}>Ativar</button><button type="button" aria-label="Agora não" onClick={() => responderConvite(false)}><X size={16}/></button><i aria-hidden="true"/></div>;
}
