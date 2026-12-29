'use client';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Check, Eye, EyeOff, WandSparkles } from 'lucide-react';
import { PROVEDORES, erroProvedor, type ProvedorId } from '@/lib/provedores';
import { provarHumano } from '@/lib/captcha-cliente';
import { LogoProvedor } from './logo-provedor';
import { CriarSenha, EsqueciSenha } from './senhas';
import './conta.css';

type Props = { aoEntrar: () => void; aoCancelar?: () => void; retorno?: string };
export async function sairConta() {
    const resposta = await fetch('/api/auth/sign-out', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    if (!resposta.ok) throw new Error('Não foi possível sair. Tente novamente.');
}
export function AcessoConta({ aoEntrar, aoCancelar, retorno = '/?p=perfil' }: Props) {
    const id = useId(), caixa = useRef<HTMLDivElement>(null), [humano, setHumano] = useState<'espera' | 'verificando' | 'certo'>('espera');
    const [correio, setCorreio] = useState(false), [esqueci, setEsqueci] = useState(false), [codigo, setCodigo] = useState('');
    useEffect(() => { const c = /^#senha=([0-9a-f]{64})$/.exec(location.hash)?.[1]; if (c) { history.replaceState(history.state, '', location.pathname + location.search); queueMicrotask(() => setCodigo(c)); } }, []);
    const [provedores, setProvedores] = useState<ProvedorId[]>([]);
    const [cadastro, setCadastro] = useState(false), [ocupado, setOcupado] = useState(false);
    const [erro, setErro] = useState(''), [nome, setNome] = useState(''), [email, setEmail] = useState('');
    const [senha, setSenha] = useState(''), [confirmacao, setConfirmacao] = useState(''), [visivel, setVisivel] = useState(false);
    useEffect(() => {
        const controle = new AbortController();
        void fetch('/api/yokira?acao=provedores', { signal: controle.signal }).then(r => r.json() as Promise<{ provedores?: ProvedorId[]; correio?: boolean }>)
            .then(d => { setProvedores(d.provedores || []); setCorreio(!!d.correio); const falha = erroProvedor(new URLSearchParams(location.search).get('error')); if (falha) setErro(falha); }).catch(() => {});
        return () => controle.abort();
    }, []);
    const forca = [senha.length >= 12, /\p{Ll}/u.test(senha), /\p{Lu}/u.test(senha), /\p{N}/u.test(senha), /[^\p{L}\p{N}\s]/u.test(senha)].filter(Boolean).length;
    async function entrarCom(provedor: ProvedorId) {
        if (ocupado) return;
        setErro(''); setOcupado(true);
        try {
            const resposta = await fetch('/api/auth/sign-in/social', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provedor, voltar: retorno }) });
            const dados = await resposta.json().catch(() => ({})) as { url?: string; erro?: string };
            if (!resposta.ok || !dados.url) throw new Error(dados.erro || 'Não foi possível abrir esse login.');
            location.assign(dados.url);
        } catch (falha) { setErro(falha instanceof Error && !(falha instanceof TypeError) ? falha.message : 'Falha na conexão. Tente novamente.'); setOcupado(false); }
    }
    function sugerirSenha() {
        const alfabeto = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
        const bytes = crypto.getRandomValues(new Uint8Array(20));
        const sugestao = 'Ya!' + Array.from(bytes, b => alfabeto[b % 64]).join('') + '9';
        setSenha(sugestao); setConfirmacao(sugestao); setVisivel(true); setErro('');
    }
    async function enviar(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault();
        if (ocupado) return;
        setErro('');
        if (cadastro && senha !== confirmacao) { setErro('As senhas não coincidem.'); return; }
        if (cadastro && (senha.length < 12 || !/\p{Ll}/u.test(senha) || !/\p{Lu}/u.test(senha) || !/\p{N}/u.test(senha) || !/[^\p{L}\p{N}\s]/u.test(senha))) {
            setErro('Use de 12 a 128 caracteres, com maiúscula, minúscula, número e símbolo.'); return;
        }
        setOcupado(true);
        try {
            setHumano('verificando');
            const captcha = await provarHumano(caixa.current!, cadastro ? 'cadastro' : 'entrar'); setHumano('certo');
            const resposta = await fetch(`/api/auth/${cadastro ? 'sign-up' : 'sign-in'}/email`, {
                method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim(), password: senha, captcha, ...(cadastro ? { name: nome.trim() } : {}) })
            });
            const dados = await resposta.json().catch(() => ({})) as { erro?: string };
            if (!resposta.ok) throw new Error(dados.erro || 'Não foi possível entrar. Tente novamente.');
            setSenha(''); setConfirmacao(''); aoEntrar();
        } catch (falha) { setErro(falha instanceof Error && !(falha instanceof TypeError) ? falha.message : 'Falha na conexão. Tente novamente.'); }
        finally { setOcupado(false); setHumano('espera'); }
    }
    function alternar() { setCadastro(!cadastro); setErro(''); setSenha(''); setConfirmacao(''); }
    if (codigo || esqueci) return <section className="conta-acesso">{codigo ? <><h2>Crie sua senha nova</h2><CriarSenha codigo={codigo} aoTerminar={() => setCodigo('')}/></> : <EsqueciSenha correio={correio} email={email} voltar={() => setEsqueci(false)}/>}</section>;
    return <section className="conta-acesso" aria-labelledby={`${id}-titulo`}>
        <h2 id={`${id}-titulo`} className="sr-only">{cadastro ? 'Criar conta' : 'Entrar com e-mail'}</h2>
        <div className="conta-modos" role="group" aria-label="Entrar ou criar conta" data-cadastro={cadastro}>
            <button type="button" aria-pressed={!cadastro} disabled={ocupado} onClick={() => cadastro && alternar()}>Entrar</button>
            <button type="button" aria-pressed={cadastro} disabled={ocupado} onClick={() => !cadastro && alternar()}>Criar conta</button></div>
        {aoCancelar && <button type="button" className="conta-enviar" onClick={aoCancelar} disabled={ocupado}>Fechar</button>}
        {provedores.length > 0 && <><div className="conta-provedores" role="group" aria-label="Entrar com outra conta">{PROVEDORES.filter(p => provedores.includes(p.id)).map(p =>
            <button key={p.id} type="button" data-provedor={p.id} disabled={ocupado} onClick={() => void entrarCom(p.id)} aria-label={`Continuar com ${p.nome}`}><LogoProvedor id={p.id}/><span>{p.nome}</span></button>)}</div>
            <p className="conta-ou"><span>ou com e-mail</span></p></>}
        <form onSubmit={enviar} aria-busy={ocupado}>
            {cadastro && <label htmlFor={`${id}-nome`}>Nome de exibição<input id={`${id}-nome`} value={nome} onChange={e => setNome(e.target.value)} autoComplete="nickname" minLength={2} maxLength={60} required disabled={ocupado} placeholder="Como você quer aparecer" /></label>}
            <label htmlFor={`${id}-email`}>E-mail<input id={`${id}-email`} type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" maxLength={254} required disabled={ocupado} /></label>
            <div className="conta-senha"><label htmlFor={`${id}-senha`}>Senha</label><input id={`${id}-senha`} type={visivel ? 'text' : 'password'} value={senha} onChange={e => setSenha(e.target.value)} autoComplete={cadastro ? 'new-password' : 'current-password'} minLength={cadastro ? 12 : 1} maxLength={128} required disabled={ocupado} aria-describedby={cadastro ? `${id}-regras` : undefined} />
                <button type="button" onClick={() => setVisivel(!visivel)} aria-label="Mostrar senha" aria-pressed={visivel}>{visivel ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div>
            {cadastro && <><p id={`${id}-regras`} className="conta-ajuda">12 a 128 caracteres, com maiúscula, minúscula, número e símbolo.</p>
                <div className="conta-forca"><meter min={0} max={5} value={forca} aria-label="Força da senha"/><span>{!senha?'Digite uma senha':forca===5?'Senha forte':forca<3?'Senha fraca':'Complete os requisitos'}</span></div>
                <button className="conta-sugerir" type="button" onClick={sugerirSenha} disabled={ocupado}><WandSparkles size={15}/>Sugerir senha forte</button>
                <label htmlFor={`${id}-confirmacao`}>Confirmar senha<input id={`${id}-confirmacao`} type={visivel ? 'text' : 'password'} value={confirmacao} onChange={e => setConfirmacao(e.target.value)} autoComplete="new-password" maxLength={128} required disabled={ocupado} /></label>
                <p className="conta-ajuda">Você poderá escolher seu @ no perfil após o cadastro.</p></>}
            {!cadastro && <button type="button" className="conta-esqueci" onClick={() => { setErro(''); setEsqueci(true); }}>Esqueci a senha</button>}
            {erro && <p className="conta-erro" role="alert">{erro}</p>}
            <div ref={caixa} className="conta-turnstile"/>
            {humano !== 'espera' && <p className="conta-humano" data-certo={humano === 'certo'} role="status"><i aria-hidden="true">{humano === 'certo' && <Check size={14}/>}</i>{humano === 'certo' ? 'Tudo certo, você é humano!' : 'Conferindo se você é humano…'}</p>}
            <button className="conta-enviar" type="submit" disabled={ocupado}>{ocupado ? 'Aguarde…' : cadastro ? 'Criar conta' : 'Entrar'}</button>
        </form>
    </section>;
}
export default AcessoConta;
