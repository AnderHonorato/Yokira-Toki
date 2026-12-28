import type { Anime } from '@/lib/catalogo';
/** O que toda tela da administração recebe. */
export type PropsAdmin = {
 usuario: { id: string; papel: string; xp?: number }; administrador: boolean; catalogo: Anime[];
 notificar: (mensagem: string) => void; recarregar: () => void | Promise<void>;
 navegar: (pagina: string, valores?: Record<string, string>) => void;
 /** Troca de seção; `alvo` vai no endereço como `alvo=` e chega na outra tela. */
 abrir: (secao: string, alvo?: string) => void; alvo: string;
};
