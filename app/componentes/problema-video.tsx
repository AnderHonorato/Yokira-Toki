'use client';
import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import { PROBLEMAS_VIDEO } from '@/lib/problemas-video';
import { requisicaoSocial } from '@/lib/social-cliente';
import './problema-video.css';

/** Um toque para abrir, outro para avisar. */
export default function ProblemaVideo({ episodioId, servidor, logado, entrar }: { episodioId: string; servidor: number; logado: boolean; entrar: () => void }) {
 const [aberto, setAberto] = useState(false), [ocupado, setOcupado] = useState(false);
 async function avisar(tipo: string) {
  setOcupado(true);
  try { await requisicaoSocial(null, { acao: 'video-problema', episodioId, tipo, servidor }); avisarPortal('Valeu! A equipe já foi avisada.'); setAberto(false); } catch (e) { avisarPortal(mensagemErro(e)); } finally { setOcupado(false); }
 }
 return <div className="problema-video" data-aberto={aberto}><button type="button" aria-label="Vídeo com problema" aria-expanded={aberto} onClick={() => logado ? setAberto(!aberto) : entrar()}><TriangleAlert size={21}/><span>Problema</span></button>
  {aberto && <div className="vidro" ref={e => e?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })} role="group" aria-label="O que houve?">{Object.entries(PROBLEMAS_VIDEO).map(([id, nome]) => <button key={id} type="button" disabled={ocupado} onClick={() => void avisar(id)}>{nome}</button>)}</div>}</div>;
}
