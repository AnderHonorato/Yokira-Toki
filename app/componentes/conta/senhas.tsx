'use client';
import { useId, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { avisarPortal } from '@/lib/favoritos';
import { provarHumano } from '@/lib/captcha-cliente';
import './conta.css';

async function pedir(caminho: string, corpo: Record<string, unknown>) {
 const r = await fetch(`/api/auth/${caminho}`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
 const d = await r.json().catch(() => ({})) as { erro?: string };
 if (!r.ok) throw new Error(d.erro || 'Não foi possível concluir. Tente de novo.');
}
const texto = (e: unknown) => e instanceof Error && !(e instanceof TypeError) ? e.message : 'Falha na conexão. Tente de novo.';
const forte = (s: string) => s.length >= 12 && /\p{Ll}/u.test(s) && /\p{Lu}/u.test(s) && /\p{N}/u.test(s) && /[^\p{L}\p{N}\s]/u.test(s);
/** `codigo` vem do link da equipe ou do e-mail; sem ele, a pessoa confirma a senha atual. */
export function CriarSenha({ codigo, aoTerminar }: { codigo?: string; aoTerminar: () => void }) {
 const id = useId(), [atual, setAtual] = useState(''), [senha, setSenha] = useState(''), [outra, setOutra] = useState(''), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false);
 async function enviar(e: FormEvent) {
  e.preventDefault(); if (ocupado) return;
  if (!forte(senha)) { setErro('Use de 12 a 128 caracteres, com maiúscula, minúscula, número e símbolo.'); return; }
  if (senha !== outra) { setErro('As senhas não coincidem.'); return; }
  setOcupado(true); setErro('');
  try { await (codigo ? pedir('nova-senha', { codigo, senha }) : pedir('trocar-senha', { atual, senha })); setAtual(''); setSenha(''); setOutra(''); avisarPortal(codigo ? 'Senha criada! Agora é só entrar.' : 'Senha trocada! Os outros aparelhos saíram.'); aoTerminar(); }
  catch (e) { setErro(texto(e)); } finally { setOcupado(false); }
 }
 const campo = (nome: string, rotulo: string, valor: string, mudar: (v: string) => void, novo = true) => <label htmlFor={`${id}-${nome}`}>{rotulo}<input id={`${id}-${nome}`} type="password" value={valor} onChange={e => mudar(e.target.value)} autoComplete={novo ? 'new-password' : 'current-password'} maxLength={128} required disabled={ocupado}/></label>;
 return <form className="conta-senhas" onSubmit={enviar} aria-busy={ocupado}>
  {!codigo && campo('atual', 'Senha atual', atual, setAtual, false)}{campo('nova', 'Senha nova', senha, setSenha)}{campo('outra', 'Repita a senha nova', outra, setOutra)}
  <p className="conta-ajuda" data-certo={forte(senha)}>12 ou mais caracteres, com maiúscula, minúscula, número e símbolo.</p>
  {erro && <p className="conta-erro" role="alert">{erro}</p>}
  <button className="conta-enviar" type="submit" disabled={ocupado}>{ocupado ? 'Aguarde…' : codigo ? 'Criar senha' : 'Trocar senha'}</button></form>;
}
export function TrocarSenha() {
 const [aberto, setAberto] = useState(false);
 return aberto ? <CriarSenha aoTerminar={() => setAberto(false)}/> : <button type="button" className="conta-trocar" onClick={() => setAberto(true)}><KeyRound size={17}/>Trocar senha</button>;
}
export function EsqueciSenha({ correio, email: inicial, voltar }: { correio: boolean; email: string; voltar: () => void }) {
 const id = useId(), caixa = useRef<HTMLDivElement>(null), [email, setEmail] = useState(inicial), [feito, setFeito] = useState(false), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false);
 async function enviar(e: FormEvent) {
  e.preventDefault(); if (ocupado) return; setOcupado(true); setErro('');
  try { await pedir('esqueci-senha', { email: email.trim(), captcha: await provarHumano(caixa.current!, 'cadastro') }); setFeito(true); } catch (e) { setErro(texto(e)); } finally { setOcupado(false); }
 }
 return <div className="conta-senhas"><h3>Esqueci a senha</h3>
  {!correio ? <><p className="conta-ajuda">A equipe cria um link para você escolher outra senha. Escreva do e-mail da sua conta, para confirmarmos que é você.</p><Link className="conta-enviar" href="/contato">Falar com a equipe</Link></>
   : feito ? <p className="conta-ajuda" role="status">Se houver uma conta com esse e-mail, o link chega em instantes. Ele vale por 1 hora.</p>
   : <form onSubmit={enviar}><label htmlFor={id}>E-mail da conta<input id={id} type="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={254} autoComplete="email" required disabled={ocupado}/></label><div ref={caixa} className="conta-turnstile"/>{erro && <p className="conta-erro" role="alert">{erro}</p>}<button className="conta-enviar" disabled={ocupado}>{ocupado ? 'Aguarde…' : 'Enviar link'}</button></form>}
  <button type="button" className="conta-esqueci" onClick={voltar}>Voltar para entrar</button></div>;
}
