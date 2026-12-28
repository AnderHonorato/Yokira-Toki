'use client';
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
export default function BotaoCopiar({ texto, rotulo = 'Copiar' }: { texto: string; rotulo?: string }) {
 const [estado, setEstado] = useState('');
 return <button type="button" className="button button-subtle botao-copiar" onClick={() => { void navigator.clipboard.writeText(texto).then(() => setEstado('Copiado!'), () => setEstado('Não deu para copiar')).finally(() => setTimeout(() => setEstado(''), 2200)); }}>{estado === 'Copiado!' ? <Check size={16}/> : <Copy size={16}/>}<span aria-live="polite">{estado || rotulo}</span></button>;
}
