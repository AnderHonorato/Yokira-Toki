'use client';
import { Seletor } from './seletor';

import type { FonteEpisodio } from '../../lib/servidor/fontes-episodio';
import { useState } from 'react';
import { capaYoutube, enderecoYoutube, idYoutube } from '../../lib/youtube';
import { EnviarMidia } from './enviar-midia';
import { QUALIDADES } from '../../lib/qualidades';
import PlayerYoutube from './player-youtube';

type Props = { fontes: FonteEpisodio[]; alterar: (atualizar: (fontes: FonteEpisodio[]) => FonteEpisodio[]) => void; bloqueado: boolean; onOcupado?: (id: string, ocupado: boolean) => void; aoYoutube?: (capa: string, dados?: { titulo: string; duracao: number }) => void };
export function EditorFontes({ fontes, alterar, bloqueado, onOcupado, aoYoutube }: Props) {
    const [link, setLink] = useState('');
    /** Colar o link basta: a fonte entra pronta e a capa vem junto. */
    function colar(valor: string) {
        const id = idYoutube(valor); setLink(id ? '' : valor); if (!id) return;
        alterar(atuais => atuais.length >= 12 || atuais.some(f => idYoutube(f.url) === id) ? atuais : [...atuais.filter(f => f.url), { id: crypto.randomUUID(), nome: 'Automática', tipo: 'incorporado', url: enderecoYoutube(id), ordem: atuais.filter(f => f.url).length + 1, ativo: true }]); aoYoutube?.(capaYoutube(id));
    }
    function atualizar(id: string, campos: Partial<FonteEpisodio>) { alterar(atuais => atuais.map(fonte => fonte.id === id ? { ...fonte, ...campos } : fonte)); }
    return <div className="editor-fontes editor-temporadas-longo">
        <h3>Servidores e fontes de reprodução</h3><p className="editor-temporadas-ajuda">Cadastre um vídeo por qualidade. Quem assiste escolhe só a qualidade; o nome do provedor não aparece nos controles.</p>
        <label className="editor-youtube">Link do YouTube<input type="url" inputMode="url" disabled={bloqueado || fontes.length >= 12} value={link} onChange={e => colar(e.target.value)} placeholder="Cole aqui: https://youtu.be/…" />{link.length > 10 && <small role="status">Este não é o link de um vídeo do YouTube.</small>}</label>
        {fontes.map(fonte => <div key={fonte.id} className="editor-fontes-item"><div className="editor-temporadas-campos">
            <label>Qualidade<Seletor disabled={bloqueado} value={fonte.nome} onChange={e => atualizar(fonte.id, { nome: e.target.value })}>{[...(QUALIDADES.includes(fonte.nome) ? [] : [fonte.nome]), ...QUALIDADES].map(q => <option key={q} value={q}>{q}</option>)}</Seletor></label>
            {!idYoutube(fonte.url) && <label>Tipo de reprodução<Seletor disabled={bloqueado} value={fonte.tipo} onChange={e => atualizar(fonte.id, { tipo: e.target.value as FonteEpisodio['tipo'] })}><option value="direto">Servidor próprio / MP4 ou HLS</option><option value="drive">Google Drive</option><option value="incorporado">Player incorporado / outra nuvem</option></Seletor></label>}
            <label className="editor-temporadas-longo">{idYoutube(fonte.url) ? 'Link do YouTube' : fonte.tipo === 'drive' ? 'Link do arquivo no Google Drive' : fonte.tipo === 'incorporado' ? 'URL do player incorporado' : 'URL do arquivo de vídeo'}<input disabled={bloqueado} required maxLength={2048} value={fonte.url} onChange={e => atualizar(fonte.id, { url: e.target.value })} placeholder={fonte.tipo === 'drive' ? 'https://drive.google.com/file/d/ID/view' : fonte.tipo === 'incorporado' ? 'https://player.provedor.com/embed/video' : 'https://seu-servidor/video.mp4'} /><small>{idYoutube(fonte.url) ? 'Toca no player Yōkira. Dê play abaixo para conferir e preencher título e duração.' : fonte.tipo === 'direto' ? 'MP4, WebM ou HLS: HTTPS sem credenciais ou caminho local.' : fonte.tipo === 'drive' ? 'Use um arquivo com acesso permitido ao público. O link é convertido para o player de prévia do Drive.' : 'Cole o endereço HTTPS de incorporação, sem código HTML. O provedor deve permitir abrir o vídeo em iframe.'}</small></label>
            {idYoutube(fonte.url) && <div className="editor-temporadas-longo editor-youtube-previa"><PlayerYoutube key={idYoutube(fonte.url)} id={idYoutube(fonte.url)!} titulo={fonte.nome} aoConhecer={dados => aoYoutube?.(capaYoutube(idYoutube(fonte.url)!), dados)} /></div>}
            {fonte.tipo === 'direto' && !idYoutube(fonte.url) && <div className="editor-temporadas-longo"><EnviarMidia identidade={fonte.id} tipo="video" disabled={bloqueado} onOcupado={valor => onOcupado?.(fonte.id, valor)} onEnviado={url => atualizar(fonte.id, { url })} /></div>}
            <label>Ordem no player<input disabled={bloqueado} required type="number" min={1} max={1000} value={fonte.ordem} onChange={e => atualizar(fonte.id, { ordem: Number(e.target.value) })} /></label>
        </div><div className="editor-temporadas-acoes"><label className="editor-temporadas-check"><input disabled={bloqueado} type="checkbox" checked={fonte.ativo} onChange={e => atualizar(fonte.id, { ativo: e.target.checked })} />Fonte ativa</label><button type="button" className="button button-subtle" disabled={bloqueado} onClick={() => alterar(atuais => atuais.filter(atual => atual.id !== fonte.id))}>Remover fonte</button></div></div>)}
        <button type="button" className="button button-subtle" disabled={bloqueado || fontes.length >= 12} onClick={() => alterar(atuais => [...atuais, { id: crypto.randomUUID(), nome: 'Automática', tipo: 'direto', url: '', ordem: atuais.length + 1, ativo: true }])}>Adicionar fonte de vídeo</button>
        {!fontes.length && <p className="editor-temporadas-ajuda">Adicione ao menos uma fonte ativa para publicar. Um rascunho pode ficar sem vídeo.</p>}
    </div>;
}
