'use client';
import { MessageSquare, Shield, Users } from 'lucide-react';
import './abas-comunidade.css';
const ABAS = [['comunidade', 'Pessoas', Users], ['clubes', 'Clubes', Shield], ['forum', 'Fórum', MessageSquare]] as const;
export const DA_COMUNIDADE = ['comunidade', 'clubes', 'forum'];
/** Comunidade, Clubes e Fórum em um lugar só. Os endereços antigos continuam abrindo a aba certa. */
export function AbasComunidade({ pagina, tem, navegar }: { pagina: string; tem: (p: string) => boolean; navegar: (p: string) => void }) {
 const abas = ABAS.filter(([id]) => tem(id)); if (abas.length < 2) return null;
 return <nav className="abas-comunidade" aria-label="Comunidade">{abas.map(([id, nome, Icone]) => <button type="button" key={id} aria-current={pagina === id ? 'page' : undefined} onClick={() => navegar(id)}><Icone size={17} aria-hidden="true"/>{nome}</button>)}</nav>;
}
