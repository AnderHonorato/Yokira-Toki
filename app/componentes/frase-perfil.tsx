import { obterFrase } from '@/lib/frases';
import './frase-perfil.css';

const Ramo = () => <svg viewBox="0 0 46 14" aria-hidden="true"><path d="M1 7c9 0 13-5 21-5 5 0 8 2 8 5s-3 4-5 3-1-4 2-4c5 0 7 2 12 1"/><path d="m40 3 5 4-5 4-3-4Z"/></svg>;
/** Frase de efeito, em destaque sob o nome. As da rotina usam o efeito de luz. */
export function FrasePerfil({ texto, compacta = false }: { texto: string; compacta?: boolean }) {
 return <p className="frase-perfil" data-efeito={obterFrase(texto)?.efeito || 'luz'} data-compacta={compacta || undefined}>{!compacta && <Ramo/>}<span>{texto}</span>{!compacta && <Ramo/>}</p>;
}
