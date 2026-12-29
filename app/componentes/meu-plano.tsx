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
 if (m?.acabouEm) return <button type="button" className="plano-meu plano-acabou" onClick={abrirPlanos}><SeloYokira tamanho={26}/><span><b>Seu plano acabou</b><small>Seu visual está guardado</small></span><em>Renovar</em></button>;
 if (!m?.ativo) return null;
 return <button type="button" className="plano-meu" data-plano={m.plano} onClick={abrirPlanos} aria-label="Ver meu plano">{m.plano === 'yokira' ? <SeloYokira tamanho={30}/> : <SeloApoiador tamanho={24}/>}{m.ate ? <ContadorPlano ate={m.ate} servidorEm={m.servidorEm} recebidoEm={m.recebidoEm} aoAcabar={acabou}/> : <b>Sem prazo</b>}{m.depois !== 0 && <small>+ Apoiador {m.depois < 0 ? 'sem prazo' : `por ${Math.ceil(m.depois / 86_400_000)} dias`}</small>}</button>;
}
