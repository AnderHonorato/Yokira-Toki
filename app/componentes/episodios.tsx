'use client';
import { Seletor } from './seletor';

import Image from 'next/image';
import { Check, Play } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { lerEpisodios, useSituacao } from '@/lib/titulo-cliente';
import type { Episodio, Temporada } from '../../lib/servidor/temporadas';
import './episodios.css';

type Props = { logado?: boolean; tituloId: string; onReproduzir: (episodio: { id: string; titulo: string; videoUrl: string; poster?: string }) => void };
export function Episodios(props: Props) { return <ListaEpisodios key={props.tituloId} {...props} />; }
function ListaEpisodios({ tituloId, logado = false, onReproduzir }: Props) {
    const situacao = useSituacao(logado, tituloId);
    const [dados, setDados] = useState<{ temporadas: Temporada[]; episodios: Episodio[] } | null>(null);
    const [escolhida, setTemporadaId] = useState(''), [mexeu, setMexeu] = useState(false);
    const [erro, setErro] = useState('');
    const [versao, setVersao] = useState(0);
    useEffect(() => {
        let vivo = true;
        lerEpisodios(tituloId, versao > 0).then(r => { if (vivo) { setDados(r); setTemporadaId(r.temporadas[0]?.id || ''); } }).catch(e => { if (vivo) setErro(e instanceof Error ? e.message : 'Não foi possível carregar os episódios.'); });
        return () => { vivo = false; };
    }, [tituloId, versao]);
    // Abre na temporada em que a pessoa está, até ela escolher outra.
    const atual = situacao?.itens[0]?.episodioId, dela = !mexeu && atual ? dados?.episodios.find(e => e.id === atual)?.temporadaId : undefined, temporadaId = dela || escolhida;
    const episodios = dados?.episodios.filter(e => temporadaId ? e.temporadaId === temporadaId : e.temporadaId === null) || [];
    return <section className="episodios-publicos" aria-label="Vídeos disponíveis">
        <div className="episodios-publicos-cabecalho"><h2>{dados?.temporadas.length ? 'Episódios' : 'Assistir'}</h2>{!!dados?.temporadas.length && <label htmlFor={`temporada-${tituloId}`}>Temporada<Seletor id={`temporada-${tituloId}`} value={temporadaId} onChange={e => { setMexeu(true); setTemporadaId(e.target.value); }}>{dados.temporadas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}</Seletor></label>}</div>
        {!dados && !erro && <p role="status">Carregando vídeos…</p>}
        {erro && <div role="alert"><p>{erro}</p><button className="button button-subtle" onClick={() => { setDados(null); setErro(''); setTemporadaId(''); setVersao(v => v + 1); }}>Tentar novamente</button></div>}
        {dados && !episodios.length && <p className="episodios-publicos-vazio">Ainda não há vídeos disponíveis para este título.</p>}
        <div className="episodios-publicos-lista">{episodios.map(ep => { const visto = !!situacao?.vistos.includes(ep.id), parte = visto ? 0 : situacao?.parados[ep.id] || 0; return <button key={ep.id} className="episodios-publicos-item" data-visto={visto || undefined} data-atual={ep.id === atual || undefined} style={{ '--p': parte } as CSSProperties} onClick={() => onReproduzir({ id: ep.id, titulo: ep.titulo, videoUrl: ep.videoUrl, poster: ep.poster || undefined })} aria-label={`Assistir ${ep.temporadaId ? `episódio ${ep.numero}: ` : ''}${ep.titulo}${visto ? ', já visto' : parte ? `, parado em ${Math.round(parte * 100)}%` : ''}`}>
            <span className="episodios-publicos-arte">{ep.poster && <Image src={ep.poster} alt="" width={280} height={158} loading="lazy" unoptimized />}<Play size={23} fill="currentColor" aria-hidden="true" />{visto && <i className="ep-visto"><Check size={13} strokeWidth={3.4}/>Visto</i>}{parte > 0 && <em className="ep-parado"/>}</span><span className="episodios-publicos-texto"><small>{ep.temporadaId ? `Episódio ${ep.numero} · ` : ''}{ep.duracao} min</small><strong>{ep.titulo}</strong>{ep.sinopse && <span>{ep.sinopse}</span>}</span><span className="episodios-publicos-assistir">{parte ? 'Continuar' : visto ? 'Rever' : 'Assistir'}</span>
        </button>; })}</div>
    </section>;
}

export default Episodios;
