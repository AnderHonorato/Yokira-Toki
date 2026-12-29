'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AnuncioChat, ChatIgual, MensagemChat, PainelChat } from '../../lib/chat';
import { requisicaoSocial } from '../../lib/social-cliente';

type Digitando = NonNullable<PainelChat['digitando']>;
const NINGUEM: Digitando = { nomes: [], total: 0 };
export function useChatGlobal(aberto: boolean, identidade: string) {
 const [dados, setDados] = useState<{ identidade: string; mensagens: MensagemChat[]; anuncios: AnuncioChat[]; digitando: Digitando; mais: boolean; painel: Pick<PainelChat, 'regras' | 'equipe' | 'hoje'> }>({ identidade, mensagens: [], anuncios: [], digitando: NINGUEM, mais: false, painel: {} });
 const expandido = useRef(false);
 const [estado, setEstado] = useState({ identidade, erro: '', carregando: true });
 const [revisao, setRevisao] = useState(0);
 const identidadeAtual = useRef(identidade), pedidos = useRef(0), ultimoServidor = useRef(0);
 const mutacoes = useRef(new Set<AbortController>());
 useLayoutEffect(() => { identidadeAtual.current = identidade; }, [identidade]);
 const atualizar = useCallback(() => setRevisao(v => v + 1), []);
 useEffect(() => {
  ultimoServidor.current = 0; expandido.current = false;
  const pendentes = mutacoes.current;
  return () => { for (const abort of pendentes) abort.abort(); pendentes.clear(); };
 }, [identidade]);
 useEffect(() => {
  if (!aberto) return;
  let encerrado = false, falhas = 0, timer: ReturnType<typeof setTimeout> | undefined;
  let abort: AbortController | undefined, marca = '', completaEm = 0, novidadeEm = Date.now();
  // Conversa quente: 4 s. Parada: vai espaçando até 20 s. Escrever ou voltar à aba acorda na hora.
  const ritmo = () => { const quieto = Date.now() - novidadeEm; return quieto < 60_000 ? 4000 : quieto < 300_000 ? 9000 : 20_000; };
  const carregar = async () => {
   if (encerrado || document.hidden) return;
   abort?.abort(); abort = new AbortController();
   const controle = abort, numero = ++pedidos.current;
   setEstado(v => ({ identidade, carregando: v.identidade !== identidade || v.carregando, erro: v.identidade === identidade ? v.erro : '' }));
   try {
    const r = await requisicaoSocial<PainelChat | ChatIgual>({ acao: 'chat-global', ...(marca && Date.now() - completaEm < 90_000 ? { marca } : {}) }, undefined, controle.signal);
    if (encerrado || controle.signal.aborted || identidadeAtual.current !== identidade || numero !== pedidos.current) return;
    if ('igual' in r) { if (r.digitando?.total) novidadeEm = Date.now(); setDados(d => d.identidade === identidade ? { ...d, digitando: r.digitando || NINGUEM } : d); }
    else if (r.servidorEm >= ultimoServidor.current) {
     if (marca && r.marca !== marca) novidadeEm = Date.now();
     marca = r.marca || ''; completaEm = Date.now();
     ultimoServidor.current = r.servidorEm;
     // Quem abriu mensagens antigas continua com elas na tela.
     setDados(d => { const velhas = expandido.current && r.mais && d.identidade === identidade ? d.mensagens.filter(m => m.criadoEm < r.mensagens[0].criadoEm) : []; return { identidade, mais: velhas.length ? d.mais : !!r.mais, mensagens: velhas.length ? [...velhas, ...r.mensagens] : r.mensagens, anuncios: r.anuncios || [], digitando: r.digitando || NINGUEM, painel: { regras: r.regras, equipe: r.equipe, hoje: r.hoje } }; });
    }
    falhas = 0; setEstado({ identidade, erro: '', carregando: false });
   } catch (e) {
    if (encerrado || controle.signal.aborted || identidadeAtual.current !== identidade) return;
    falhas++;
    setEstado({ identidade, erro: e instanceof Error ? e.message : 'Não foi possível carregar a conversa.', carregando: false });
   } finally {
    if (!encerrado && !controle.signal.aborted && !document.hidden) timer = setTimeout(() => void carregar(), falhas ? Math.min(30000, 4000 * 2 ** falhas) : ritmo());
   }
  };
  const visibilidade = () => {
   clearTimeout(timer);
   if (document.hidden) abort?.abort(); else void carregar();
  };
  document.addEventListener('visibilitychange', visibilidade);
  void carregar();
  return () => { encerrado = true; clearTimeout(timer); abort?.abort(); document.removeEventListener('visibilitychange', visibilidade); };
 }, [aberto, identidade, revisao]);
 const primeira = dados.identidade === identidade ? dados.mensagens[0]?.criadoEm || 0 : 0;
 const antigas = useCallback(async () => {
  if (!primeira) return;
  const r = await requisicaoSocial<PainelChat>({ acao: 'chat-global', antes: String(primeira) });
  if (identidadeAtual.current !== identidade) return;
  expandido.current = true; setDados(d => { const tem = new Set(d.mensagens.map(m => m.id)); return { ...d, mais: !!r.mais, mensagens: [...r.mensagens.filter(m => !tem.has(m.id)), ...d.mensagens] }; });
 }, [identidade, primeira]);
 const executar = useCallback(async <T,>(acao: string, valores: Record<string, unknown>): Promise<T> => {
  const abort = new AbortController(); mutacoes.current.add(abort);
  try {
   const r = await requisicaoSocial<T>(null, { acao, ...valores }, abort.signal);
   if (abort.signal.aborted || identidadeAtual.current !== identidade) throw new Error('Sua sessão mudou. Tente novamente.');
   atualizar(); return r;
  } finally { mutacoes.current.delete(abort); }
 }, [identidade, atualizar]);
 /** Avisa que a pessoa está escrevendo, no máximo uma vez a cada 4 segundos. */
 const ultimoSinal = useRef(0);
 const digitar = useCallback((ativo: boolean) => {
  const agora = Date.now();
  if (ativo ? agora - ultimoSinal.current < 4000 : !ultimoSinal.current) return;
  ultimoSinal.current = ativo ? agora : 0;
  void requisicaoSocial(null, { acao: 'chat-digitando', ativo }).catch(() => {});
 }, []);
 return { antigas, mais: dados.identidade === identidade && dados.mais, painel: dados.identidade === identidade ? dados.painel : {}, digitar, digitando: dados.identidade === identidade ? dados.digitando : NINGUEM, anuncios: dados.identidade === identidade ? dados.anuncios : [], mensagens: dados.identidade === identidade ? dados.mensagens : [], erro: estado.identidade === identidade ? estado.erro : '', carregando: estado.identidade !== identidade || estado.carregando, atualizar, executar };
}
