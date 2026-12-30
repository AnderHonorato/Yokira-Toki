'use client';
import { mudarPulaFiller } from '@/lib/fillers';
import { usePulaFiller } from '@/lib/usar-filler';
import { Seletor } from './seletor';

import Image from 'next/image';
import { Check, Play } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { lerEpisodios, useSituacao } from '@/lib/titulo-cliente';
import type { Episodio, Temporada } from '../../lib/servidor/temporadas';
import type { Titulo } from './catalogo';
import { ComecoQueFalta, TrailerReserva } from './ficha-extras';
import './episodios.css';

type Props = { titulo?: Titulo; logado?: boolean; tituloId: string; onReproduzir: (episodio: { id: string; titulo: string; videoUrl: string; poster?: string }) => void };
export function Episodios(props: Props) { return <ListaEpisodios key={props.tituloId} {...props} />; }
const ESCONDER = 'yokira-esconder-vistos';
function ListaEpisodios({ tituloId, titulo, logado = false, onReproduzir }: Props) {
    const situacao = useSituacao(logado, tituloId);
    const [dados, setDados] = useState<{ temporadas: Temporada[]; episodios: Episodio[] } | null>(null);
    const [escolhida, setTemporadaId] = useState(''), [mexeu, setMexeu] = useState(false);
    const [erro, setErro] = useState('');
    const [versao, setVersao] = useState(0);
    const [esconder, setEsconder] = useState(() => { try { return localStorage.getItem(ESCONDER) === '1'; } catch { return false; } });
    const alternar = () => setEsconder(e => { try { localStorage.setItem(ESCONDER, e ? '0' : '1'); } catch { /* Vale só agora. */ } return !e; });
    useEffect(() => {
        let vivo = true;
        lerEpisodios(tituloId, versao > 0).then(r => { if (vivo) { setDados(r); setTemporadaId(r.temporadas[0]?.id || ''); } }).catch(e => { if (vivo) setErro(e instanceof Error ? e.message : 'Não foi possível carregar os episódios.'); });
        return () => { vivo = false; };
    }, [tituloId, versao]);
    const semFiller = usePulaFiller();
    // Abre na temporada em que a pessoa está, até ela escolher outra.
    const atual = situacao?.itens[0]?.episodioId, dela = !mexeu && atual ? dados?.episodios.find(e => e.id === atual)?.temporadaId : undefined, temporadaId = dela || escolhida;
    const daTemporada = dados?.episodios.filter(e => temporadaId ? e.temporadaId === temporadaId : e.temporadaId === null) || [];
    const jaVistos = daTemporada.filter(e => situacao?.vistos.includes(e.id)).length, fillers = daTemporada.filter(e => e.filler).length, episodios = daTemporada.filter(e => !(esconder && situacao?.vistos.includes(e.id)) && !(semFiller && e.filler));
    return <section className="episodios-publicos" aria-label="Vídeos disponíveis">
        <div className="episodios-publicos-cabecalho"><h2>{dados?.temporadas.length ? 'Episódios' : 'Assistir'}</h2>{!!dados?.temporadas.length && <label htmlFor={`temporada-${tituloId}`}>Temporada<Seletor id={`temporada-${tituloId}`} value={temporadaId} onChange={e => { setMexeu(true); setTemporadaId(e.target.value); }}>{dados.temporadas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}</Seletor></label>}{jaVistos > 0 && daTemporada.length > 1 && <button type="button" className="button button-subtle ep-esconder" aria-pressed={esconder} onClick={alternar}>{esconder ? `Mostrar vistos (${jaVistos})` : 'Esconder vistos'}</button>}{fillers > 0 && <button type="button" className="button button-subtle ep-esconder" aria-pressed={semFiller} title="Episódios que não vêm do mangá" onClick={() => mudarPulaFiller(!semFiller)}>{semFiller ? `Mostrar fillers (${fillers})` : 'Pular fillers'}</button>}</div>
        {dados && titulo && <ComecoQueFalta titulo={titulo} numeros={dados.temporadas.map(t => t.numero)}/>}
        {!dados && !erro && <p role="status">Carregando vídeos…</p>}
        {erro && <TrailerReserva titulo={titulo} aviso="Os vídeos não responderam agora." tentar={() => { setDados(null); setErro(''); setTemporadaId(''); setVersao(v => v + 1); }}/>}
        {dados && !daTemporada.length && <TrailerReserva titulo={titulo} aviso="Os episódios ainda não chegaram por aqui."/>}
        {!!daTemporada.length && !episodios.length && <p className="episodios-publicos-vazio">Nada para mostrar com este filtro.</p>}
        <div className="episodios-publicos-lista">{episodios.map(ep => { const visto = !!situacao?.vistos.includes(ep.id), parte = visto ? 0 : situacao?.parados[ep.id] || 0; return <button key={ep.id} className="episodios-publicos-item" data-visto={visto || undefined} data-atual={ep.id === atual || undefined} style={{ '--p': parte } as CSSProperties} onClick={() => onReproduzir({ id: ep.id, titulo: ep.titulo, videoUrl: ep.videoUrl, poster: ep.poster || undefined })} aria-label={`Assistir ${ep.temporadaId ? `episódio ${ep.numero}: ` : ''}${ep.titulo}${ep.filler ? ', filler' : ''}${visto ? ', já visto' : parte ? `, parado em ${Math.round(parte * 100)}%` : ''}`}>
            <span className="episodios-publicos-arte">{ep.poster && <Image src={ep.poster} alt="" width={280} height={158} loading="lazy" unoptimized />}<Play size={23} fill="currentColor" aria-hidden="true" />{visto && <i className="ep-visto"><Check size={13} strokeWidth={3.4}/>Visto</i>}{parte > 0 && <em className="ep-parado"/>}</span><span className="episodios-publicos-texto"><small>{ep.temporadaId ? `Episódio ${ep.numero} · ` : ''}{ep.duracao} min{ep.filler && <em className="ep-filler">Filler</em>}</small><strong>{ep.titulo}</strong>{ep.sinopse && <span>{ep.sinopse}</span>}</span><span className="episodios-publicos-assistir">{parte ? 'Continuar' : visto ? 'Rever' : 'Assistir'}</span>
        </button>; })}</div>
    </section>;
}

export default Episodios;
