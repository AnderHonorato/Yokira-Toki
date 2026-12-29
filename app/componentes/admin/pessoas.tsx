'use client';
import { Seletor } from '../seletor';
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowLeft, Ban, CircleUserRound, Eraser, HeartHandshake, LogOut, MessageSquareWarning, MessagesSquare, MicOff, MoreHorizontal, PenLine, Search, ShieldCheck, Trash2, Undo2, UserRoundSearch, VolumeX, X, type LucideIcon, KeyRound } from 'lucide-react';
import { NOMES_PLANO, type Plano } from '@/lib/planos';
import { haQuanto } from '@/lib/comunidade';
import { confirmar } from '@/lib/confirmar';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import type { Mensagem } from '@/lib/servidor/conversas';
import { AvatarComunidade } from '../cartao-perfil';
import { EmblemaNivel } from '../emblema-nivel';
import type { PropsAdmin } from './tipos';
import { AREAS, type AreaEquipe } from '@/lib/areas-equipe';
import { lerReais } from './caixa';
import './pessoas.css';

export const PAPEIS: Record<string, string> = { membro: 'Membro', editor: 'Editor', moderador: 'Moderador', administrador: 'Administrador' };
export type AlvoAcao = { id: string; nome: string; papel: string; plano?: Plano };
export type TipoAcao = 'advertir' | 'suspender' | 'silenciar' | 'nome' | 'papel' | 'apoio';
/** A mesma regra do servidor, para não oferecer um botão que seria recusado. */
export const podeSobre = (alvo: AlvoAcao, eu: { id: string }, administrador: boolean) => alvo.id !== eu.id && (administrador || alvo.papel === 'membro' || alvo.papel === 'editor');
const PAPEIS_ESCOLHA: [string, string, string][] = [['membro', 'Membro', 'Usa o site, sem acesso à equipe.'], ['editor', 'Editor', 'Escreve editoriais na comunidade.'], ['editor-videos', 'Editor de vídeos', 'Mexe só em animes e vídeos. Não vê pessoas nem pagamentos.'], ['moderador', 'Moderador', 'Cuida das áreas marcadas abaixo.'], ['administrador', 'Administrador', 'Muda tudo, inclusive a equipe e o caixa.']];
const TODAS = Object.keys(AREAS) as AreaEquipe[];
const MOTIVOS = ['Ofensa a outra pessoa', 'Spoiler sem aviso', 'Propaganda ou spam', 'Conteúdo impróprio'];
const PRAZOS: [number, string][] = [[1, '1 dia'], [3, '3 dias'], [7, '7 dias'], [30, '30 dias'], [0, 'Sem prazo']];
const APOIOS: [number, string][] = [[7, '7 dias'], [30, '30 dias'], [90, '90 dias'], [365, '1 ano'], [0, 'Sem prazo'], [-1, 'Tirar plano']];
const SILENCIOS: [number, string][] = [[10, '10 min'], [60, '1 hora'], [1440, '1 dia'], [10080, '7 dias']];
const JANELAS: Record<TipoAcao, { titulo: (nome: string) => string; Icone: LucideIcon; acao: string; feito: string; motivo?: string }> = {
 advertir: { titulo: n => `Advertir ${n}`, Icone: MessageSquareWarning, acao: 'Enviar', feito: 'Advertência enviada!', motivo: 'O que aconteceu? A pessoa vai ler.' },
 suspender: { titulo: n => `Suspender ${n}`, Icone: Ban, acao: 'Suspender', feito: 'Conta suspensa.', motivo: 'Por quê? A pessoa vai ler.' },
 silenciar: { titulo: n => `Silenciar ${n}`, Icone: MicOff, acao: 'Silenciar', feito: 'Silenciada no chat.' },
 nome: { titulo: n => `Mudar o nome de ${n}`, Icone: PenLine, acao: 'Salvar', feito: 'Nome salvo!', motivo: 'Motivo (só a equipe vê)' },
 apoio: { titulo: n => `Plano de ${n}`, Icone: HeartHandshake, acao: 'Salvar', feito: 'Plano atualizado!' },
 papel: { titulo: n => `Papel de ${n}`, Icone: ShieldCheck, acao: 'Salvar', feito: 'Papel salvo!', motivo: 'Motivo (só a equipe vê)' },
};
/** Janela única das ações sobre uma pessoa. Usada na ficha e nas conversas. */
export function JanelaAcao({ tipo, alvo, notificar, aoFechar, aoConcluir }: { tipo: TipoAcao; alvo: AlvoAcao; notificar: (m: string) => void; aoFechar: () => void; aoConcluir: () => void }) {
 const janela = useRef<HTMLDialogElement>(null), id = useId(), j = JANELAS[tipo];
 const [plano, setPlano] = useState<Plano>(alvo.plano || 'yokira'), [motivo, setMotivo] = useState(''), [prazo, setPrazo] = useState(tipo === 'silenciar' ? 60 : tipo === 'apoio' ? 30 : 3), [nome, setNome] = useState(alvo.nome), [papel, setPapel] = useState(alvo.papel), [atual, setAtual] = useState<{ papel: string; areas: AreaEquipe[] }>({ papel: alvo.papel, areas: TODAS }), [areas, setAreas] = useState<AreaEquipe[]>(TODAS), [valor, setValor] = useState('');
 const [enviando, setEnviando] = useState(false), [erro, setErro] = useState('');
 useEffect(() => { const d = janela.current; if (d && !d.open) d.showModal(); }, []);
 useEffect(() => { if (tipo !== 'papel') return; const c = new AbortController(); void requisicaoSocial<{ papel: string; areas: AreaEquipe[] | null }>({ acao: 'equipe-pessoa', id: alvo.id }, undefined, c.signal).then(r => { const p = r.papel === 'editor' && r.areas?.includes('videos') ? 'editor-videos' : r.papel, a = r.areas && r.papel === 'moderador' ? r.areas : TODAS; setAtual({ papel: p, areas: a }); setPapel(p); setAreas(a); }).catch(() => {}); return () => c.abort(); }, [tipo, alvo.id]);
 const mudouEquipe = papel !== atual.papel || (papel === 'moderador' && areas.join() !== atual.areas.join()), recebido = lerReais(valor);
 const pronto = (!j.motivo || motivo.trim().length >= 3) && (tipo !== 'nome' || (nome.trim().length >= 2 && nome.trim() !== alvo.nome)) && (tipo !== 'papel' || (mudouEquipe && (papel !== 'moderador' || areas.length > 0))) && (tipo !== 'apoio' || !Number.isNaN(recebido));
 async function enviar(e: FormEvent) {
  e.preventDefault(); if (!pronto || enviando) return;
  if (tipo === 'papel' && papel === 'administrador' && !await confirmar({ titulo: `Tornar ${alvo.nome} administrador?`, texto: 'Vai poder mudar o site inteiro, a equipe e as contas.', acao: 'Promover', perigo: true, frase: 'PROMOVER' })) return;
  if (tipo === 'apoio' && prazo < 0 && !await confirmar({ titulo: `Tirar o plano de ${alvo.nome}?`, texto: 'As recompensas somem na hora e os dias que faltam se perdem. Para recusar só um pagamento, use “Pagamento não encontrado”.', acao: 'Tirar plano', perigo: true })) return;
  setEnviando(true); setErro('');
  const base = { usuarioId: alvo.id, motivo: motivo.trim() };
  const dados = { advertir: { acao: 'pessoa-advertir', ...base }, suspender: { acao: 'suspender-usuario', suspenso: true, dias: prazo || null, ...base }, silenciar: { acao: 'chat-comando', comando: 'silenciar', alvoId: alvo.id, minutos: prazo },
   apoio: { acao: 'pessoa-apoio', usuarioId: alvo.id, plano, dias: prazo < 0 ? null : prazo, valor: recebido }, nome: { acao: 'editar-usuario', nome: nome.trim(), ...base }, papel: { acao: 'equipe-definir', papel, areas, ...base } }[tipo];
  try { await requisicaoSocial(null, dados); notificar(j.feito); aoConcluir(); aoFechar(); }
  catch (f) { setErro(mensagemErro(f)); setEnviando(false); }
 }
 return <dialog ref={janela} className="ps-janela" data-tipo={tipo} aria-labelledby={id} onCancel={e => { e.preventDefault(); if (!enviando) aoFechar(); }} onClick={e => { if (e.target === janela.current && !enviando) aoFechar(); }}>
  <form onSubmit={e => void enviar(e)}>
   <header><j.Icone size={22} aria-hidden="true"/><h2 id={id}>{j.titulo(alvo.nome)}</h2><button type="button" aria-label="Fechar" disabled={enviando} onClick={aoFechar}><X size={19}/></button></header>
   {tipo === 'apoio' && <div className="ps-opcoes" role="group" aria-label="Plano">{(['yokira', 'apoio'] as const).map(p => <button type="button" key={p} aria-pressed={plano === p} onClick={() => setPlano(p)}>{NOMES_PLANO[p]}</button>)}</div>}
   {(tipo === 'suspender' || tipo === 'silenciar' || tipo === 'apoio') && <div className="ps-opcoes" role="group" aria-label="Por quanto tempo">{(tipo === 'suspender' ? PRAZOS : tipo === 'apoio' ? APOIOS : SILENCIOS).map(([v, r]) => <button type="button" key={v} aria-pressed={prazo === v} onClick={() => setPrazo(v)}>{r}</button>)}</div>}
   {tipo === 'papel' && <><div className="ps-opcoes" role="group" aria-label="Papel">{PAPEIS_ESCOLHA.map(([v, r]) => <button type="button" key={v} aria-pressed={papel === v} onClick={() => setPapel(v)}>{r}</button>)}</div><p className="ps-dica">{PAPEIS_ESCOLHA.find(([v]) => v === papel)?.[2]}</p>
    {papel === 'moderador' && <div className="ps-opcoes ps-areas" role="group" aria-label="Áreas">{TODAS.map(a => <button type="button" key={a} aria-pressed={areas.includes(a)} onClick={() => setAreas(l => TODAS.filter(x => x === a ? !l.includes(a) : l.includes(x)))}>{AREAS[a]}</button>)}</div>}</>}
   {tipo === 'apoio' && prazo >= 0 && <label>Valor recebido (opcional)<input inputMode="decimal" value={valor} maxLength={14} placeholder="14,90" aria-invalid={Number.isNaN(recebido)} onChange={e => setValor(e.target.value)}/></label>}
   {tipo === 'nome' && <label>Nome novo<input value={nome} maxLength={60} autoFocus onChange={e => setNome(e.target.value)}/></label>}
   {j.motivo && <label>{j.motivo}<textarea value={motivo} rows={3} maxLength={500} onChange={e => setMotivo(e.target.value)}/></label>}
   {(tipo === 'advertir' || tipo === 'suspender') && <div className="ps-sugestoes" role="group" aria-label="Motivos prontos">{MOTIVOS.map(m => <button type="button" key={m} onClick={() => setMotivo(m)}>{m}</button>)}</div>}
   {erro && <p className="ps-erro" role="alert">{erro}</p>}
   <button className="button button-primary" disabled={!pronto || enviando}>{enviando ? 'Enviando…' : j.acao}</button>
  </form>
 </dialog>;
}

