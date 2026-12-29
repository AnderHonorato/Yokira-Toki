import { UsersRound } from 'lucide-react';
import './painel-equipe.css';
/** Aparece quando outra pessoa da equipe está com o mesmo item aberto. */
export const EdicaoDupla = ({ nomes }: { nomes: string[] }) => nomes.length ? <p className="eq-aqui" role="status"><UsersRound size={18} aria-hidden="true"/>{nomes.join(' e ')} {nomes.length > 1 ? 'também estão' : 'também está'} editando isto agora.</p> : null;
