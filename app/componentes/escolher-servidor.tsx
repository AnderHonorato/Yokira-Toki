import { Play } from 'lucide-react';
import { QUALIDADES } from '@/lib/qualidades';
import './escolher-servidor.css';

type Fonte = { id: string; nome: string };
type Props = { fontes: readonly Fonte[]; escolher: (id: string) => void };
const nitidez = (f: Fonte) => f.nome !== 'Automática' && QUALIDADES.includes(f.nome) ? f.nome : '';
/** Só aparece quando o episódio tem mais de uma fonte. O nome interno nunca vai para a tela. */
export default function EscolherServidor({ fontes, escolher, poster, titulo, ultimo = -1 }: Props & { poster?: string; titulo: string; ultimo?: number }) {
 return <section className="servidores" aria-label={`Servidores de ${titulo}`}>{poster && <img src={poster} alt=""/>}<div><h2>Escolha o servidor abaixo:</h2>
  <div className="servidores-lista">{fontes.map((f, i) => <button type="button" key={f.id} data-ultimo={i === ultimo} title={i === ultimo ? 'O último que você usou' : undefined} onClick={() => escolher(f.id)}><span><Play size={17} fill="currentColor" aria-hidden="true"/></span>Servidor {i + 1}{nitidez(f) && <small>{nitidez(f)}</small>}</button>)}</div></div></section>;
}
export function TrocarServidor({ fontes, escolher, atual }: Props & { atual: string }) {
 return <nav className="servidores-troca" aria-label="Trocar de servidor">{fontes.map((f, i) => <button type="button" key={f.id} aria-pressed={f.id === atual} onClick={() => escolher(f.id)}>Servidor {i + 1}{nitidez(f) && <small>{nitidez(f)}</small>}</button>)}</nav>;
}