type Resumo = { id: string; nome: string; handle: string; avatar: string; papel: string; suspenso: boolean; nivel: number; criadoEm: number; visita: string | null; advertencias: number; avisouApoio: boolean };
type Registro = { id: string; motivo: string; criadoEm: number; autor: string | null };
type Ficha = {
 pessoa: Omit<Resumo, 'advertencias' | 'avisouApoio'> & { xp: number; bio: string; silencio: number | null }; suspensao: { ate: number; motivo: string; criadoEm: number } | null; numeros: Record<string, number>; pode: boolean; apoio: { depois: number; ate: number | null; avisouEm: number | null; plano: Plano; avisouPlano: Plano | null; vale: number } | null;
 denuncias: { id: string; lugar: string; alvoId: string; motivo: string; resolvida: boolean; criadoEm: number; trecho: string }[]; advertencias: (Registro & { lidaEm: number | null })[];
 notas: { id: string; corpo: string; criadoEm: number; autorId: string; autor: string | null }[]; historico: (Registro & { acao: string })[]; recentes: Mensagem[]; conta: { email: string; sessoes: number; entradas: string[] } | null;
};
const FILTROS = [['todas', 'Todas'], ['equipe', 'Equipe'], ['novas', 'Novas'], ['denuncia', 'Com denúncia'], ['advertencia', 'Advertidas'], ['suspensas', 'Suspensas'], ['apoio', 'Planos']];
const ORDENS = [['recentes', 'Mais novas'], ['visita', 'Última visita'], ['nivel', 'Maior nível'], ['nome', 'Nome']];
const NUMEROS = [['chat', 'no chat'], ['publicacoes', 'tópicos'], ['respostas', 'respostas'], ['comentarios', 'comentários'], ['recados', 'recados'], ['clubes', 'em clubes'], ['episodios', 'episódios'], ['amigos', 'amigos']];
const ACOES: Record<string, string> = { 'suspender-usuario': 'Suspensão', 'alterar-papel': 'Papel', 'editar-usuario': 'Nome', advertir: 'Advertência', anotar: 'Nota interna', 'apagar-nota': 'Nota interna', 'apagar-mensagem': 'Mensagem apagada', 'restaurar-mensagem': 'Mensagem de volta',
 'apagar-escritos': 'Tudo apagado', 'encerrar-sessoes': 'Sessões', 'silenciar-chat': 'Silêncio no chat', 'liberar-chat': 'Voz devolvida', 'apagar-chat-pessoa': 'Chat apagado', 'administrador-configurado': 'Administrador' };
