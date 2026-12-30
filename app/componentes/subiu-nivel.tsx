'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { efeitoSom } from '@/lib/som';
import { EmblemaNivel, NivelTexto, perfilNivel } from './emblema-nivel';
import './subiu-nivel.css';

/** Quem já tem o emblema da faixa só precisa saber que subiu: aparece, brilha e vai embora sozinho. */
export default function SubiuNivel({ nivel, fechar }: { nivel: number; fechar: () => void }) {
 const sair = useRef(fechar); useEffect(() => { sair.current = fechar; });
 useEffect(() => { efeitoSom('toque'); const t = setTimeout(() => sair.current(), 4200); return () => clearTimeout(t); }, [nivel]);
 return createPortal(<button type="button" key={nivel} className="subiu-nivel" style={{ '--c': perfilNivel(nivel).cor } as CSSProperties} onClick={fechar} role="status"><i aria-hidden="true"/><EmblemaNivel nivel={nivel} tamanho={52} animado={false}/><span><b>Você subiu de nível</b><small><NivelTexto nivel={nivel} rotulo/></small></span></button>, document.body);
}
