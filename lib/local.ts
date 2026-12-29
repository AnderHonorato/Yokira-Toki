/** Idioma das datas e dos números na tela. Só muda depois que a página carregou, junto com a tradução. */
let atual = 'pt-BR';
export const local = () => atual;
export const definirLocal = (idioma: string) => { atual = idioma === 'en' ? 'en-US' : idioma === 'es' ? 'es' : 'pt-BR'; };
