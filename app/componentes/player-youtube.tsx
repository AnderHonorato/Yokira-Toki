'use client';
import { mudarPulaFiller, proximoEpisodio } from '@/lib/fillers';
import { usePulaFiller } from '@/lib/usar-filler';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { ArrowLeft, Captions, Check, ChevronRight, ListVideo, Maximize, Minimize, Moon, Pause, Play, RotateCcw, RotateCw, Settings, SkipForward, Volume1, Volume2, VolumeX } from 'lucide-react';
import LinhaQuente from './linha-quente';
import Modulo from './modulo';
import type { ContextoEpisodio } from './player';
import { FAIXAS_VAZIAS, guardarMarcas, useCalor, usePausarSozinho, usePreferenciasPlayer } from './player-calor';
import { usePlayerSala } from './player-sala';
import { usePlayerExterno } from '@/lib/som';
import { tempo } from '@/lib/tempo-video';
import { capaYoutube } from '@/lib/youtube';
import { setaNoPlayer } from '@/lib/controle-tv';
import { emTelaCheia, ligarComando, palcoDe, seguirPara, vezDe } from '@/lib/palco';
import { VideoYoutube } from '@/lib/youtube-video';
import type { EscolhaQualidade } from '@/lib/qualidades';
import type { SincronizacaoPlayer } from '../../lib/salas';
import './player-extra.css';
import './player-youtube.css';

const VELOCIDADES = [.5, .75, 1, 1.25, 1.5, 1.75, 2], SONO = [0, 15, 30, 45, 60], ESPERA = 10;
const FALHAS: Record<number, string> = {
 [-1]: 'O vídeo não carregou. Confira sua conexão ou o bloqueador e tente de novo.',
 2: 'Este vídeo está indisponível.', 100: 'Este vídeo não está mais disponível.', 101: 'Este vídeo não pode ser exibido aqui.', 150: 'Este vídeo não pode ser exibido aqui.',
};
function Opcao({ nome, marcada, agir }: { nome: string; marcada: boolean; agir: () => void }) { return <button type="button" aria-pressed={marcada} onClick={agir}><Check size={16} style={{ opacity: marcada ? 1 : 0 }}/><span>{nome}</span></button>; }
function Chave({ nome, ligada, agir }: { nome: string; ligada: boolean; agir: () => void }) { return <button type="button" role="switch" aria-checked={ligada} onClick={agir}><span>{nome}</span><i className="yp-chave"/></button>; }
type Props = { id: string; titulo: string; poster?: string; inicio?: number; onProgresso?: (s: number) => void; sincronizacao?: SincronizacaoPlayer; episodio?: ContextoEpisodio; aoConhecer?: (v: { titulo: string; duracao: number }) => void; qualidades?: EscolhaQualidade; continuar?: boolean; aoFalhar?: (segundos: number, tocava: boolean) => void };

