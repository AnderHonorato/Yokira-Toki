'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { avisarPortal, mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import type { PerfilSocial } from '@/lib/social';
import './sugestoes.css';

const CHAVE = 'yokira-apelido';
const guardado = () => { try { return localStorage.getItem(CHAVE); } catch { return 'x'; } };
/** Quem acabou de chegar tem um @ provisório. Um campo só, sem janela, e some quando a pessoa escolhe ou dispensa. */
export default function EscolherApelido({ usuarioId }: { usuarioId: string }) {
 const [perfil, setPerfil] = useState<PerfilSocial | null>(null), [valor, setValor] = useState(''), [erro, setErro] = useState(''), [ocupado, setOcupado] = useState(false);
 useEffect(() => {
  if (guardado() === usuarioId) return;
  let vivo = true;
  requisicaoSocial<{ perfil: PerfilSocial }>({ acao: 'perfil-social' }).then(({ perfil: p }) => { if (!vivo) return; if (/^membro_[0-9a-f]{16}$/.test(p.handle)) setPerfil(p); else fechar(); }).catch(() => {});
  const fechar = () => { try { localStorage.setItem(CHAVE, usuarioId); } catch { /* Pergunta de novo na próxima visita. */ } };
  return () => { vivo = false; };
 }, [usuarioId]);
 const dispensar = () => { try { localStorage.setItem(CHAVE, usuarioId); } catch { /* Pergunta de novo na próxima visita. */ } setPerfil(null); };
 async function salvar(e: FormEvent) {
  e.preventDefault(); if (!perfil || ocupado) return;
  setOcupado(true); setErro('');
  try { await requisicaoSocial(null, { acao: 'salvar-perfil-social', nome: perfil.nome, bio: perfil.bio, publico: perfil.publico, mostrarConquistas: perfil.mostrarConquistas, handle: valor }); avisarPortal(`Pronto! Agora você é @${valor}.`); dispensar(); }
  catch (x) { setErro(mensagemErro(x)); } finally { setOcupado(false); }
 }
 if (!perfil) return null;
 return <section className="apelido" aria-labelledby="apelido-titulo"><h2 id="apelido-titulo">Escolha seu @</h2>
  <form onSubmit={salvar}><label><span aria-hidden="true">@</span><input className="sem-moldura" value={valor} onChange={e => { setValor(e.target.value.replace(/^@/, '').toLowerCase().replace(/[^a-z0-9_]/g, '')); setErro(''); }} minLength={3} maxLength={24} required autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="Seu @" placeholder="seu_apelido"/></label><button type="submit" className="button button-primary" disabled={ocupado || valor.length < 3}>Usar</button></form>
  <button type="button" onClick={dispensar} aria-label="Agora não"><X size={19}/></button>{erro && <p role="alert">{erro}</p>}</section>;
}