const LUGAR: Record<string, string> = { chat: 'Chat', sala: 'Sala', clube: 'Clube', episodio: 'Episódio', mural: 'Mural', publicacao: 'Fórum', resposta: 'Fórum' };
const dia = (em: number) => new Date(em).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
const momento = (em: number) => new Date(em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
/** O dia da visita vem como AAAA-MM-DD, já no horário de Brasília. */
const visita = (d: string | null) => d ? d.split('-').reverse().slice(0, 2).join('/') : 'nunca';

export default function Pessoas({ usuario, administrador, notificar, navegar, abrir, alvo }: PropsAdmin) {
 const [busca, setBusca] = useState(''), [termo, setTermo] = useState(''), [filtro, setFiltro] = useState('todas'), [ordem, setOrdem] = useState('recentes'), [versao, setVersao] = useState(0);
 const [aberta, setAberta] = useState(alvo), chave = JSON.stringify([termo, filtro, ordem]), pedido = `${chave}:${versao}`;
 const [lista, setLista] = useState<{ pedido: string; chave: string; itens: Resumo[]; pagina: number; mais: boolean; erro: string }>({ pedido: '', chave: '', itens: [], pagina: 0, mais: false, erro: '' });
 useEffect(() => { const t = setTimeout(() => setTermo(busca.trim()), 350); return () => clearTimeout(t); }, [busca]);
 useEffect(() => {
  const c = new AbortController(), [b, f, o] = JSON.parse(chave) as string[];
  void requisicaoSocial<{ pessoas: Resumo[]; mais: boolean }>({ acao: 'pessoas', busca: b, filtro: f, ordem: o }, undefined, c.signal)
   .then(r => setLista({ pedido, chave, itens: r.pessoas, pagina: 0, mais: r.mais, erro: '' })).catch(e => { if (!c.signal.aborted) setLista({ pedido, chave, itens: [], pagina: 0, mais: false, erro: mensagemErro(e) }); });
  return () => c.abort();
 }, [chave, pedido]);
 async function verMais() {
  const pagina = lista.pagina + 1;
  try {
   const r = await requisicaoSocial<{ pessoas: Resumo[]; mais: boolean }>({ acao: 'pessoas', busca: termo, filtro, ordem, pagina: String(pagina) });
   setLista(l => { if (l.pedido !== pedido || l.pagina >= pagina) return l; const ja = new Set(l.itens.map(p => p.id)); return { ...l, itens: [...l.itens, ...r.pessoas.filter(p => !ja.has(p.id))], pagina, mais: r.mais }; });
  } catch (e) { notificar(mensagemErro(e)); }
 }
 function mostrar(id: string) {
  setAberta(id); const q = new URLSearchParams({ p: 'admin', s: 'usuarios' }); if (id) q.set('alvo', id); window.history.replaceState({}, '', '/?' + q);
 }
 const atualizar = useCallback(() => setVersao(v => v + 1), []), trocando = lista.chave !== chave;
 return <div className="ps" data-aberta={!!aberta}>
  <section className="ps-coluna" aria-label="Pessoas">
   <div className="ps-topo"><label className="ps-busca"><Search size={17} aria-hidden="true"/><span className="sr-only">Buscar pessoa</span><input type="search" value={busca} maxLength={80} placeholder="Nome ou @" onChange={e => setBusca(e.target.value)}/></label>
    <label className="ps-ordem"><span className="sr-only">Ordenar</span><Seletor value={ordem} onChange={e => setOrdem(e.target.value)}>{ORDENS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}</Seletor></label></div>
   <div className="ps-filtros" role="group" aria-label="Filtrar">{FILTROS.map(([v, r]) => <button type="button" key={v} aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{r}</button>)}</div>
   {lista.erro ? <div className="ps-vazio" role="alert"><p>{lista.erro}</p><button type="button" className="button button-subtle" onClick={atualizar}>Tentar de novo</button></div>
    : trocando && !lista.itens.length ? <div className="ps-lista" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <i key={i} className="ps-fantasma"/>)}</div>
    : !lista.itens.length ? <div className="ps-vazio"><UserRoundSearch size={34} aria-hidden="true"/><p>Ninguém por aqui.</p></div>
    : <ul className="ps-lista" data-trocando={trocando}>{lista.itens.map((p, i) => <li key={p.id} style={{ '--i': i % 40 } as CSSProperties}><button type="button" className="ps-cartao" aria-current={aberta === p.id || undefined} onClick={() => mostrar(p.id)}>
     <AvatarComunidade nome={p.nome} avatar={p.avatar} pequeno/><span className="ps-quem"><b>{p.nome}</b><small>Nível {p.nivel} · visita {visita(p.visita)}</small></span>
     <span className="ps-marcas">{p.papel !== 'membro' && <em data-tom="equipe">{PAPEIS[p.papel]}</em>}{p.suspenso && <em data-tom="ruim">Suspensa</em>}{p.avisouApoio && <em data-tom="alerta">Diz que pagou</em>}{p.advertencias > 0 && <em data-tom="alerta" title="Advertências"><MessageSquareWarning size={12} aria-hidden="true"/>{p.advertencias}<span className="sr-only"> advertências</span></em>}</span></button></li>)}</ul>}
   {lista.mais && !trocando && <button type="button" className="button button-subtle ps-mais" onClick={() => void verMais()}>Ver mais</button>}
  </section>
  {aberta && <FichaPessoa key={aberta} id={aberta} {...{ usuario, administrador, notificar, navegar, abrir }} aoVoltar={() => mostrar('')} aoMudar={atualizar}/>}
 </div>;
}

