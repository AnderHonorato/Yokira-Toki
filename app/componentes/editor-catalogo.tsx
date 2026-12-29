'use client';
import { Seletor } from './seletor';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Anime, Editorial } from '../../lib/catalogo';
import { CLASSIFICACOES, ESTACOES_ANO } from '../../lib/acervo-util';
import './editor-catalogo.css';
import PainelVideos from './videos/painel';
import { ArrowLeft, Clapperboard, EyeOff, Film, Info, Newspaper, Plus, Search } from 'lucide-react';
import { editaVideos, type AreaEquipe } from '@/lib/areas-equipe';
import { salvarSemAtropelar, useEdicaoAberta } from '@/lib/edicao-aberta';
import { confirmarSaida, usePendencia } from '@/lib/guarda-saida';
import Versoes from './admin/versoes';
import { EdicaoDupla } from './admin/edicao-dupla';
import { EnviarMidia } from './enviar-midia';
import { useEnviosMidia } from './envios-midia';

type ItemTitulo = Anime & { oculto: boolean };
type ItemEditorial = Editorial & { oculto: boolean };
type Acervo = { catalogo: ItemTitulo[]; editoriais: ItemEditorial[] };
type Props = { usuario: { id?: string; papel?: string; suspenso?: boolean; areas?: AreaEquipe[] | null } | null; notificar: (mensagem: string) => void; recarregar: () => void | Promise<void> };
type Campo = { nome: string; rotulo: string; tipo?: string; min?: number; max?: number; passo?: number; tamanho?: number; ajuda?: string; opcoes?: string[]; longo?: boolean; opcional?: boolean };
const ESSENCIAIS = new Set(['nome', 'sinopse', 'generos', 'tipo', 'poster', 'capa', 'titulo', 'categoria', 'data', 'imagem', 'resumo', 'corpo']), POR_PAGINA = 24;
const limpo = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const camposTitulo: Campo[] = [
    { nome: 'nome', rotulo: 'Nome do título', tamanho: 200 },
    { nome: 'slug', rotulo: 'Endereço do título (slug)', tamanho: 120, ajuda: 'Gerado a partir do nome nos novos títulos. Você pode personalizar usando letras minúsculas, números e hífens.' },
    { nome: 'sinopse', rotulo: 'Sinopse', tamanho: 5000, longo: true },
    { nome: 'ano', rotulo: 'Ano', tipo: 'number', min: 1900, max: 2200 },
    { nome: 'estreia', rotulo: 'Ano de estreia', tipo: 'number', min: 1900, max: 2200, ajuda: 'O catálogo apresenta somente o ano de estreia.' },
    { nome: 'nota', rotulo: 'Nota editorial', tipo: 'number', min: 0, max: 10, passo: 0.1, ajuda: 'De 0 a 10, com até uma casa decimal.' },
    { nome: 'tipo', rotulo: 'Formato', opcoes: ['Série', 'Filme'] },
    { nome: 'status', rotulo: 'Status', opcoes: ['Completo', 'Em exibição', 'Em breve'] },
    { nome: 'episodios', rotulo: 'Total de episódios', tipo: 'number', min: 0, max: 100000, ajuda: 'Use 0 quando o total ainda não estiver verificado.' },
    { nome: 'duracao', rotulo: 'Duração em minutos', tipo: 'number', min: 1, max: 600 },
    { nome: 'generos', rotulo: 'Gêneros', tamanho: 520, ajuda: 'Separe de 1 a 12 categorias / gêneros por vírgula. Você pode criar categorias escrevendo novos nomes.' },
    { nome: 'poster', rotulo: 'Imagem do pôster', tamanho: 2048 },
    { nome: 'capa', rotulo: 'Imagem da capa', tamanho: 2048, opcional: true, ajuda: 'Vazia, usa a mesma do pôster.' },
    { nome: 'nomes', rotulo: 'Outros nomes', tamanho: 400, opcional: true, ajuda: 'Japonês, inglês, siglas e apelidos, separados por vírgula. A busca também encontra por eles.' },
    { nome: 'trailer', rotulo: 'Trailer oficial', tamanho: 300, opcional: true, ajuda: 'Link do vídeo no YouTube.' },
    { nome: 'classificacao', rotulo: 'Classificação indicativa', opcoes: ['', ...CLASSIFICACOES], opcional: true },
    { nome: 'estacao', rotulo: 'Estação da estreia', opcoes: ['', ...ESTACOES_ANO], opcional: true, ajuda: 'Organiza o guia de estreias na agenda.' },
    { nome: 'franquia', rotulo: 'História em comum', tamanho: 80, opcional: true, ajuda: 'Escreva o mesmo nome nas temporadas e filmes da mesma história.' },
    { nome: 'ordem', rotulo: 'Posição na ordem para assistir', tipo: 'number', min: 1, max: 999, opcional: true }
];
const camposEditorial: Campo[] = [
    { nome: 'titulo', rotulo: 'Título editorial', tamanho: 200 },
    { nome: 'categoria', rotulo: 'Categoria', tamanho: 60 },
    { nome: 'data', rotulo: 'Data de publicação', tipo: 'date' },
    { nome: 'imagem', rotulo: 'Imagem editorial', tamanho: 2048 },
    { nome: 'resumo', rotulo: 'Resumo', tamanho: 1000, longo: true },
    { nome: 'corpo', rotulo: 'Texto completo', tamanho: 30000, longo: true, ajuda: 'Texto simples. Separe os parágrafos com uma linha em branco.' }
];
function formulario(item: ItemTitulo | ItemEditorial): Record<string, string> {
    return Object.fromEntries(Object.entries(item).filter(([chave]) => !['id', 'oculto'].includes(chave)).map(([chave, valor]) => [chave, Array.isArray(valor) ? valor.join(', ') : String(valor)]));
}
export default function EditorCatalogo({ usuario, notificar, recarregar }: Props) {
    const envios = useEnviosMidia();
    const permitido = editaVideos(usuario);
    const [acervo, setAcervo] = useState<Acervo | null>(null);
    const [tipo, setTipo] = useState<'titulo' | 'editorial'>('titulo');
    const [alvoId, setAlvoId] = useState('');
    const [criando, setCriando] = useState(false);
    const slugPersonalizado = useRef(false);
    const selecao = useRef({ tipo: 'titulo' as 'titulo' | 'editorial', id: '', criando: false });
    const [form, setForm] = useState<Record<string, string>>({});
    const [oculto, setOculto] = useState(false);
    const [motivo, setMotivo] = useState('');
    const [erro, setErro] = useState('');
    const [carregando, setCarregando] = useState(false);
    const [enviando, setEnviando] = useState(false);
    const [versao, setVersao] = useState(0);
    const [aba, setAba] = useState<'videos' | 'infos'>('videos');
    const [busca, setBusca] = useState('');
    const [quantos, setQuantos] = useState(POR_PAGINA);
    const detalhes = useRef<HTMLDetailsElement>(null);
    const edicao = useEdicaoAberta(permitido && alvoId && !criando ? `${tipo}:${alvoId}` : '');
    const guardado = (tipo === 'titulo' ? acervo?.catalogo : acervo?.editoriais)?.find(i => i.id === alvoId), mudou = !enviando && (criando ? !!form.nome?.trim() : !!guardado && JSON.stringify(formulario(guardado)) !== JSON.stringify(form));
    usePendencia(envios.ocupado ? 'Um envio está em andamento e será cancelado.' : mudou && 'As mudanças que você não salvou serão perdidas.');
    useEffect(() => {
        if (!permitido) return;
        const controle = new AbortController();
        async function carregar() {
            setCarregando(true); setErro('');
            try {
                const resposta = await fetch('/api/yokira?acao=acervo-admin', { signal: controle.signal, cache: 'no-store' });
                const resultado = await resposta.json() as Acervo & { erro?: string; error?: string };
                if (!resposta.ok) throw new Error(resultado.erro || resultado.error || 'Não foi possível carregar o acervo.');
                setAcervo(resultado);
                if (!selecao.current.criando) {
                    const itens = selecao.current.tipo === 'titulo' ? resultado.catalogo : resultado.editoriais;
                    const item = itens.find(valor => valor.id === (selecao.current.id || new URLSearchParams(location.search).get('id')));
                    if (item) { selecao.current.id = item.id; setAlvoId(item.id); setForm(formulario(item)); setOculto(item.oculto); setMotivo(''); }
                }
            } catch (falha) { if (!controle.signal.aborted) setErro(falha instanceof Error ? falha.message : 'Não foi possível carregar o acervo.'); }
            finally { if (!controle.signal.aborted) setCarregando(false); }
        }
        void carregar(); return () => controle.abort();
    }, [permitido, usuario?.id, versao]);
    function selecionar(novoTipo: typeof tipo, id = '') {
        if (envios.temEnvios()) return;
        const itens = novoTipo === 'titulo' ? acervo?.catalogo : acervo?.editoriais;
        const item = itens?.find(valor => valor.id === id);
        slugPersonalizado.current = true;
        selecao.current = { tipo: novoTipo, id: item?.id || '', criando: false };
        setTipo(novoTipo); setCriando(false); setAlvoId(item?.id || ''); setErro(''); setMotivo(''); setAba(novoTipo === 'titulo' ? 'videos' : 'infos'); window.scrollTo({ top: 0 });
        if (item) { setForm(formulario(item)); setOculto(item.oculto); }
    }
    function atualizarCampo(chave: string, valor: string) {
        if (chave === 'slug') slugPersonalizado.current = true;
        setForm(atual => ({ ...atual, [chave]: valor, ...(criando && chave === 'nome' && !slugPersonalizado.current ? { slug: valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 120).replace(/^-+|-+$/g, '') } : {}) }));
    }
    function novo(formato: 'Série' | 'Filme') {
        if (envios.temEnvios()) return;
        slugPersonalizado.current = false;
        selecao.current = { tipo: 'titulo', id: '', criando: true };
        setTipo('titulo'); setAba('infos'); setCriando(true); setAlvoId(''); setOculto(true); setMotivo(''); setErro('');
        const ano = String(new Date().getFullYear());
        setForm({ nome: '', slug: '', sinopse: '', ano, estreia: ano, nota: '0', tipo: formato, status: 'Em breve', episodios: formato === 'Filme' ? '1' : '0', duracao: formato === 'Filme' ? '90' : '24', generos: '', poster: '', capa: '', video: '' });
    }
    async function salvar(ocultar = oculto) {
        if (!permitido || enviando || envios.temEnvios() || (!alvoId && !criando)) return;
        setEnviando(true); setErro('');
        const dados: Record<string, unknown> = { ...form };
        if (tipo === 'titulo') {
            for (const chave of ['ano', 'nota', 'episodios', 'duracao']) dados[chave] = Number(form[chave]);
            dados.generos = form.generos.split(',').map(valor => valor.trim());
            if (!form.capa?.trim()) dados.capa = form.poster;
            for (const chave of ['video', 'nomes', 'trailer', 'classificacao', 'estacao', 'franquia', 'ordem']) if (!form[chave]?.trim()) delete dados[chave];
            if (dados.ordem) dados.ordem = Number(form.ordem); delete dados.adicionadoEm;
        }
        try {
            const resultado = await salvarSemAtropelar<{ id?: string }>({ acao: 'salvar-acervo', tipo, ...(criando ? {} : { alvoId, abertoEm: edicao.base() }), dados, oculto: ocultar, motivo: motivo.trim().length < 3 ? (criando ? 'Título criado' : 'Informações editadas') : motivo.trim() });
            edicao.renovar();
            setMotivo(''); setOculto(ocultar);
            notificar(criando ? 'Criado. Agora adicione os vídeos.' : 'Salvo.'); if (criando) setAba('videos');
            selecao.current = { tipo, id: resultado.id || alvoId, criando: false };
            setAcervo(null); setAlvoId(resultado.id || alvoId); setCriando(false); setVersao(valor => valor + 1);
            try { await recarregar(); } catch { notificar('Conteúdo salvo. Atualize a página para ver a versão pública.'); }
        } catch (falha) { setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar as alterações.'); }
        finally { setEnviando(false); }
    }
    if (!usuario) return <section className="editor-acervo"><h1>Entre para editar o acervo</h1><p>Use sua conta de administrador para continuar.</p><Link className="button button-primary" href="/?p=perfil&voltar=admin">Entrar</Link></section>;
    if (!permitido) return <section className="editor-acervo"><h1>Acesso restrito</h1><p>{usuario.suspenso ? 'Sua conta está suspensa.' : 'A edição do acervo está disponível para administradores.'}</p><Link className="button button-subtle" href="/?p=perfil">Voltar ao perfil</Link></section>;
    const itens: (ItemTitulo | ItemEditorial)[] = (tipo === 'titulo' ? acervo?.catalogo : acervo?.editoriais) || [];
    const nomeDe = (i: ItemTitulo | ItemEditorial) => 'nome' in i ? i.nome : i.titulo;
    const bloqueado = carregando || enviando || envios.ocupado;
    const tituloSalvo = tipo === 'titulo' && !criando ? acervo?.catalogo.find(item => item.id === alvoId) : undefined;
    const achados = itens.filter(i => limpo(nomeDe(i)).includes(limpo(busca.trim())));
    const aberto = criando || !!alvoId;
    const desenhar = (campo: Campo) => {
                    const id = 'acervo-' + campo.nome;
                    const comuns = { id, disabled: bloqueado, name: campo.nome, value: form[campo.nome] || '', onChange: (evento: { target: { value: string } }) => atualizarCampo(campo.nome, evento.target.value), required: !campo.opcional, 'aria-describedby': campo.ajuda ? id + '-ajuda' : undefined };
                    return <div key={tipo + ':' + (alvoId || form.tipo) + ':' + campo.nome} className={campo.longo ? 'editor-acervo-longo' : undefined}><label htmlFor={id}>{campo.rotulo}
                        {campo.opcoes ? <Seletor {...comuns}>{campo.opcoes.map(opcao => <option key={opcao} value={opcao}>{opcao || 'Não informado'}</option>)}</Seletor> : campo.longo ? <textarea {...comuns} maxLength={campo.tamanho} rows={campo.nome === 'corpo' ? 16 : 4} minLength={10} /> : <input {...comuns} type={campo.tipo || 'text'} min={campo.min} max={campo.max} step={campo.passo || 1} maxLength={campo.tamanho} />}
                        {campo.ajuda && <small id={id + '-ajuda'}>{campo.ajuda}</small>}
                    </label>{['poster', 'capa', 'imagem'].includes(campo.nome) && <EnviarMidia key={tipo + alvoId + campo.nome} identidade={tipo + alvoId + campo.nome} tipo="imagem" disabled={bloqueado} onOcupado={valor => envios.ocupar(campo.nome, valor)} onEnviado={url => setForm(atual => ({ ...atual, [campo.nome]: url }))} />}</div>;
    };
    const campos = tipo === 'titulo' ? camposTitulo : camposEditorial, extras = campos.filter(c => !ESSENCIAIS.has(c.nome));
    const sair = async () => { if (await confirmarSaida()) selecionar(tipo); };
    return <section className="editor-acervo">
        {erro && <div className="editor-acervo-aviso" role="alert"><p>{erro}</p>{!acervo && <button className="button button-subtle" disabled={bloqueado} onClick={() => setVersao(valor => valor + 1)}>Tentar novamente</button>}</div>}
        {!aberto ? <>
            <header className="ea-topo"><Link href="/?p=admin&s=catalogo" className="ea-voltar" aria-label="Voltar à administração"><ArrowLeft size={20}/></Link><h1>Vídeos e acervo</h1>
                <div className="ea-tipos" role="group" aria-label="Conteúdo"><button type="button" aria-pressed={tipo === 'titulo'} onClick={() => { selecionar('titulo'); setBusca(''); }}><Clapperboard size={17}/>Animes</button><button type="button" aria-pressed={tipo === 'editorial'} onClick={() => { selecionar('editorial'); setBusca(''); }}><Newspaper size={17}/>Editoriais</button></div></header>
            <label className="ea-busca"><Search size={19}/><span className="sr-only">Buscar</span><input type="search" value={busca} onChange={e => { setBusca(e.target.value); setQuantos(POR_PAGINA); }} placeholder={tipo === 'titulo' ? 'Em qual anime você quer mexer?' : 'Buscar editorial'}/></label>
            {carregando && !acervo && <p role="status">Carregando acervo…</p>}
            <div className="ea-grade">
                {tipo === 'titulo' && <><button type="button" className="ea-novo" disabled={bloqueado} onClick={() => novo('Série')}><Plus size={28}/><b>Nova série</b></button><button type="button" className="ea-novo" disabled={bloqueado} onClick={() => novo('Filme')}><Film size={26}/><b>Novo filme</b></button></>}
                {achados.slice(0, quantos).map(i => <button key={i.id} type="button" className="ea-item" disabled={bloqueado} onClick={() => selecionar(tipo, i.id)}><span><img src={'poster' in i ? i.poster : i.imagem} alt="" loading="lazy"/>{i.oculto && <i><EyeOff size={13}/>Escondido</i>}</span><b>{nomeDe(i)}</b></button>)}
            </div>
            {!!acervo && !achados.length && <p role="status">Nada com esse nome.</p>}
            {achados.length > quantos && <button type="button" className="button button-subtle ea-mais" onClick={() => setQuantos(q => q + POR_PAGINA)}>Mostrar mais</button>}
        </> : <>
            <header className="ea-topo"><button type="button" className="ea-voltar" aria-label="Escolher outro" disabled={envios.ocupado || enviando} onClick={() => void sair()}><ArrowLeft size={20}/></button>{form.poster && tipo === 'titulo' && <img src={form.poster} alt=""/>}<h1>{criando ? (form.tipo === 'Filme' ? 'Novo filme' : 'Nova série') : form.nome || form.titulo}</h1>
                {tituloSalvo && <div className="ea-tipos" role="tablist" aria-label="Partes"><button type="button" role="tab" aria-selected={aba === 'videos'} disabled={envios.ocupado} onClick={() => setAba('videos')}><Clapperboard size={17}/>Vídeos</button><button type="button" role="tab" aria-selected={aba === 'infos'} disabled={envios.ocupado} onClick={() => setAba('infos')}><Info size={17}/>Informações</button></div>}{!!alvoId && !criando && <Versoes key={tipo + alvoId} tipo={tipo} id={alvoId} disabled={bloqueado} aoVoltar={() => { edicao.renovar(); setAcervo(null); setVersao(v => v + 1); notificar('Versão de volta!'); void recarregar(); }}/>}</header>
            <EdicaoDupla nomes={edicao.outros}/>
            {tituloSalvo && aba === 'videos' ? <PainelVideos key={tituloSalvo.id} tituloId={tituloSalvo.id} nome={tituloSalvo.nome} tipo={tituloSalvo.tipo} duracao={tituloSalvo.duracao} oculto={tituloSalvo.oculto} bloqueado={carregando || enviando} notificar={notificar} onOcupado={valor => envios.ocupar('temporadas', valor)} aoMostrar={() => void salvar(false)}/>
            : (acervo || criando) && <form onSubmit={e => { e.preventDefault(); void salvar(); }} onInvalidCapture={() => { if (detalhes.current) detalhes.current.open = true; }} aria-busy={bloqueado} className="editor-acervo-form">
                <div className="editor-acervo-campos">{campos.filter(c => ESSENCIAIS.has(c.nome)).map(desenhar)}</div>
                <details className="ea-detalhes" ref={detalhes}><summary>Mais detalhes</summary><div className="editor-acervo-campos">{extras.map(desenhar)}
                    <label className="editor-acervo-longo" htmlFor="acervo-motivo">Observação para o histórico<input disabled={bloqueado} id="acervo-motivo" value={motivo} onChange={evento => setMotivo(evento.target.value)} maxLength={500} placeholder="Opcional"/></label></div></details>
                <div className="editor-acervo-acoes"><label className="editor-acervo-disponibilidade" htmlFor="acervo-oculto"><input id="acervo-oculto" type="checkbox" disabled={bloqueado} checked={!oculto} onChange={evento => setOculto(!evento.target.checked)} />Mostrar no site</label><button className="button button-primary" disabled={bloqueado}>{enviando ? 'Salvando…' : criando ? 'Criar' : 'Salvar'}</button></div>
            </form>}
        </>}
    </section>;
}
