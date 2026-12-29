'use client';
import { MAX_LOJAS, MODELOS_LOJA } from '@/lib/lojas';
import { Seletor } from '../seletor';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, Lock, Moon, Plus, RotateCcw, Save, Sun, Trash2, X } from 'lucide-react';
import { confirmar } from '@/lib/confirmar';
import { BLOCOS, LUGARES_ANUNCIO, editorAdsense, numeroDoBloco, CORES, FIXAS, IDIOMAS, LIMITES, MENUS, PAGINAS, PAGINAS_COM_ANUNCIO, PARTES, RECURSOS, SECOES, SITE_PADRAO, codigoDaTag, doMenu, obrigatoria, problemasDoSite, situacaoDaPagina, type Bloco, type Idioma, type Menu, type Parte, type Recurso, type Secao, type SiteConfig } from '@/lib/site-config';
import Manutencao from '../manutencao';
import { JanelaNovidades } from '../novidades';
import EscolhaImagem from './escolha-imagem';
import type { PropsAdmin } from './tipos';
import './site.css';

type Ultima = { nome: string; em: number; motivo: string } | null;
type Trabalho = { base: SiteConfig; s: SiteConfig; repetir: boolean; ultima: Ultima };
/** Guarda o que não foi salvo enquanto a pessoa passeia por outras abas. */
let rascunho: Trabalho | null = null;
const guardar = (t: Trabalho | null) => { rascunho = t; };
const mudou = (t: Trabalho) => t.repetir || JSON.stringify(t.s) !== JSON.stringify(t.base);
const mover = <T,>(lista: T[], de: number, para: number) => { const nova = [...lista]; nova.splice(para, 0, ...nova.splice(de, 1)); return nova; };
const DA_SECAO: Record<Secao, (keyof SiteConfig)[]> = { geral: ['nome', 'descricao', 'cor', 'tema', 'idioma', 'anuncios'], inicio: ['capa', 'inicio'], paginas: ['menus', 'ocultas'], novidades: ['novidades'], rodape: ['rodape'], acesso: ['cadastro', 'manutencao', 'recursos'] };

function Campo({ rotulo, valor, mudar, max, dica, linhas, tipo = 'text' }: { rotulo: string; valor: string; mudar: (v: string) => void; max: number; dica?: string; linhas?: number; tipo?: string }) {
 return <label className="se-campo"><span>{rotulo}<small aria-hidden="true">{valor.length}/{max}</small></span>{linhas ? <textarea rows={linhas} value={valor} maxLength={max} placeholder={dica} onChange={e => mudar(e.target.value)}/> : <input type={tipo} value={valor} maxLength={max} placeholder={dica} onChange={e => mudar(e.target.value)}/>}</label>;
}
const Chave = ({ nome, ajuda, ligada, mudar }: { nome: string; ajuda?: string; ligada: boolean; mudar: (v: boolean) => void }) => <label className="chave se-chave"><input type="checkbox" role="switch" checked={ligada} onChange={e => mudar(e.target.checked)}/><span>{nome}{ajuda && <small>{ajuda}</small>}</span></label>;
const Bloquinho = ({ titulo, children }: { titulo: string; children: ReactNode }) => <section className="geral-bloco se-bloco"><h2>{titulo}</h2>{children}</section>;
function Setas({ nome, i, total, mudar }: { nome: string; i: number; total: number; mudar: (para: number) => void }) {
 return <><button type="button" aria-label={`Subir ${nome}`} disabled={i === 0} onClick={() => mudar(i - 1)}><ArrowUp size={17}/></button><button type="button" aria-label={`Descer ${nome}`} disabled={i === total - 1} onClick={() => mudar(i + 1)}><ArrowDown size={17}/></button></>;
}

