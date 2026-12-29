export type AlvoDenuncia = { tipo: 'chat' | 'sala' | 'clube' | 'episodio' | 'mural' | 'perfil' | 'privada'; id: string; nome: string };
/** Abre a janela única de denúncia, montada no portal. */
export const pedirDenuncia = (alvo: AlvoDenuncia) => window.dispatchEvent(new CustomEvent('yokira:denunciar', { detail: alvo }));
