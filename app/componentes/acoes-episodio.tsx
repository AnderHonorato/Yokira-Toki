'use client';
import { useState, type ReactNode } from 'react';
import { CheckCheck, ChevronLeft, ChevronRight, Eye, Loader2, UsersRound } from 'lucide-react';
import { avisarPortal, exigirConta, mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import { apiSala } from './salas-api';
import './acoes-episodio.css';

type Ep = { id: string; numero: number; titulo: string };
type Props = { extra?: ReactNode; tituloId: string; episodio: Ep; anterior?: Ep; proximo?: Ep; visto: boolean; faltam: boolean; aoMudar: () => void; navegar: (pagina: string, parametros?: Record<string, string>) => void };
export default function AcoesEpisodio({ tituloId, episodio, anterior, proximo, visto, faltam, aoMudar, navegar, extra }: Props) {
 const [ocupado, setOcupado] = useState('');
 async function fazer(nome: string, agir: () => Promise<void>) { if (ocupado || !exigirConta()) return; setOcupado(nome); try { await agir(); } catch (e) { avisarPortal(mensagemErro(e)); } finally { setOcupado(''); } }
 const marcar = () => fazer('visto', async () => { await requisicaoSocial(null, { acao: 'episodio-visto', episodioId: episodio.id, visto: !visto, manual: true }); aoMudar(); avisarPortal(visto ? 'Episódio desmarcado.' : 'Marcado como visto.'); });
 const ate = () => fazer('ate', async () => { const r = await requisicaoSocial<{ marcados: number }>(null, { acao: 'episodio-visto', episodioId: episodio.id, ate: true }); aoMudar(); avisarPortal(r.marcados ? `${r.marcados} ${r.marcados === 1 ? 'episódio marcado' : 'episódios marcados'} como visto.` : 'Você já tinha marcado todos até aqui.'); });
 const junto = () => fazer('junto', async () => { const { salaId } = await apiSala<{ salaId: string }>('sala-criar', { tituloId, episodioId: episodio.id, modo: 'grupo' }); navegar('sala', { salaId }); });
 const ir = (e: Ep) => navegar('player', { id: tituloId, episodio: e.id }), roda = <Loader2 size={21} className="acoes-roda"/>;
 return <div className="acoes-ep" role="group" aria-label="Ações do episódio">
  {(anterior || proximo) && <><button type="button" disabled={!anterior} onClick={() => anterior && ir(anterior)}><ChevronLeft size={21}/><span>Anterior</span></button><button type="button" disabled={!proximo} onClick={() => proximo && ir(proximo)} title={proximo && `${proximo.numero}. ${proximo.titulo}`}><ChevronRight size={21}/><span>Próximo</span></button></>}
  <button type="button" aria-pressed={visto} disabled={!!ocupado} aria-label={visto ? 'Visto' : 'Marcar como visto'} onClick={() => void marcar()}>{ocupado === 'visto' ? roda : <Eye size={21}/>}<span>Visto</span></button>
  {faltam && <button type="button" disabled={!!ocupado} onClick={() => void ate()} title="Marca este e todos os anteriores">{ocupado === 'ate' ? roda : <CheckCheck size={21}/>}<span>Vi até aqui</span></button>}
  <button type="button" disabled={!!ocupado} onClick={() => void junto()}>{ocupado === 'junto' ? roda : <UsersRound size={21}/>}<span>Ver junto</span></button>
  {extra}
 </div>;
}