export default function EditorSite({ catalogo, notificar, administrador }: PropsAdmin) {
 const [t, setT] = useState<Trabalho | null>(() => rascunho), [secao, setSecao] = useState<Secao>('geral'), [menu, setMenu] = useState<Menu>('principal');
 const [erro, setErro] = useState(''), [conflito, setConflito] = useState(false), [salvando, setSalvando] = useState(false), [versao, setVersao] = useState(0), [janela, setJanela] = useState(false);
 const semDados = !t, sujo = !!t && mudou(t);
 useEffect(() => {
  if (!semDados || !administrador) return;
  const c = new AbortController();
  void fetch('/api/yokira?acao=site-editor', { signal: c.signal, cache: 'no-store' }).then(async r => {
   const d = await r.json() as { site: SiteConfig; ultima: Ultima; erro?: string };
   if (!r.ok) throw new Error(d.erro || 'Não foi possível abrir o editor.');
   setErro(''); setT({ base: d.site, s: structuredClone(d.site), repetir: false, ultima: d.ultima });
  }).catch(e => { if (!c.signal.aborted) setErro(e instanceof Error ? e.message : 'Não foi possível abrir o editor.'); });
  return () => c.abort();
 }, [semDados, administrador, versao]);
 useEffect(() => { guardar(t && mudou(t) ? t : null); }, [t]);
 useEffect(() => {
  if (!sujo) return;
  const segurar = (e: BeforeUnloadEvent) => e.preventDefault();
  window.addEventListener('beforeunload', segurar); return () => window.removeEventListener('beforeunload', segurar);
 }, [sujo]);
 if (!administrador) return null;
 if (!t) return erro ? <div className="administracao-aviso" role="alert"><p>{erro}</p><button type="button" className="button button-subtle" onClick={() => setVersao(v => v + 1)}>Tentar de novo</button></div> : <div className="se-fantasma" aria-busy="true" aria-label="Abrindo o editor"/>;
 const { s, base } = t, problemas = problemasDoSite(s);
 const mudar = (parte: Partial<SiteConfig>) => { setErro(''); setT(a => a && { ...a, s: { ...a.s, ...parte } }); };
 const descartar = async () => { if (await confirmar({ titulo: 'Descartar as mudanças?', texto: 'O que você editou e não salvou se perde.', acao: 'Descartar', perigo: true })) { setErro(''); setConflito(false); setT(null); } };
 const restaurar = async (alvo: Secao | 'tudo') => {
  const nome = alvo === 'tudo' ? 'o site inteiro' : `“${SECOES[alvo]}”`;
  if (!await confirmar({ titulo: `Voltar ${nome} ao padrão?`, texto: 'Você ainda confere antes de salvar.', acao: 'Restaurar', perigo: true })) return;
  const padrao = structuredClone(SITE_PADRAO), chaves = alvo === 'tudo' ? Object.values(DA_SECAO).flat() : DA_SECAO[alvo], partes = Object.fromEntries(chaves.map(k => [k, padrao[k]])) as Partial<SiteConfig>;
  if (partes.novidades) partes.novidades.versao = base.novidades.versao;
  mudar(partes);
 };
 const salvar = async () => {
  if (problemas.length) { setSecao(problemas[0].secao); setErro(problemas[0].texto); return; }
  if (s.manutencao.ligada && !base.manutencao.ligada && !await confirmar({ titulo: 'Fechar o site agora?', texto: 'Só a equipe continua entrando. Os outros veem a sua mensagem.', acao: 'Fechar o site', perigo: true })) return;
  const desligados = (Object.keys(RECURSOS) as Recurso[]).filter(r => base.recursos[r] && !s.recursos[r]).map(r => RECURSOS[r][0]);
  if (desligados.length && !await confirmar({ titulo: 'Desligar para todos?', texto: `${desligados.join(', ')}: some do site até você ligar de novo. Nada é apagado.`, acao: 'Desligar', perigo: true })) return;
  setSalvando(true); setErro('');
  try {
   const r = await fetch('/api/yokira', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'site-salvar', site: s, base: base.atualizadoEm, repetirNovidades: t.repetir }) });
   const d = await r.json() as { site: SiteConfig; erro?: string };
   if (!r.ok) { setConflito(r.status === 409); throw new Error(d.erro || 'Não foi possível salvar.'); }
   setT({ base: d.site, s: structuredClone(d.site), repetir: false, ultima: null }); setConflito(false);
   window.dispatchEvent(new CustomEvent('yokira:site', { detail: d.site })); notificar('Site atualizado para todos.');
  } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); } finally { setSalvando(false); }
 };
 const abas = s.novidades.abas, mudarAba = (i: number, parte: Partial<(typeof abas)[number]>) => mudar({ novidades: { ...s.novidades, abas: abas.map((a, j) => j === i ? { ...a, ...parte } : a) } });
 const links = s.rodape.links, mudarLinks = (l: typeof links) => mudar({ rodape: { ...s.rodape, links: l } });
 const ocultar = (b: Bloco | Parte) => mudar({ inicio: { ...s.inicio, ocultos: s.inicio.ocultos.includes(b) ? s.inicio.ocultos.filter(x => x !== b) : [...s.inicio.ocultos, b] } });
 const doLugar = s.menus[menu], mudarMenu = (l: string[]) => mudar({ menus: { ...s.menus, [menu]: l } }), cheio = doLugar.length >= MENUS[menu][1];
 const estadoDa = (p: string) => { const x = situacaoDaPagina(s, p); return x === 'oculta' ? 'escondida' : x === 'desligada' ? 'desligada' : ''; };
 return <div className="se">
  <div className="se-topo"><nav className="segmentos se-secoes" aria-label="Partes do site">{(Object.keys(SECOES) as Secao[]).map(k => <button type="button" key={k} aria-current={secao === k ? 'true' : undefined} onClick={() => setSecao(k)}>{SECOES[k]}{problemas.some(p => p.secao === k) && <i aria-label="precisa de ajuste"/>}</button>)}</nav>
   <details className="admin-menu"><summary aria-label="Restaurar padrão" title="Restaurar padrão"><RotateCcw size={17}/></summary><div><button type="button" className="button button-subtle" onClick={() => void restaurar(secao)}>Restaurar “{SECOES[secao]}”</button><button type="button" className="button button-subtle" onClick={() => void restaurar('tudo')}>Restaurar tudo</button></div></details></div>
  <div className="se-corpo" data-larga={secao === 'novidades' || undefined}><div className="se-form" key={secao}>
   {secao === 'geral' && <>
    <Bloquinho titulo="Identidade"><Campo rotulo="Nome do site" valor={s.nome} mudar={nome => mudar({ nome })} max={LIMITES.nome}/><Campo rotulo="Descrição" valor={s.descricao} mudar={descricao => mudar({ descricao })} max={LIMITES.descricao} linhas={3}/></Bloquinho>
    <Bloquinho titulo="Cor de destaque"><div className="se-cores" role="group" aria-label="Cor de destaque">{Object.entries(CORES).map(([id, c]) => <button type="button" key={id} aria-pressed={s.cor === id} style={{ '--c': c.escuro, '--d': c.claro } as CSSProperties} onClick={() => mudar({ cor: id })}><i>{s.cor === id && <Check size={18}/>}</i>{c.nome}</button>)}</div></Bloquinho>
    <Bloquinho titulo="Primeira visita"><div className="se-dupla"><label className="se-campo"><span>Tema</span><Seletor value={s.tema} onChange={e => mudar({ tema: e.target.value as SiteConfig['tema'] })}><option value="escuro">Escuro</option><option value="claro">Claro</option></Seletor></label><label className="se-campo"><span>Idioma</span><Seletor value={s.idioma} onChange={e => mudar({ idioma: e.target.value as Idioma })}>{Object.entries(IDIOMAS).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</Seletor></label></div><p className="se-nota">Quem já escolheu continua com a própria escolha.</p></Bloquinho>
    <Bloquinho titulo="Google e contato"><p className="se-nota">Cole a “Tag HTML” que o Search Console mostra. Só o código fica guardado.</p><div className="se-dupla"><Campo rotulo="Google Search Console" valor={s.buscadores.google} mudar={v => mudar({ buscadores: { ...s.buscadores, google: codigoDaTag(v) } })} max={300}/><Campo rotulo="Bing Webmaster" valor={s.buscadores.bing} mudar={v => mudar({ buscadores: { ...s.buscadores, bing: codigoDaTag(v) } })} max={300}/></div><Campo rotulo="E-mail público de contato" tipo="email" valor={s.buscadores.contato} mudar={contato => mudar({ buscadores: { ...s.buscadores, contato } })} max={120}/></Bloquinho>
    <Bloquinho titulo="Propaganda"><div className="se-chips" role="group" aria-label="Páginas com propaganda">{PAGINAS_COM_ANUNCIO.map(p => { const sim = s.anuncios.paginas.includes(p); return <button type="button" key={p} aria-pressed={sim} onClick={() => mudar({ anuncios: { ...s.anuncios, paginas: sim ? s.anuncios.paginas.filter(x => x !== p) : [...s.anuncios.paginas, p] } })}>{sim && <Check size={15}/>}{LUGARES_ANUNCIO[p]}</button>; })}</div><p className="se-nota">Pode colar o código inteiro do AdSense: fica só o número.</p><Campo rotulo="Código do editor" dica="ca-pub-…" valor={s.anuncios.cliente} mudar={v => mudar({ anuncios: { ...s.anuncios, cliente: editorAdsense(v) || v } })} max={400}/><div className="se-dupla"><Campo rotulo="Bloco do fim da página" valor={s.anuncios.bloco} mudar={v => mudar({ anuncios: { ...s.anuncios, bloco: numeroDoBloco(v) || v } })} max={900}/><Campo rotulo="Bloco do meio da página" valor={s.anuncios.meio} mudar={v => mudar({ anuncios: { ...s.anuncios, meio: numeroDoBloco(v) || v } })} max={900}/></div><Chave nome="Pedir para desligar o AdBlock" ligada={s.anuncios.pedirAdblock} mudar={pedirAdblock => mudar({ anuncios: { ...s.anuncios, pedirAdblock } })}/></Bloquinho>
    <Bloquinho titulo="Planos e lojas"><div className="se-dupla"><Campo rotulo="Chave Pix" dica="Aleatória ou e-mail" valor={s.apoio.pix} mudar={pix => mudar({ apoio: { ...s.apoio, pix } })} max={120}/><Campo rotulo="Nome de quem recebe" dica="Como está no banco" valor={s.apoio.pixNome || ''} mudar={pixNome => mudar({ apoio: { ...s.apoio, pixNome } })} max={25}/></div><div className="se-dupla"><Campo rotulo="Cidade de quem recebe" dica="São Paulo" valor={s.apoio.pixCidade || ''} mudar={pixCidade => mudar({ apoio: { ...s.apoio, pixCidade } })} max={15}/><Campo rotulo="Preço do Yokira" dica="R$ 14,90 por mês" valor={s.apoio.yokiraPreco} mudar={yokiraPreco => mudar({ apoio: { ...s.apoio, yokiraPreco } })} max={24}/></div><div className="se-dupla"><Campo rotulo="Link do Yokira" tipo="url" dica="https://" valor={s.apoio.yokiraLink} mudar={yokiraLink => mudar({ apoio: { ...s.apoio, yokiraLink } })} max={LIMITES.url}/><Campo rotulo="Preço do Apoiador" dica="R$ 5 por mês" valor={s.apoio.preco} mudar={preco => mudar({ apoio: { ...s.apoio, preco } })} max={24}/></div><Campo rotulo="Link do Apoiador" tipo="url" dica="https://" valor={s.apoio.link} mudar={link => mudar({ apoio: { ...s.apoio, link } })} max={LIMITES.url}/>
     {s.apoio.lojas.map((l, i) => <div className="se-link" key={i}><Campo rotulo="Loja" valor={l.nome} mudar={nome => mudar({ apoio: { ...s.apoio, lojas: s.apoio.lojas.map((x, j) => j === i ? { ...x, nome } : x) } })} max={LIMITES.rotulo}/><Campo rotulo="Endereço" tipo="url" dica="https://" valor={l.url} mudar={url => mudar({ apoio: { ...s.apoio, lojas: s.apoio.lojas.map((x, j) => j === i ? { ...x, url } : x) } })} max={LIMITES.url}/><button type="button" aria-label={`Apagar loja ${l.nome || i + 1}`} onClick={() => mudar({ apoio: { ...s.apoio, lojas: s.apoio.lojas.filter((_, j) => j !== i) } })}><Trash2 size={17}/></button></div>)}
     {s.apoio.lojas.length < MAX_LOJAS && <div className="se-chips se-somar">{[...MODELOS_LOJA.filter(m => !s.apoio.lojas.some(l => l.nome === m.nome)), { nome: 'Outra loja', url: 'https://', dica: '' }].map(m => <button type="button" key={m.nome} title={m.dica} onClick={() => mudar({ apoio: { ...s.apoio, lojas: [...s.apoio.lojas, { nome: m.nome === 'Outra loja' ? '' : m.nome, url: m.url }] } })}><Plus size={15}/>{m.nome}</button>)}</div>}<p className="se-nota">As lojas aparecem na página de cada anime. {'{anime}'} vira o nome dele.</p></Bloquinho>
   </>}
   {secao === 'inicio' && <>
    <Bloquinho titulo="Capa"><Campo rotulo="Título" valor={s.capa.titulo} mudar={titulo => mudar({ capa: { ...s.capa, titulo } })} max={LIMITES.capaTitulo} dica="Acervo de animes"/><Campo rotulo="Texto" valor={s.capa.texto} mudar={texto => mudar({ capa: { ...s.capa, texto } })} max={LIMITES.capaTexto} dica="{total} títulos disponíveis para explorar"/>
     <div className="se-dupla"><Campo rotulo="Botão" valor={s.capa.botao} mudar={botao => mudar({ capa: { ...s.capa, botao } })} max={LIMITES.capaBotao} dica="Explorar acervo"/><label className="se-campo"><span>O botão abre</span><Seletor value={s.capa.destino} onChange={e => mudar({ capa: { ...s.capa, destino: e.target.value } })}>{Object.entries(PAGINAS).filter(([id]) => id !== 'inicio').map(([id, p]) => <option key={id} value={id}>{p.nome}</option>)}</Seletor></label></div><p className="se-nota">Em branco, vale o texto original, traduzido. {'{total}'} vira o número de títulos.</p></Bloquinho>
    <Bloquinho titulo="Seções"><ol className="se-ordem">{s.inicio.ordem.map((b, i) => { const some = s.inicio.ocultos.includes(b); return <li key={b} data-oculto={some}><div><b>{i + 1}</b><span>{BLOCOS[b]}</span><Setas nome={BLOCOS[b]} i={i} total={s.inicio.ordem.length} mudar={para => mudar({ inicio: { ...s.inicio, ordem: mover(s.inicio.ordem, i, para) } })}/><button type="button" aria-pressed={!some} aria-label={`Mostrar ${BLOCOS[b]}`} onClick={() => ocultar(b)}>{some ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div>
     {!some && Object.entries(PARTES).some(([, [, de]]) => de === b) && <div className="se-chips">{(Object.entries(PARTES) as [Parte, readonly [string, string]][]).filter(([, [, de]]) => de === b).map(([id, [nome]]) => { const sim = !s.inicio.ocultos.includes(id); return <button type="button" key={id} aria-pressed={sim} onClick={() => ocultar(id)}>{sim ? <Eye size={15}/> : <EyeOff size={15}/>}{nome}</button>; })}</div>}</li>; })}</ol></Bloquinho>
   </>}
   {secao === 'paginas' && <>
    <Bloquinho titulo="Menus"><nav className="segmentos" aria-label="Qual menu">{(Object.keys(MENUS) as Menu[]).map(m => <button type="button" key={m} aria-pressed={menu === m} onClick={() => setMenu(m)}>{MENUS[m][0]}</button>)}</nav>
     <ol className="se-ordem">{doLugar.map((p, i) => <li key={p} data-oculto={!!estadoDa(p)}><div><b>{i + 1}</b><span>{PAGINAS[p].nome}{estadoDa(p) && <small>{estadoDa(p)}</small>}</span><Setas nome={PAGINAS[p].nome} i={i} total={doLugar.length} mudar={para => mudarMenu(mover(doLugar, i, para))}/>{obrigatoria(menu, p) ? <em title="Sempre aparece"><Lock size={15} aria-label="Sempre aparece"/></em> : <button type="button" aria-label={`Tirar ${PAGINAS[p].nome} deste menu`} onClick={() => mudarMenu(doLugar.filter(x => x !== p))}><X size={17}/></button>}</div></li>)}</ol>
     <div className="se-chips se-somar">{Object.keys(PAGINAS).filter(p => !doLugar.includes(p)).map(p => <button type="button" key={p} disabled={cheio} aria-label={`Pôr ${PAGINAS[p].nome} neste menu`} onClick={() => mudarMenu([...doLugar, p])}><Plus size={15}/>{PAGINAS[p].nome}</button>)}</div>{cheio && <p className="se-nota">Este menu está cheio.</p>}</Bloquinho>
    <Bloquinho titulo="Quem pode abrir"><p className="se-nota">Página escondida sai de todos os menus e só a equipe abre.</p><div className="se-chips">{Object.keys(PAGINAS).filter(p => !FIXAS.includes(p)).map(p => { const some = s.ocultas.includes(p); return <button type="button" key={p} aria-pressed={!some} onClick={() => mudar({ ocultas: some ? s.ocultas.filter(x => x !== p) : [...s.ocultas, p] })}>{some ? <EyeOff size={15}/> : <Eye size={15}/>}{PAGINAS[p].nome}</button>; })}</div></Bloquinho>
   </>}
   {secao === 'novidades' && <>
    <Bloquinho titulo="Janela de novidades"><Chave nome="Mostrar a janela" ligada={s.novidades.ligada} mudar={ligada => mudar({ novidades: { ...s.novidades, ligada } })}/><Chave nome="Mostrar de novo para todos" ajuda="Vale quando você salvar" ligada={t.repetir} mudar={repetir => setT({ ...t, repetir })}/><button type="button" className="button button-subtle" disabled={problemas.some(p => p.secao === 'novidades')} onClick={() => setJanela(true)}><Eye size={16}/>Ver a janela</button></Bloquinho>
    {abas.map((a, i) => <section className="geral-bloco se-bloco se-aba" key={a.id}><header><h2>{a.aba || `Aba ${i + 1}`}</h2><Setas nome={a.aba || `aba ${i + 1}`} i={i} total={abas.length} mudar={para => mudar({ novidades: { ...s.novidades, abas: mover(abas, i, para) } })}/><button type="button" aria-label={`Apagar ${a.aba || `aba ${i + 1}`}`} disabled={abas.length === 1} onClick={async () => { if (await confirmar({ titulo: `Apagar “${a.aba || `Aba ${i + 1}`}”?`, acao: 'Apagar', perigo: true })) mudar({ novidades: { ...s.novidades, abas: abas.filter(x => x !== a) } }); }}><Trash2 size={17}/></button></header>
     <EscolhaImagem valor={a.imagem} catalogo={catalogo} mudar={(imagem, alt) => mudarAba(i, { imagem, alt })}/><div className="se-dupla"><Campo rotulo="Nome da aba" valor={a.aba} mudar={aba => mudarAba(i, { aba })} max={LIMITES.aba}/><Campo rotulo="Título" valor={a.titulo} mudar={titulo => mudarAba(i, { titulo })} max={LIMITES.abaTitulo}/></div><Campo rotulo="Texto" valor={a.texto} mudar={texto => mudarAba(i, { texto })} max={LIMITES.abaTexto} linhas={3}/>
     <details className="se-extra" open={!!a.extra || undefined}><summary>Só quando houver propaganda</summary><Campo rotulo="Texto a mais" valor={a.extra} mudar={extra => mudarAba(i, { extra })} max={LIMITES.abaTexto} linhas={3}/></details></section>)}
    {abas.length < LIMITES.abas && <button type="button" className="se-novo" onClick={() => mudar({ novidades: { ...s.novidades, abas: [...abas, { id: `aba-${crypto.randomUUID().slice(0, 8)}`, aba: '', titulo: '', texto: '', extra: '', imagem: catalogo[0]?.capa || '/arte/frieren.webp', alt: catalogo[0]?.nome || '' }] } })}><Plus size={18}/>Nova aba</button>}
   </>}
   {secao === 'rodape' && <>
    <Bloquinho titulo="Texto"><Campo rotulo="Aparece embaixo da marca" valor={s.rodape.texto} mudar={texto => mudar({ rodape: { ...s.rodape, texto } })} max={LIMITES.rodape} linhas={3}/></Bloquinho>
    <Bloquinho titulo="Links">{links.map((l, i) => <div className="se-link" key={i}><Campo rotulo="Nome" valor={l.rotulo} mudar={rotulo => mudarLinks(links.map((x, j) => j === i ? { ...x, rotulo } : x))} max={LIMITES.rotulo}/><Campo rotulo="Endereço" tipo="url" dica="https://" valor={l.url} mudar={url => mudarLinks(links.map((x, j) => j === i ? { ...x, url } : x))} max={LIMITES.url}/><button type="button" aria-label={`Apagar link ${l.rotulo || i + 1}`} onClick={() => mudarLinks(links.filter((_, j) => j !== i))}><Trash2 size={17}/></button></div>)}
     {links.length < LIMITES.links && <button type="button" className="se-novo" onClick={() => mudarLinks([...links, { rotulo: '', url: 'https://' }])}><Plus size={18}/>Novo link</button>}</Bloquinho>
   </>}
   {secao === 'acesso' && <>
    <Bloquinho titulo="Entrada"><Chave nome="Aceitar novos cadastros" ajuda="Quem já tem conta entra sempre" ligada={s.cadastro.aberto} mudar={aberto => mudar({ cadastro: { aberto } })}/></Bloquinho>
    <Bloquinho titulo="Recursos">{(Object.keys(RECURSOS) as Recurso[]).map(r => <Chave key={r} nome={RECURSOS[r][0]} ajuda={RECURSOS[r][1]} ligada={s.recursos[r]} mudar={v => mudar({ recursos: { ...s.recursos, [r]: v } })}/>)}</Bloquinho>
    <Bloquinho titulo="Manutenção"><Chave nome="Fechar o site" ajuda="Só a equipe continua entrando" ligada={s.manutencao.ligada} mudar={ligada => mudar({ manutencao: { ...s.manutencao, ligada } })}/><Campo rotulo="Mensagem" valor={s.manutencao.mensagem} mudar={mensagem => mudar({ manutencao: { ...s.manutencao, mensagem } })} max={LIMITES.mensagem} linhas={2}/></Bloquinho>
   </>}
   {t.ultima && <p className="se-nota">Última mudança: {t.ultima.nome}, {new Date(t.ultima.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}. {t.ultima.motivo}</p>}
  </div>
  {secao !== 'novidades' && <aside className="se-previa" aria-label="Prévia">{secao === 'acesso' ? <Manutencao previa logado={false} nome={s.nome} mensagem={s.manutencao.mensagem || '…'}/> : <Miniatura s={s} total={catalogo.length} secao={secao} capa={catalogo[0]?.capa}/>}</aside>}</div>
  {(sujo || erro) && <div className="se-barra" role="region" aria-label="Mudanças">{erro ? <p role="alert">{erro}</p> : <p>Mudanças não salvas</p>}{conflito ? <button type="button" className="button button-subtle" onClick={() => void descartar()}>Abrir o atual</button> : <button type="button" className="button button-subtle" disabled={salvando} onClick={() => void descartar()}>Descartar</button>}<button type="button" className="button button-primary" disabled={salvando || conflito || !sujo} onClick={() => void salvar()}><Save size={16}/>{salvando ? 'Salvando…' : 'Salvar'}</button></div>}
  {janela && <JanelaNovidades temAnuncios abas={abas} depois={() => setJanela(false)} entendido={() => setJanela(false)}/>}
 </div>;
}

/** O site em miniatura, já com o que está sendo editado. */
function Miniatura({ s, total, secao, capa }: { s: SiteConfig; total: number; secao: Secao; capa?: string }) {
 const [claro, setClaro] = useState(s.tema === 'claro'), mostra = (b: Bloco | Parte) => !s.inicio.ocultos.includes(b), cor = CORES[s.cor] || CORES.azul, nome = p2(s.nome);
 return <div className="se-mini" data-claro={claro} data-foco={secao} style={{ '--c': claro ? cor.claro : cor.escuro } as CSSProperties}>
  <header><b>{nome}</b><button type="button" aria-label={claro ? 'Ver no tema escuro' : 'Ver no tema claro'} onClick={() => setClaro(v => !v)}>{claro ? <Moon size={15}/> : <Sun size={15}/>}</button></header>
  <nav>{doMenu(s, 'principal').map((p, i) => <span key={p} data-ativo={i === 0}>{PAGINAS[p].nome}</span>)}<span>Mais</span></nav>
  <div className="se-mini-corpo">{s.inicio.ordem.filter(mostra).map(b => b === 'capa' ? <section key={b} className="se-mini-capa" style={capa ? { '--img': `url(${JSON.stringify(capa)})` } as CSSProperties : undefined}><small>{nome}</small><strong>{s.capa.titulo || 'Acervo de animes'}</strong><p>{(s.capa.texto || '{total} títulos disponíveis para explorar').replaceAll('{total}', String(total))}</p><i>{s.capa.botao || 'Explorar acervo'}</i></section>
   : b === 'jogos' && situacaoDaPagina(s, 'jogos') !== 'aberta' ? null : <section key={b} className="se-mini-bloco" data-bloco={b}><small>{BLOCOS[b]}</small><div>{Array.from({ length: b === 'banner' ? 1 : b === 'colunas' ? 2 : 4 }, (_, i) => <i key={i}/>)}</div></section>)}</div>
  <footer><b>{nome}</b>{s.rodape.texto && <p>{s.rodape.texto}</p>}<div>{doMenu(s, 'explorar').slice(0, 5).map(p => <span key={p}>{PAGINAS[p].nome}</span>)}{s.rodape.links.filter(l => l.rotulo).map((l, i) => <span key={l.url + i}>{l.rotulo} ↗</span>)}</div></footer>
 </div>;
}
const p2 = (nome: string) => nome.toLocaleUpperCase('pt-BR');
