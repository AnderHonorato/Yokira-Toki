import { useSyncExternalStore } from 'react';
import { ouvirFiller, pulaFiller } from './fillers';
/** A escolha vale em toda a tela na mesma hora. */
export const usePulaFiller = () => useSyncExternalStore(ouvirFiller, pulaFiller, () => false);
