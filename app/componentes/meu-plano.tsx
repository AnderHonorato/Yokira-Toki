'use client';
import { useCallback, useEffect, useState } from 'react';
import { abrirPlanos, type MeuPlano } from '@/lib/planos';
import { requisicaoSocial } from '@/lib/social-cliente';
import { ContadorPlano } from './contador-plano';
import { SeloApoiador } from './selo-apoiador';
import { SeloYokira } from './selo-yokira';

/** Prazo do próprio plano, no perfil. Quando zera, o site inteiro se atualiza e o visual do plano sai. */
export default function MeuPlanoPerfil() {
 const [m, setM] = useState<(MeuPlano & { recebidoEm: number }) | null>(null);
 useEffect(() => { let vivo = true; requisicaoSocial<MeuPlano>({ acao: 'meu-apoio' }).then(r => { if (vivo) setM({ ...r, recebidoEm: performance.now() }); }).catch(() => { /* O perfil funciona sem o contador. */ }); return () => { vivo = false; }; }, []);
 const acabou = useCallback(() => { setM(null); location.reload(); }, []);
 if (!m?.ativo) return null;
 return <button type="button" className="plano-meu" data-plano={m.plano} onClick={abrirPlanos} aria-label="Ver meu plano">{m.plano === 'yokira' ? <SeloYokira tamanho={30}/> : <SeloApoiador tamanho={24}/>}{m.ate ? <ContadorPlano ate={m.ate} servidorEm={m.servidorEm} recebidoEm={m.recebidoEm} aoAcabar={acabou}/> : <b>Sem prazo</b>}</button>;
}