/** Os controles ficam abaixo do vídeo: as regras do YouTube não permitem nada por cima dele. */
export default function PlayerYoutube({ id, titulo, poster, inicio = 0, onProgresso, sincronizacao, episodio, aoConhecer, qualidades, continuar = false, aoFalhar }: Props) {
 const [yt] = useState(() => new VideoYoutube()), video = useRef<HTMLVideoElement | null>(null), palco = useRef<HTMLDivElement>(null), caixa = useRef<HTMLDivElement>(null);
 useEffect(() => { video.current = yt as unknown as HTMLVideoElement; return () => yt.desligar(); }, [yt]);
 const episodioId = episodio?.id;
 const sala = usePlayerSala(video, sincronizacao, id);
 const { pref, mudarPref } = usePreferenciasPlayer(), { calor, assistido, marcas, setMarcas, contar } = useCalor(episodio?.id, !!episodio?.logado, episodio?.aoVer);
 const [ligado, setLigado] = useState(false), [pronto, setPronto] = useState(false), [tocando, setTocando] = useState(false), [esperando, setEsperando] = useState(false), [falha, setFalha] = useState(0);
 const [agora, setAgora] = useState(0), [duracao, setDuracao] = useState(0), [buffer, setBuffer] = useState(0), [ponto, setPonto] = useState<number | null>(null);
 const [painel, setPainel] = useState<'menu' | 'qualidade' | 'velocidade' | 'mais' | 'sono' | 'marcas' | 'episodios' | null>(null), [cheia, setCheia] = useState(false), [esticado, setEsticado] = useState(false);
 const [volume, setVolume] = useState(pref.volume), [mudo, setMudo] = useState(pref.mudo), [ritmo, setRitmo] = useState(sincronizacao ? 1 : pref.velocidade), [legendas, setLegendas] = useState(false);
 const [nitidez, setNitidez] = useState('');
 const [sono, setSono] = usePausarSozinho(() => yt.pause()), [fila, setFila] = useState<number | null>(null), [dispensado, setDispensado] = useState(false), [terminou, setTerminou] = useState(false);
 usePlayerExterno(tocando);
 const salvo = useRef(-1), sobre = useRef(false), rever = useRef(0), fora = useRef({ onProgresso, aoConhecer, contar, aoFalhar, repetir: pref.repetir });
 useEffect(() => { fora.current = { onProgresso, aoConhecer, contar, aoFalhar, repetir: pref.repetir }; });
 const registrar = useCallback((forcar = false) => {
  const s = Math.floor(yt.currentTime); if (s < 1 || s === salvo.current || (!forcar && Math.abs(s - salvo.current) < 10)) return;
  salvo.current = s; fora.current.onProgresso?.(s);
 }, [yt]);
 useEffect(() => {
  const v = yt as unknown as HTMLVideoElement, tempoNovo = () => { setAgora(yt.currentTime); setDuracao(yt.duration); setBuffer(yt.carregado); if (!yt.paused) { registrar(); fora.current.contar(v); } };
  const ouvir: Record<string, () => void> = {
   loadedmetadata: () => { setPronto(true); setEsperando(false); if (rever.current && yt.duration > 120 && rever.current >= yt.duration * .9) yt.ir(0); rever.current = 0; tempoNovo(); const quadro = yt.quadro(); if (quadro) quadro.title = titulo; },
   timeupdate: tempoNovo, play: () => { setTocando(true); setTerminou(false); fora.current.aoConhecer?.({ titulo: yt.titulo, duracao: yt.duration }); }, playing: () => setEsperando(false), waiting: () => setEsperando(true),
   pause: () => { setTocando(false); setEsperando(false); registrar(true); }, volumechange: () => { setVolume(yt.volume); setMudo(yt.muted); }, qualidade: () => setNitidez(yt.qualidade), ratechange: () => setRitmo(yt.playbackRate),
   ended: () => { fora.current.contar(v, true); if (fora.current.repetir && !sincronizacao) { yt.ir(0); void yt.play(); } else setTerminou(true); },
   error: () => { setFalha(yt.erro); setLigado(false); setPronto(false); setEsperando(false); fora.current.aoFalhar?.(Math.max(0, Math.floor(yt.currentTime)), true); },
  };
  for (const [nome, f] of Object.entries(ouvir)) yt.addEventListener(nome, f);
  const sair = () => registrar(true), ocultar = () => { if (document.visibilityState === 'hidden') sair(); };
  window.addEventListener('pagehide', sair); document.addEventListener('visibilitychange', ocultar);
  return () => { sair(); for (const [nome, f] of Object.entries(ouvir)) yt.removeEventListener(nome, f); window.removeEventListener('pagehide', sair); document.removeEventListener('visibilitychange', ocultar); };
 // eslint-disable-next-line react-hooks/exhaustive-deps -- a sala entra ou sai junto com o player inteiro.
 }, [yt, registrar, titulo]);
 const ligar = (tocar = true, comLegendas = legendas, de = inicio) => {
  if (!palco.current) return; setFalha(0); setLigado(true); setPronto(false); setEsperando(true);
  yt.definirSom(pref.volume, pref.mudo); yt.definirRitmo(sincronizacao ? 1 : pref.velocidade);
  void yt.ligar(palco.current, id, sincronizacao ? 0 : de, comLegendas, tocar); caixa.current?.focus({ preventScroll: true });
 };
 const comecar = () => { rever.current = continuar || sincronizacao ? 0 : inicio; sala.ativar(); ligar(!sincronizacao || !sincronizacao.estado.pausado || sincronizacao.dono); };
 const comecarRef = useRef(comecar); useEffect(() => { comecarRef.current = comecar; });
 // Espera a posição salva chegar ao trocar de qualidade.
 useEffect(() => { if (!continuar && !vezDe(episodioId)) return; const t = setTimeout(() => { seguirPara(''); comecarRef.current(); }, 80); return () => clearTimeout(t); }, [episodioId, continuar]);
 const alternar = () => { if (!ligado) { comecar(); return; } sala.ativar(); if (sala.bloqueado) return; if (yt.paused) void yt.play(); else yt.pause(); };
 const buscar = (s: number) => { if (sala.bloqueado) return; if (!pronto) { ligar(true, legendas, s); return; } sala.ativar(); yt.ir(Math.min(duracao || s, Math.max(0, s))); setAgora(yt.currentTime); registrar(true); };
 const som = (v: number, m: boolean) => { yt.definirSom(v, m); mudarPref({ volume: v, mudo: m }); };
 const alternarSom = () => som(mudo && !volume ? .5 : volume, !mudo && volume > 0);
 const mudarLegendas = () => { const sim = !legendas; setLegendas(sim); if (ligado) ligar(!yt.paused, sim, yt.currentTime); };
 const indice = episodio ? episodio.lista.findIndex(e => e.id === episodio.id) : -1, semFiller = usePulaFiller(), proximo = proximoEpisodio(episodio?.lista || [], indice, semFiller), atualFiller = !!episodio?.lista[indice]?.filler;
 const buscarRef = useRef(buscar); useEffect(() => { buscarRef.current = buscar; });
 useEffect(() => ligarComando({ tempo: () => yt.currentTime, ir: s => { buscarRef.current(s); if (yt.paused) void yt.play(); caixa.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }), [yt]);
 const irProximo = () => { if (proximo && episodio) { seguirPara(proximo.id); episodio.abrir(proximo.id); } };
 const telaCheia = async () => {
  if (esticado) { setEsticado(false); return; }
  try { if (document.fullscreenElement) await document.exitFullscreen(); else if (caixa.current?.requestFullscreen) await palcoDe(caixa.current)!.requestFullscreen(); else setEsticado(true); } catch { setEsticado(true); }
 };
 useEffect(() => {
  const mudou = () => { const sim = emTelaCheia(caixa.current); setCheia(sim); if (sim) void (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape').catch(() => {}); };
  // O clique no vídeo leva o teclado para dentro do YouTube; devolvemos para os atalhos continuarem valendo.
  const perdeu = () => { if (sobre.current) setTimeout(() => { if (document.activeElement?.tagName === 'IFRAME') caixa.current?.focus({ preventScroll: true }); }, 0); };
  queueMicrotask(mudou); document.addEventListener('fullscreenchange', mudou); window.addEventListener('blur', perdeu);
  return () => { document.removeEventListener('fullscreenchange', mudou); window.removeEventListener('blur', perdeu); };
 }, []);
 const final = marcas?.creditos ?? (duracao > 120 ? duracao - 15 : null), noFim = !!proximo && !dispensado && (terminou || (final !== null && agora >= final)), contando = fila !== null && (tocando || terminou);
 useEffect(() => { queueMicrotask(() => setFila(noFim && pref.autoProximo ? ESPERA : null)); }, [noFim, pref.autoProximo]);
 const irRef = useRef(irProximo); useEffect(() => { irRef.current = irProximo; });
 useEffect(() => { if (!contando) return; if (fila === 0) { irRef.current(); return; } const t = setTimeout(() => setFila(n => n === null ? null : n - 1), 1000); return () => clearTimeout(t); }, [contando, fila]);
 const naAbertura = marcas?.aberturaInicio != null && marcas.aberturaFim != null && pronto && agora >= marcas.aberturaInicio && agora < marcas.aberturaFim - 1;
 useEffect(() => { if (naAbertura && pref.pularAbertura && tocando && !sincronizacao) yt.ir(marcas!.aberturaFim!); }, [naAbertura, pref.pularAbertura, tocando, marcas, sincronizacao, yt]);
 async function marcar(campo: 'aberturaInicio' | 'aberturaFim' | 'creditos' | null) {
  const m = campo ? { ...(marcas || { aberturaInicio: null, aberturaFim: null, creditos: null }), [campo]: Math.floor(agora) } : { aberturaInicio: null, aberturaFim: null, creditos: null };
  setMarcas(m); await guardarMarcas(episodio!.id, m);
 }
 const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape' && (painel || esticado)) { e.preventDefault(); e.stopPropagation(); if (painel) setPainel(null); else setEsticado(false); return; }
  const alvo = e.target as HTMLElement; if (alvo.closest('input') || ((e.key === ' ' || e.key === 'Enter') && alvo.closest('button,a'))) return;
  if (setaNoPlayer(e, caixa.current, '.yt-linha button')) return;
  const t = e.key.toLowerCase(), pular = (n: number) => buscar(yt.currentTime + n);
  const mapa: Record<string, () => void> = { ' ': alternar, k: alternar, arrowright: () => pular(10), l: () => pular(10), arrowleft: () => pular(-10), j: () => pular(-10), m: alternarSom, f: () => void telaCheia(), n: irProximo, c: mudarLegendas, arrowup: () => som(Math.min(1, volume + .1), false), arrowdown: () => som(Math.max(0, volume - .1), mudo), mediaplaypause: alternar, mediaplay: alternar, mediapause: alternar, mediafastforward: () => pular(10), mediarewind: () => pular(-10), mediatracknext: irProximo, ...(alvo === caixa.current ? { enter: alternar } : {}) };
  if (/^[0-9]$/.test(t) && duracao) { e.preventDefault(); buscar(duracao * Number(t) / 10); } else if (Object.hasOwn(mapa, t)) { e.preventDefault(); mapa[t](); }
 };
 const nomeQualidade = (() => { const o = qualidades?.opcoes.find(q => q.id === qualidades.atual)?.nome || 'Automática'; return o.startsWith('Automática') ? nitidez || 'Automática' : o; })();
 const linha = (alvo: NonNullable<typeof painel>, nome: string, valor: string) => <button type="button" onClick={() => setPainel(alvo)}><span>{nome}</span><small>{valor}</small><ChevronRight size={16}/></button>;
 const voltar = (nome: string, para: typeof painel = 'menu') => <button type="button" className="yp-voltar" onClick={() => setPainel(para)}><ArrowLeft size={16}/><b>{nome}</b></button>;
 const menu = useRef<HTMLDivElement>(null);
 useEffect(() => {
  if (!painel || painel === 'episodios') return;
  const fora = (e: PointerEvent) => { const a = e.target as Element; if (!menu.current?.contains(a) && !a.closest?.('.yt-linha')) setPainel(null); };
  document.addEventListener('pointerdown', fora); return () => document.removeEventListener('pointerdown', fora);
 }, [painel]);
 useEffect(() => { if (painel) menu.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [painel]);
 const semSom = mudo || volume === 0, Som = semSom ? VolumeX : volume < .5 ? Volume1 : Volume2, inteira = cheia || esticado;
 return <div className="player-shell">
  <div className="yt-player" ref={caixa} tabIndex={0} role="group" aria-label={`Player: ${titulo}`} data-inteira={inteira} data-esticado={esticado} data-tocando={tocando} onKeyDown={teclado}>
   <div className="yt-palco" onPointerEnter={() => { sobre.current = true; }} onPointerLeave={() => { sobre.current = false; }}>
    <div ref={palco} className="yt-quadro" hidden={!ligado || terminou}/>
    {!ligado && (falha ? <div className="yt-falha" role="alert"><p>{FALHAS[falha] || 'Não deu para tocar este vídeo agora.'}</p><span><button type="button" className="button" onClick={comecar}>Tentar de novo</button>{qualidades?.opcoes.filter(o => o.id !== qualidades.atual).map(o => <button key={o.id} type="button" className="button" onClick={() => qualidades.escolher(o.id)}>{o.nome}</button>)}</span></div>
     : <button type="button" className="yt-capa" onClick={comecar} aria-label={`Assistir ${titulo}`}><img src={poster || capaYoutube(id)} alt=""/><span className="yt-play"><Play size={34} fill="currentColor"/></span></button>)}
    {ligado && terminou && <button type="button" className="yt-capa" onClick={alternar} aria-label={`Assistir ${titulo} de novo`}><img src={poster || capaYoutube(id)} alt=""/><span className="yt-play"><RotateCcw size={32}/></span></button>}
   </div>
   <div className="yt-barra">
    {(naAbertura && !pref.pularAbertura && !sala.bloqueado || noFim) && <div className="yt-aviso">
     {noFim && proximo ? <>{proximo.poster && <img src={proximo.poster} alt=""/>}<span><small>{fila !== null ? `Próximo em ${fila}s` : 'A seguir'}</small><b>{proximo.numero}. {proximo.titulo}</b></span><button type="button" className="yt-forte" onClick={irProximo}><Play size={14} fill="currentColor"/>Assistir</button><button type="button" onClick={() => setDispensado(true)}>Agora não</button></>
      : <button type="button" className="yt-forte" onClick={() => buscar(marcas!.aberturaFim!)}><SkipForward size={16}/>Pular abertura</button>}</div>}
    <div className="yp-barra" data-esperando={esperando} onPointerMove={e => { const c = e.currentTarget.getBoundingClientRect(); setPonto(Math.max(0, Math.min(1, (e.clientX - c.left) / c.width))); }} onPointerLeave={() => setPonto(null)} style={{ '--p': duracao ? Math.min(1, agora / duracao) : 0, '--b': buffer } as CSSProperties}>
     <span className="yp-trilho">{marcas?.aberturaInicio != null && marcas.aberturaFim != null && duracao > 0 && <i style={{ left: `${marcas.aberturaInicio / duracao * 100}%`, width: `${(marcas.aberturaFim - marcas.aberturaInicio) / duracao * 100}%` }}/>}</span>
     <input type="range" min="0" max={duracao} step=".1" value={Math.min(agora, duracao)} disabled={!duracao || sala.bloqueado} aria-label="Progresso do vídeo" aria-valuetext={`${tempo(agora)} de ${tempo(duracao)}`} onChange={e => buscar(Number(e.target.value))}/>
    </div>
    <div className="yt-linha">
     <button type="button" className="yt-principal" onClick={alternar} aria-label={tocando ? 'Pausar' : 'Reproduzir'} title={`${tocando ? 'Pausar' : 'Reproduzir'} (K)`}>{tocando ? <Pause size={20} fill="currentColor"/> : <Play size={20} fill="currentColor"/>}</button>
     <button type="button" onClick={() => buscar(yt.currentTime - 10)} disabled={!pronto || sala.bloqueado} aria-label="Voltar 10 segundos" title="Voltar 10 s (J)"><RotateCcw size={19}/></button>
     <button type="button" onClick={() => buscar(yt.currentTime + 10)} disabled={!pronto || sala.bloqueado} aria-label="Avançar 10 segundos" title="Avançar 10 s (L)"><RotateCw size={19}/></button>
     {proximo && <button type="button" className="yt-proximo" onClick={irProximo} aria-label="Próximo episódio" title="Próximo episódio (N)"><SkipForward size={19}/></button>}
     <span className="yp-som"><button type="button" onClick={alternarSom} aria-label={semSom ? 'Ativar som' : 'Silenciar'} title="Som (M)" aria-pressed={semSom}><Som size={20}/></button><input type="range" min="0" max="1" step=".05" value={mudo ? 0 : volume} aria-label="Volume" style={{ '--p': mudo ? 0 : volume } as CSSProperties} onChange={e => som(Number(e.target.value), Number(e.target.value) === 0)}/></span>
     <span className="yp-relogio" data-ponto={ponto !== null && duracao > 0}>{tempo(ponto !== null && duracao ? ponto * duracao : agora)} <i>/ {tempo(duracao)}</i></span><span className="yp-vao"/>
     {sono > 0 && <span className="yp-sono" title={`Pausa em até ${sono} min`}><Moon size={14}/>{sono}</span>}
     {episodio && episodio.lista.length > 1 && <button type="button" aria-label="Episódios" title="Episódios" aria-expanded={painel === 'episodios'} onClick={() => setPainel(p => p === 'episodios' ? null : 'episodios')}><ListVideo size={20}/></button>}
     <button type="button" className="yt-largo" aria-label="Legendas" title="Legendas (C)" aria-pressed={legendas} onClick={mudarLegendas}><Captions size={20}/></button>
     <button type="button" aria-label="Ajustes" title="Ajustes" aria-expanded={!!painel && painel !== 'episodios'} onClick={() => setPainel(p => p && p !== 'episodios' ? null : 'menu')}><Settings size={20}/></button>
     <button type="button" onClick={() => void telaCheia()} aria-label={inteira ? 'Sair da tela cheia' : 'Tela cheia'} title="Tela cheia (F)">{inteira ? <Minimize size={20}/> : <Maximize size={20}/>}</button>
    </div>
    {painel && painel !== 'episodios' && <div className="yp-painel yt-menu" ref={menu} role="group" aria-label="Ajustes do player">
     {painel === 'menu' && <>{linha('qualidade', 'Qualidade', nomeQualidade)}{!sincronizacao && linha('velocidade', 'Velocidade', ritmo === 1 ? 'Normal' : `${ritmo}×`)}<Chave nome="Legendas" ligada={legendas} agir={mudarLegendas}/>{linha('mais', 'Mais', '')}</>}
     {painel === 'qualidade' && <>{voltar('Qualidade')}{qualidades && qualidades.opcoes.length > 1 ? qualidades.opcoes.map(o => <Opcao key={o.id} nome={o.id === qualidades.atual && nitidez && o.nome.startsWith('Automática') ? `${o.nome} · ${nitidez}` : o.nome} marcada={o.id === qualidades.atual} agir={() => qualidades.escolher(o.id)}/>) : <Opcao nome={nitidez ? `Automática · ${nitidez}` : 'Automática'} marcada agir={() => setPainel(null)}/>}</>}
     {painel === 'velocidade' && <>{voltar('Velocidade')}{VELOCIDADES.map(n => <Opcao key={n} nome={n === 1 ? 'Normal' : `${n}×`} marcada={ritmo === n} agir={() => { yt.definirRitmo(n); setRitmo(n); mudarPref({ velocidade: n }); }}/>)}</>}
     {painel === 'mais' && <>{voltar('Mais')}{linha('sono', 'Pausar sozinho', sono ? `${sono} min` : 'Não')}{proximo && <Chave nome="Próximo episódio automático" ligada={pref.autoProximo} agir={() => mudarPref({ autoProximo: !pref.autoProximo })}/>}{episodio?.lista.some(e => e.filler) && <Chave nome="Pular fillers" ligada={semFiller} agir={() => mudarPulaFiller(!semFiller)}/>}{episodio && <Chave nome="Pular aberturas sozinho" ligada={pref.pularAbertura} agir={() => mudarPref({ pularAbertura: !pref.pularAbertura })}/>}{!sincronizacao && <Chave nome="Repetir" ligada={pref.repetir} agir={() => mudarPref({ repetir: !pref.repetir })}/>}{episodio?.admin && pronto && linha('marcas', 'Marcar abertura', 'Admin')}</>}
     {painel === 'sono' && <>{voltar('Pausar sozinho', 'mais')}{SONO.map(n => <Opcao key={n} nome={n ? `Em ${n} minutos` : 'Não pausar'} marcada={sono === n} agir={() => setSono(n)}/>)}</>}
     {painel === 'marcas' && episodio && <>{voltar(`Marcar em ${tempo(agora)}`, 'mais')}{episodio.marcarFiller && <Chave nome="Este episódio é filler" ligada={atualFiller} agir={() => episodio.marcarFiller!(!atualFiller)}/>}{([['aberturaInicio', 'Início da abertura'], ['aberturaFim', 'Fim da abertura'], ['creditos', 'Início dos créditos']] as const).map(([campo, nome]) => <button key={campo} type="button" onClick={() => void marcar(campo)}><span>{nome}</span><small>{marcas?.[campo] != null ? tempo(marcas[campo]!) : '—'}</small></button>)}{marcas && <button type="button" onClick={() => void marcar(null)}><span>Limpar marcas</span></button>}{marcas && episodio.lista.length > 1 && <button type="button" className="yp-temporada" onClick={() => void guardarMarcas(episodio.id, marcas, true)}><span>Usar na temporada inteira</span></button>}</>}
    </div>}
    {painel === 'episodios' && episodio && <ol className="yt-episodios">{episodio.lista.map(e => <li key={e.id}><button type="button" aria-current={e.id === episodio.id || undefined} onClick={() => { if (e.id === episodio.id) setPainel(null); else { seguirPara(e.id); episodio.abrir(e.id); } }}>{e.poster ? <img src={e.poster} alt="" loading="lazy"/> : <span className="yp-semarte"><Play size={16}/></span>}<small>Episódio {e.numero}{e.filler ? ' · filler' : ''}{e.visto ? ' · visto' : ''}</small><b>{e.titulo}</b></button></li>)}</ol>}
   </div>
  </div>
  {episodio && duracao > 0 && <Modulo area="player" silencioso><LinhaQuente calor={calor || FAIXAS_VAZIAS} assistido={assistido} duracao={duracao} tempoAtual={agora} url="" bloqueado={sala.bloqueado} buscar={buscar}/></Modulo>}
  {sincronizacao && <p className="player-keyboard-help">{sala.bloqueado ? 'O dono controla a reprodução e a posição.' : 'Seus controles sincronizam a sala.'}{sala.bloqueado && !ligado && <button type="button" className="button" onClick={comecar}>Entrar no vídeo</button>}</p>}
 </div>;
}
