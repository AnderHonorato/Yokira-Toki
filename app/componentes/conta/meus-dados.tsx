'use client';
import { useState } from 'react';
import { Download, LogOut } from 'lucide-react';
import { avisarPortal } from '@/lib/favoritos';
import { confirmar } from '@/lib/confirmar';
import { requisicaoSocial } from '@/lib/social-cliente';
import './conta.css';

const erro = (e: unknown) => avisarPortal(e instanceof Error ? e.message : 'Não foi possível concluir. Tente de novo.');
export function MeusDados({ comSenha }: { comSenha: boolean }) {
 const [ocupado, setOcupado] = useState(false);
 async function baixar() {
  setOcupado(true);
  try {
   const d = await requisicaoSocial<{ geradoEm: string; dados: unknown }>({ acao: 'meus-dados' });
   const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' })), a = document.createElement('a');
   a.href = url; a.download = `meus-dados-yokira-${d.geradoEm.slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
   avisarPortal('Seus dados foram baixados. Guarde o arquivo com cuidado.');
  } catch (e) { erro(e); } finally { setOcupado(false); }
 }
 async function sair() {
  if (!await confirmar({ titulo: 'Sair de todos os aparelhos?', texto: 'Celular, computador e este navegador saem da sua conta agora. Depois é só entrar de novo.', acao: 'Sair de todos', perigo: true })) return;
  setOcupado(true);
  try { await requisicaoSocial(null, { acao: 'sair-de-todos' }); location.assign('/?p=perfil'); } catch (e) { erro(e); setOcupado(false); }
 }
 return <><button type="button" className="conta-trocar" disabled={ocupado} onClick={() => void baixar()}><Download size={17}/>Baixar meus dados</button>
  {comSenha && <button type="button" className="conta-trocar" disabled={ocupado} onClick={() => void sair()}><LogOut size={17}/>Sair de todos os aparelhos</button>}</>;
}