type Aba = 'mensagens' | 'denuncias' | 'advertencias' | 'notas' | 'historico';
function FichaPessoa({ id, usuario, administrador, notificar, navegar, abrir, aoVoltar, aoMudar }: Pick<PropsAdmin, 'usuario' | 'administrador' | 'notificar' | 'navegar' | 'abrir'> & { id: string; aoVoltar: () => void; aoMudar: () => void }) {
 const [ficha, setFicha] = useState<Ficha | null>(null), [erro, setErro] = useState(''), [versao, setVersao] = useState(0), [aba, setAba] = useState<Aba>('mensagens'), [janela, setJanela] = useState<TipoAcao | null>(null), [ocupado, setOcupado] = useState(false);
 const voltar = useRef<HTMLButtonElement>(null), [linkNovo, setLinkNovo] = useState('');
 useEffect(() => { voltar.current?.focus({ preventScroll: true }); }, []);
 useEffect(() => {
  const c = new AbortController();
  void requisicaoSocial<Ficha>({ acao: 'pessoa', id }, undefined, c.signal).then(r => { setFicha(r); setErro(''); }).catch(e => { if (!c.signal.aborted) setErro(mensagemErro(e)); });
  return () => c.abort();
 }, [id, versao]);
 const mudou = () => { setVersao(v => v + 1); aoMudar(); };
 async function agir(dados: Record<string, unknown>, feito: string | ((r: Record<string, unknown>) => string)) {
  if (ocupado) return false;
  setOcupado(true);
  try { const r = await requisicaoSocial<Record<string, unknown>>(null, dados); notificar(typeof feito === 'string' ? feito : feito(r)); mudou(); return true; }
  catch (e) { notificar(mensagemErro(e)); return false; } finally { setOcupado(false); }
 }
 const topo = <button ref={voltar} type="button" className="ps-voltar" onClick={aoVoltar}><ArrowLeft size={18}/>Pessoas</button>;
 if (!ficha) return <section className="ps-ficha" aria-busy={!erro}>{topo}{erro ? <div className="ps-vazio" role="alert"><p>{erro}</p><button type="button" className="button button-subtle" onClick={() => setVersao(v => v + 1)}>Tentar de novo</button></div> : <><i className="ps-fantasma" data-alto="true"/><i className="ps-fantasma"/><i className="ps-fantasma"/></>}</section>;
 const { pessoa: p, suspensao, pode, conta } = ficha, alvo = { id: p.id, nome: p.nome, papel: p.papel, plano: ficha.apoio?.avisouPlano || ficha.apoio?.plano }, pendentes = ficha.denuncias.filter(d => !d.resolvida).length;
 const fecharMenu = () => document.querySelectorAll<HTMLDetailsElement>('.ps-ficha .admin-menu[open]').forEach(m => { m.open = false; });
 async function recusarPagamento() { if (await confirmar({ titulo: 'Pagamento não encontrado?', texto: `${p.nome} sai da fila e recebe um aviso para conferir. Um plano que ainda vale não muda.`, acao: 'Avisar' })) await agir({ acao: 'pessoa-apoio-recusar', usuarioId: p.id }, 'Aviso enviado.'); }
 async function reativar() { if (await confirmar({ titulo: `Reativar ${p.nome}?`, texto: 'A conta volta a participar agora.', acao: 'Reativar' })) await agir({ acao: 'suspender-usuario', usuarioId: p.id, suspenso: false, motivo: 'Suspensão encerrada pela equipe.' }, 'Conta reativada!'); }
 async function apagarTudo() {
  fecharMenu();
  if (await confirmar({ titulo: `Apagar tudo de ${p.nome}?`, texto: 'Mensagens, comentários, recados e a bio somem para sempre. No fórum, os textos ficam ocultos.', acao: 'Apagar tudo', perigo: true, frase: 'APAGAR TUDO' })) await agir({ acao: 'pessoa-apagar-escritos', usuarioId: p.id, frase: 'APAGAR TUDO' }, 'Tudo apagado.');
 }
 async function linkSenha() {
  fecharMenu();
  if (!await confirmar({ titulo: 'Criar link de senha?', texto: `Confirme antes que quem pediu é mesmo ${p.nome}: quem abrir o link entra na conta. Ele vale 1 hora e uma única vez.`, acao: 'Criar e copiar' })) return;
  await agir({ acao: 'pessoa-link-senha', usuarioId: p.id }, r => { setLinkNovo(String(r.link)); void navigator.clipboard?.writeText(String(r.link)).catch(() => {}); return 'Link criado e copiado!'; });
 }
 async function encerrar() {
  fecharMenu();
  if (await confirmar({ titulo: 'Encerrar as sessões?', texto: `${p.nome} vai precisar entrar de novo em todos os aparelhos.`, acao: 'Encerrar', perigo: true })) await agir({ acao: 'pessoa-encerrar-sessoes', usuarioId: p.id }, r => r.encerradas ? 'Sessões encerradas.' : 'Nenhuma sessão estava aberta.');
 }
 const abas: [Aba, string, number][] = [['mensagens', 'Mensagens', 0], ['denuncias', 'Denúncias', pendentes], ['advertencias', 'Advertências', ficha.advertencias.length], ...(pode ? [['notas', 'Notas', ficha.notas.length] as [Aba, string, number]] : []), ['historico', 'Histórico', 0]];
 return <section className="ps-ficha" aria-label={`Ficha de ${p.nome}`}>
  {topo}
  <header className="ps-cabeca" data-suspensa={p.suspenso}>
   <AvatarComunidade nome={p.nome} avatar={p.avatar}/>
   <div><h2>{p.nome}</h2><p>{p.handle && `@${p.handle} · `}{PAPEIS[p.papel] || p.papel}{p.id === usuario.id && ' · você'}</p><p>Desde {dia(p.criadoEm)} · visita {visita(p.visita)}</p></div>
   <EmblemaNivel nivel={p.nivel} tamanho={64}/>
  </header>
  {p.suspenso && <p className="ps-faixa" data-tom="ruim"><Ban size={17} aria-hidden="true"/><span><b>{suspensao?.ate ? `Suspensa até ${momento(suspensao.ate)}` : 'Suspensa sem prazo'}</b>{suspensao?.motivo}</span></p>}
  {administrador && ficha.apoio && (ficha.apoio.avisouEm || ficha.apoio.ate !== null) && <p className="ps-faixa" data-tom="alerta"><HeartHandshake size={17} aria-hidden="true"/><b>{ficha.apoio.avisouEm ? `Diz que pagou o ${NOMES_PLANO[ficha.apoio.avisouPlano || 'apoio']} em ${dia(ficha.apoio.avisouEm)}. Confira e ative.` : ficha.apoio.ate === 0 ? `Plano ${NOMES_PLANO[ficha.apoio.plano]} sem prazo` : !ficha.apoio.vale ? `Plano ${NOMES_PLANO[ficha.apoio.plano]} acabou em ${dia(ficha.apoio.ate!)}` : `Plano ${NOMES_PLANO[ficha.apoio.plano]} até ${momento(ficha.apoio.ate!)}`}{!ficha.apoio.avisouEm && ficha.apoio.vale && ficha.apoio.depois !== 0 && ` + Apoiador ${ficha.apoio.depois < 0 ? 'sem prazo' : `por ${Math.ceil(ficha.apoio.depois / 86_400_000)} dias`}`}</b>{!!ficha.apoio.avisouEm && <button type="button" className="button button-subtle" onClick={() => void recusarPagamento()}>Pagamento não encontrado</button>}</p>}
  {p.silencio && <p className="ps-faixa" data-tom="alerta"><VolumeX size={17} aria-hidden="true"/><b>Em silêncio no chat até {momento(p.silencio)}</b></p>}
  <div className="ps-acoes">
   <button type="button" onClick={() => abrir('conversas', p.id)}><MessagesSquare size={18}/>Conversas</button>
   {p.handle && <button type="button" onClick={() => navegar('perfil-publico', { handle: p.handle })}><CircleUserRound size={18}/>Perfil</button>}
   {pode && <><button type="button" disabled={ocupado} onClick={() => setJanela('advertir')}><MessageSquareWarning size={18}/>Advertir</button>
    {p.papel !== 'administrador' && (p.silencio ? <button type="button" disabled={ocupado} onClick={() => void agir({ acao: 'chat-comando', comando: 'silenciar', alvoId: p.id, minutos: 0 }, 'Voz devolvida!')}><Undo2 size={18}/>Devolver a voz</button> : <button type="button" disabled={ocupado} onClick={() => setJanela('silenciar')}><MicOff size={18}/>Silenciar</button>)}
    {p.suspenso ? <button type="button" disabled={ocupado} onClick={() => void reativar()}><Undo2 size={18}/>Reativar</button> : <button type="button" data-tom="ruim" disabled={ocupado} onClick={() => setJanela('suspender')}><Ban size={18}/>Suspender</button>}</>}
   {administrador && <details className="admin-menu"><summary aria-label={`Mais ações para ${p.nome}`}><MoreHorizontal size={18}/></summary><div>
    <button type="button" className="button button-subtle" onClick={() => { fecharMenu(); setJanela('nome'); }}><PenLine size={16}/>Mudar nome</button>
    <button type="button" className="button button-subtle" onClick={() => { fecharMenu(); setJanela('apoio'); }}><HeartHandshake size={16}/>Plano</button>
    <button type="button" className="button button-subtle" onClick={() => { fecharMenu(); setJanela('papel'); }}><ShieldCheck size={16}/>Mudar papel</button>
    {pode && conta?.entradas.includes('credential') && <button type="button" className="button button-subtle" disabled={ocupado} onClick={() => void linkSenha()}><KeyRound size={16}/>Link de senha nova</button>}
    {pode && conta && <button type="button" className="button button-subtle" disabled={ocupado} onClick={() => void encerrar()}><LogOut size={16}/>Encerrar sessões</button>}
    {pode && <button type="button" className="button button-subtle ps-perigo" disabled={ocupado} onClick={() => void apagarTudo()}><Eraser size={16}/>Apagar tudo que escreveu</button>}
   </div></details>}
  </div>
  <dl className="ps-numeros">{NUMEROS.map(([chave, rotulo]) => <div key={chave}><dt>{rotulo}</dt><dd>{(ficha.numeros[chave] || 0).toLocaleString('pt-BR')}</dd></div>)}</dl>
  {linkNovo && <label className="ps-link">Envie só para a pessoa. Vale 1 hora.<input readOnly value={linkNovo} onFocus={e => e.currentTarget.select()}/></label>}
  {conta && <p className="ps-conta">{conta.email} · {conta.sessoes === 1 ? '1 sessão aberta' : `${conta.sessoes} sessões abertas`}{conta.entradas.length > 0 && ` · entra com ${conta.entradas.map(e => e === 'credential' ? 'senha' : e).join(', ')}`}</p>}
  <div className="ps-abas" role="tablist" aria-label="Detalhes">{abas.map(([v, r, n]) => <button type="button" role="tab" key={v} aria-selected={aba === v} onClick={() => setAba(v)}>{r}{n > 0 && <em>{n}</em>}</button>)}</div>
  <div className="ps-painel" role="tabpanel" key={aba}>
   {aba === 'mensagens' && (ficha.recentes.length ? <ul>{ficha.recentes.map(m => <li key={m.lugar + m.id}><button type="button" onClick={() => abrir('conversas', `msg:${m.lugar}:${m.id}`)}><small>{LUGAR[m.lugar]} · {haQuanto(m.criadoEm)}{m.oculto && ' · apagada'}</small><span>{m.corpo || (m.imagemId ? 'Foto' : 'Convite de sala')}</span></button></li>)}</ul> : <Nada>Ainda não escreveu nada.</Nada>)}
   {aba === 'denuncias' && (ficha.denuncias.length ? <ul>{ficha.denuncias.map(d => <li key={d.id} data-tom={d.resolvida ? undefined : 'ruim'}><button type="button" onClick={() => abrir('conversas', `msg:${d.lugar}:${d.alvoId}`)}><small>{d.resolvida ? 'Resolvida' : 'Pendente'} · {dia(d.criadoEm)}</small><b>{d.motivo}</b><span>“{d.trecho}”</span></button></li>)}</ul> : <Nada>Nenhuma denúncia.</Nada>)}
   {aba === 'advertencias' && (ficha.advertencias.length ? <ul>{ficha.advertencias.map(a => <li key={a.id}><small>{a.autor || 'Equipe'} · {dia(a.criadoEm)} · {a.lidaEm ? `lida em ${dia(a.lidaEm)}` : 'ainda não leu'}</small><span>{a.motivo}</span></li>)}</ul> : <Nada>Nenhuma advertência.</Nada>)}
   {aba === 'notas' && pode && <Notas notas={ficha.notas} podeApagar={n => administrador || n.autorId === usuario.id} ocupado={ocupado} aoGuardar={corpo => agir({ acao: 'pessoa-nota', usuarioId: p.id, corpo }, 'Nota guardada!')} aoApagar={n => void agir({ acao: 'pessoa-nota-apagar', id: n }, 'Nota apagada.')}/>}
   {aba === 'historico' && (ficha.historico.length ? <ul>{ficha.historico.map(h => <li key={h.id}><small>{h.autor || 'Equipe'} · {momento(h.criadoEm)}</small><b>{ACOES[h.acao] || h.acao}</b><span>{h.motivo}</span></li>)}</ul> : <Nada>Nada registrado.</Nada>)}
  </div>
  {janela && <JanelaAcao tipo={janela} alvo={alvo} notificar={notificar} aoFechar={() => setJanela(null)} aoConcluir={mudou}/>}
 </section>;
}
const Nada = ({ children }: { children: string }) => <p className="ps-vazio">{children}</p>;
function Notas({ notas, podeApagar, ocupado, aoGuardar, aoApagar }: { notas: Ficha['notas']; podeApagar: (n: Ficha['notas'][number]) => boolean; ocupado: boolean; aoGuardar: (corpo: string) => Promise<boolean>; aoApagar: (id: string) => void }) {
 const [corpo, setCorpo] = useState('');
 async function apagar(id: string) { if (await confirmar({ titulo: 'Apagar esta nota?', acao: 'Apagar', perigo: true })) aoApagar(id); }
 return <><form className="ps-nota" onSubmit={e => { e.preventDefault(); if (corpo.trim()) void aoGuardar(corpo.trim()).then(ok => { if (ok) setCorpo(''); }); }}><input value={corpo} maxLength={600} aria-label="Nova nota" placeholder="Só a equipe lê" onChange={e => setCorpo(e.target.value)}/><button className="button button-primary" disabled={ocupado || !corpo.trim()}>Guardar</button></form>
  {notas.length > 0 && <ul>{notas.map(n => <li key={n.id} className="ps-com-acao"><div><small>{n.autor || 'Equipe'} · {dia(n.criadoEm)}</small><span>{n.corpo}</span></div>{podeApagar(n) && <button type="button" aria-label="Apagar nota" disabled={ocupado} onClick={() => void apagar(n.id)}><Trash2 size={17}/></button>}</li>)}</ul>}</>;
}
