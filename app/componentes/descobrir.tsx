'use client';
import { confirmar } from '@/lib/confirmar';
import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, CalendarHeart, Check, Clock, Crown, Dices, Download, Gift, MessageSquarePlus, Share2, Snowflake, Sparkles, Swords, Target, Trophy } from 'lucide-react';
import { EsperaOuFalha } from './espera';
import { requisicaoSocial } from '@/lib/social-cliente';
import { exigirConta, mensagemErro } from '@/lib/favoritos';
import { Gema } from './gema';
import type { Corte } from '@/lib/lapidacao';
import type { Titulo } from './catalogo';
import { desenharRetrospectiva, type DadosRetro } from './retrospectiva-cartao';
import AnimeDaSemana from './anime-da-semana';
import DesafioTemporada from './desafio-temporada';
import MataMata from './mata-mata';
import { Pedidos } from './pedir-anime';
import './descobrir.css';
import { local } from '@/lib/local';

type Navegar = (p: string, v?: Record<string, string>) => void;
type Props = { catalogo: Titulo[]; aba?: string; logado: boolean; navegar: Navegar; notificar: (t: string) => void; recarregar: () => Promise<void> };
const ABAS = [['hoje', 'Hoje', Dices], ['semana', 'Da semana', Crown], ['mata', 'Mata-mata', Swords], ['missoes', 'Missões', Target], ['temporada', 'Temporada', Snowflake], ['bolao', 'Bolão', Trophy], ['pedidos', 'Pedidos', MessageSquarePlus], ['retrospectiva', 'Meu ano', CalendarHeart]] as const;
export default function Descobrir(props: Props) {
 const aba = ABAS.find(a => a[0] === props.aba)?.[0] || 'hoje';
 const abas = useRef<HTMLElement>(null);
 // Com muitas abas no celular, a escolhida precisa estar à vista.
 useEffect(() => { const n = abas.current, b = n?.querySelector<HTMLElement>('[aria-pressed=true]'); if (n && b) n.scrollLeft = b.offsetLeft - n.offsetLeft - (n.clientWidth - b.offsetWidth) / 2; }, [aba]);
 return <section className="descobrir"><header className="page-heading"><h1>Para você</h1></header>
  <nav ref={abas} className="abas-gema" aria-label="Para você">{ABAS.map(([id, nome, I]) => <button key={id} type="button" aria-pressed={aba === id} onClick={() => props.navegar('descobrir', { aba: id })}><I size={17}/>{nome}</button>)}</nav>
  {aba === 'hoje' ? <Hoje {...props}/> : aba === 'semana' ? <AnimeDaSemana catalogo={props.catalogo} navegar={props.navegar}/> : aba === 'mata' ? <MataMata catalogo={props.catalogo} navegar={props.navegar}/> : aba === 'pedidos' ? <Pedidos catalogo={props.catalogo} navegar={props.navegar}/>
   : !props.logado && aba !== 'bolao' ? <div className="empty-state"><p>Entre para ver {aba === 'missoes' ? 'suas missões' : aba === 'temporada' ? 'o desafio da temporada' : 'o seu ano'}.</p><button className="button button-primary" onClick={() => props.navegar('perfil')}>Entrar</button></div>
   : aba === 'missoes' ? <Missoes {...props}/> : aba === 'temporada' ? <DesafioTemporada {...props}/> : aba === 'bolao' ? <Bolao {...props}/> : <Retrospectiva {...props}/>}</section>;
}
const HUMORES: { id: string; nome: string; generos: string[]; corte: Corte; cor: string }[] = [
 { id: 'adrenalina', nome: 'Adrenalina', generos: ['Ação', 'Esporte', 'Esportes', 'Aventura', 'Shounen'], corte: 'marquise', cor: '#ff7a5c' },
 { id: 'rir', nome: 'Rir muito', generos: ['Comédia', 'Slice of Life'], corte: 'brilhante', cor: '#ffd35c' },
 { id: 'chorar', nome: 'Chorar', generos: ['Drama', 'Tragédia'], corte: 'gota', cor: '#5cb6ff' },
 { id: 'amar', nome: 'Me apaixonar', generos: ['Romance'], corte: 'coracao', cor: '#ff82b5' },
 { id: 'sonhar', nome: 'Viajar longe', generos: ['Fantasia', 'Sobrenatural', 'Isekai', 'Magia', 'Ficção científica', 'Ficção Científica', 'Sci-Fi', 'Mecha'], corte: 'estrela', cor: '#b18bff' },
 { id: 'tensao', nome: 'Ficar tenso', generos: ['Suspense', 'Terror', 'Mistério', 'Psicológico', 'Thriller', 'Horror'], corte: 'princesa', cor: '#7ee0c0' },
];
const TEMPOS = [['pouco', 'Um episódio'], ['noite', 'Uma noite'], ['maratona', 'Maratona']] as const;
const cabe = (t: Titulo, tempo: string) => { const eps = t.episodios || 24, min = Number(t.duracao) || 24; return tempo === 'pouco' ? t.tipo !== 'Filme' && min <= 30 : tempo === 'noite' ? t.tipo === 'Filme' || eps <= 13 : t.tipo !== 'Filme' && eps > 13; };
function Hoje({ catalogo, navegar }: Props) {
 const [humor, setHumor] = useState('adrenalina'), [tempo, setTempo] = useState('noite'), [girando, setGirando] = useState(false), [vez, setVez] = useState(0), [sorte, setSorte] = useState<Titulo[]>([]), timer = useRef<ReturnType<typeof setInterval> | null>(null);
 useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
 const h = HUMORES.find(x => x.id === humor)!;
 function sortear() {
  const doHumor = catalogo.filter(t => t.generos.some(g => h.generos.includes(g))), certos = doHumor.filter(t => cabe(t, tempo)), base = certos.length >= 3 ? certos : doHumor.length ? doHumor : catalogo;
  const tres = [...base].sort(() => Math.random() - .5).slice(0, 3);
  if (timer.current) clearInterval(timer.current);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setSorte(tres); return; }
  let n = 0; setGirando(true); timer.current = setInterval(() => { n++; setVez(v => v + 1); setSorte(Array.from({ length: 3 }, () => catalogo[Math.floor(Math.random() * catalogo.length)])); if (n > 11) { clearInterval(timer.current!); setSorte(tres); setGirando(false); } }, 85);
 }
 return <div className="hoje"><div className="hoje-humores" role="group" aria-label="Como você quer se sentir?">{HUMORES.map(x => <button key={x.id} type="button" aria-pressed={humor === x.id} style={{ '--c': x.cor } as CSSProperties} onClick={() => setHumor(x.id)}><Gema corte={x.corte} cor={x.cor} tamanho={46}/>{x.nome}</button>)}</div>
  <div className="hoje-tempo" role="group" aria-label="Quanto tempo você tem?"><Clock size={18}/>{TEMPOS.map(([id, nome]) => <button key={id} type="button" aria-pressed={tempo === id} onClick={() => setTempo(id)}>{nome}</button>)}<button type="button" className="button button-primary" disabled={girando || !catalogo.length} onClick={sortear}><Dices size={19}/>{sorte.length ? 'De novo' : 'Escolher para mim'}</button></div>
  <div className="hoje-cartas" data-girando={girando} aria-live="polite" aria-busy={girando}>{sorte.length ? sorte.filter(Boolean).map((t, i) => <button key={girando ? `${vez}-${i}` : t.id} type="button" disabled={girando} style={{ '--i': i } as CSSProperties} onClick={() => navegar('titulo', { id: t.id })}><img src={t.poster} alt=""/><span><strong>{t.nome}</strong><small>{t.tipo === 'Filme' ? 'Filme' : `${t.episodios || '?'} episódios`} · {t.nota.toFixed(1)}</small></span></button>)
   : [0, 1, 2].map(i => <span key={i} className="hoje-verso" style={{ '--i': i, '--c': h.cor } as CSSProperties}><Gema corte={h.corte} cor={h.cor} tamanho={92}/></span>)}</div></div>;
}
type Missao = { id: string; nome: string; meta: number; pagina: string; progresso: number; resgatada: boolean };
type PainelMissoes = { podeTrocar: boolean; termina: number; semanasPerfeitas: number; xp: number; bonus: number; missoes: Missao[] };
const falta = (ate: number) => { const h = Math.max(0, Math.round((ate - Date.now()) / 3_600_000)); return h >= 48 ? `${Math.floor(h / 24)} dias` : `${h} h`; };
const CORTES_MISSAO: [Corte, string][] = [['princesa', '#6fa8ff'], ['trilhante', '#c18bff'], ['esmeralda', '#5fe0a8'], ['estrela', '#ffb86b']];
function Missoes({ navegar, notificar, recarregar }: Props) {
 const [p, setP] = useState<PainelMissoes | null>(null), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(''), [ganhou, setGanhou] = useState('');
 const carregar = useCallback(async () => { try { setErro(''); setP(await requisicaoSocial<PainelMissoes>({ acao: 'missoes' })); } catch (e) { setErro(mensagemErro(e)); } }, []);
 useEffect(() => { queueMicrotask(() => void carregar()); }, [carregar]);
 async function resgatar(id: string) { setOcupado(id); try { const r = await requisicaoSocial<{ semanaPerfeita: boolean }>(null, { acao: 'missao-resgatar', missao: id }); setGanhou(id); if (r.semanaPerfeita) notificar(`Semana perfeita! +${p!.bonus} XP`); await carregar(); await recarregar(); } catch (e) { notificar(mensagemErro(e)); } finally { setOcupado(''); } }
 async function trocar(m: Missao) { if (!await confirmar({ titulo: `Trocar “${m.nome}”?`, texto: 'Só dá para trocar uma missão por semana.', acao: 'Trocar' })) return; setOcupado(m.id); try { const r = await requisicaoSocial<{ nome: string }>(null, { acao: 'missao-trocar', missao: m.id }); notificar(`Nova missão: ${r.nome}`); await carregar(); } catch (e) { notificar(mensagemErro(e)); } finally { setOcupado(''); } }
 if (!p) return <EsperaOuFalha erro={erro} tentar={() => void carregar()}/>;
 const feitas = p.missoes.filter(m => m.resgatada).length;
 return <div className="missoes"><div className="missoes-topo"><span className="missoes-trilha" aria-label={`${feitas} de ${p.missoes.length} concluídas`}>{p.missoes.map((m, i) => <span key={m.id} data-feita={m.resgatada}><Gema corte={CORTES_MISSAO[i][0]} cor={CORTES_MISSAO[i][1]} tamanho={38}/></span>)}<span data-feita={feitas === p.missoes.length} title={`Bônus de ${p.bonus} XP`}><Gema corte="coracao" cor="#ffd479" tamanho={52}/></span></span><span><Clock size={16}/>{falta(p.termina)}</span>{p.semanasPerfeitas > 0 && <span><Sparkles size={16}/>{p.semanasPerfeitas} {p.semanasPerfeitas === 1 ? 'semana perfeita' : 'semanas perfeitas'}</span>}</div>
  <ul>{p.missoes.map((m, i) => { const pronta = m.progresso >= m.meta; return <li key={m.id} data-pronta={pronta && !m.resgatada} data-feita={m.resgatada} data-ganhou={ganhou === m.id} style={{ '--i': i, '--c': CORTES_MISSAO[i][1], '--p': m.progresso / m.meta } as CSSProperties}><Gema corte={CORTES_MISSAO[i][0]} cor={CORTES_MISSAO[i][1]} tamanho={58}/><div><strong>{m.nome}</strong><span className="missao-barra"><i/></span><small>{m.progresso}/{m.meta} · +{p.xp} XP</small></div>{p.podeTrocar && !pronta && !m.resgatada && <button type="button" className="missao-trocar" aria-label={`Trocar ${m.nome}`} title="Trocar missão" disabled={!!ocupado} onClick={() => void trocar(m)}><RefreshCw size={17}/></button>}
   {m.resgatada ? <span className="missao-ok"><Check size={21}/></span> : pronta ? <button type="button" className="button button-primary" disabled={!!ocupado} onClick={() => void resgatar(m.id)}><Gift size={17}/>Pegar</button> : <button type="button" className="missao-ir" aria-label={`Ir para ${m.nome}`} onClick={() => navegar(m.pagina)}><ArrowRight size={19}/></button>}</li>; })}</ul></div>;
}
type Temporada = { nome: string };
type PainelBolao = { aberta: Temporada & { fechaEm: number }; atual: Temporada; meu: string | null; meuAtual: string | null; xp: { primeiro: number; podio: number }; palpites: { tituloId: string; total: number }[]; parcial: { tituloId: string; total: number }[]; resultado: { nome: string; podio: { tituloId: string; total: number }[] } | null; premio: { xp: number } | null };
function Bolao({ catalogo, notificar }: Props) {
 const [p, setP] = useState<PainelBolao | null>(null), [erro, setErro] = useState(''), [busca, setBusca] = useState(''), [ocupado, setOcupado] = useState(false), titulo = (id: string | null) => catalogo.find(t => t.id === id);
 const carregar = useCallback(async () => { try { setErro(''); setP(await requisicaoSocial<PainelBolao>({ acao: 'bolao' })); } catch (e) { setErro(mensagemErro(e)); } }, []);
 useEffect(() => { queueMicrotask(() => void carregar()); }, [carregar]);
 async function votar(id: string) { if (!exigirConta()) return; setOcupado(true); try { await requisicaoSocial(null, { acao: 'bolao-palpite', tituloId: id }); setBusca(''); await carregar(); } catch (e) { notificar(mensagemErro(e)); } finally { setOcupado(false); } }
 if (!p) return <EsperaOuFalha erro={erro} tentar={() => void carregar()}/>;
 const q = busca.trim().toLocaleLowerCase(), opcoes = q ? catalogo.filter(t => t.nome.toLocaleLowerCase().includes(q)).slice(0, 8) : [], meu = titulo(p.meu);
 const podio = (nome: string, lista: { tituloId: string; total: number }[]) => lista.length > 0 && <section className="bolao-podio"><h2>{nome}</h2><ol>{lista.slice(0, 3).map((l, i) => { const t = titulo(l.tituloId); return t && <li key={t.id} data-lugar={i + 1} style={{ '--i': i } as CSSProperties}><img src={t.poster} alt=""/><b>{i + 1}</b><span>{t.nome}</span></li>; })}</ol></section>;
 return <div className="bolao"><section className="bolao-aposta"><div><small>{p.aberta.nome} · fecha em {falta(p.aberta.fechaEm)}</small><h2>Qual anime vai bombar?</h2><p>Vence o mais guardado em listas e favoritos. Acertou: +{p.xp.primeiro} XP. No pódio: +{p.xp.podio} XP.</p>
   <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder={meu ? 'Trocar palpite' : 'Buscar anime'} aria-label="Buscar anime para o palpite"/></div>{meu ? <div className="bolao-meu"><img src={meu.poster} alt=""/><span><small>Seu palpite</small><strong>{meu.nome}</strong></span></div> : <Gema corte="estrela" cor="#ffd479" tamanho={120}/>}</section>
  {q && <div className="bolao-opcoes">{opcoes.map(t => <button key={t.id} type="button" disabled={ocupado} onClick={() => void votar(t.id)}><img src={t.poster} alt=""/><span>{t.nome}</span>{p.meu === t.id && <Check size={17}/>}</button>)}{!opcoes.length && <p>Nada com esse nome.</p>}</div>}
  <div className="bolao-podios">{podio(`Agora em ${p.atual.nome}`, p.parcial)}{podio('Mais apostados', p.palpites)}{p.resultado && podio(`Resultado: ${p.resultado.nome}`, p.resultado.podio)}</div></div>;
}
function Retrospectiva({ catalogo, notificar }: Props) {
 const [r, setR] = useState<DadosRetro | null>(null), [erro, setErro] = useState(''), [vez, setVez] = useState(0), tela = useRef<HTMLCanvasElement>(null), [pronto, setPronto] = useState(false);
 useEffect(() => { let vivo = true; void requisicaoSocial<DadosRetro>({ acao: 'retrospectiva' }).then(d => { if (vivo) setR(d); }).catch(e => { if (vivo) setErro(mensagemErro(e)); }); return () => { vivo = false; }; }, [vez]);
 const melhores = r ? r.melhores.map(id => catalogo.find(t => t.id === id)).filter(t => !!t) : [];
 const posters = melhores.map(t => t.poster).join('|');
 useEffect(() => { if (!r || !tela.current) return; let vivo = true; void desenharRetrospectiva(tela.current, r, posters ? posters.split('|') : []).then(() => { if (vivo) setPronto(true); }); return () => { vivo = false; }; }, [r, posters]);
 const imagem = () => new Promise<Blob | null>(ok => { try { tela.current!.toBlob(ok, 'image/png'); } catch { ok(null); } });
 async function baixar() { const b = await imagem(); if (!b) { notificar('Não foi possível gerar a imagem.'); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `yokira-${r!.ano}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
 async function compartilhar() { const b = await imagem(), arquivo = b && new File([b], `yokira-${r!.ano}.png`, { type: 'image/png' }); if (arquivo && navigator.canShare?.({ files: [arquivo] })) { try { await navigator.share({ files: [arquivo], title: `Meu ${r!.ano} no Yokira` }); } catch { /* A pessoa desistiu. */ } } else await baixar(); }
 if (!r) return <EsperaOuFalha erro={erro} tentar={() => { setErro(''); setVez(v => v + 1); }}/>;
 const numeros = [[r.titulos, 'animes'], [r.episodios, 'episódios'], [r.horas, 'horas'], [r.dias, 'dias aqui'], [r.emblemas, 'emblemas'], [r.conversas, 'conversas']] as const;
 return <div className="retro"><div className="retro-numeros">{numeros.map(([n, nome], i) => <div key={nome} style={{ '--i': i } as CSSProperties}><strong>{n.toLocaleString(local())}</strong><span>{nome}</span></div>)}{r.generos.length > 0 && <div className="retro-generos" style={{ '--i': 6 } as CSSProperties}><strong>{r.generos[0]}</strong><span>foi o seu gênero</span></div>}</div>
  <div className="retro-cartao"><canvas ref={tela} width={1080} height={1350} role="img" aria-label={`Seu ${r.ano}: ${r.titulos} animes, ${r.episodios} episódios e ${r.horas} horas`}/><span><button type="button" className="button button-primary" disabled={!pronto} onClick={() => void compartilhar()}><Share2 size={18}/>Compartilhar</button><button type="button" className="button" disabled={!pronto} onClick={() => void baixar()}><Download size={18}/>Baixar</button></span></div></div>;
}
