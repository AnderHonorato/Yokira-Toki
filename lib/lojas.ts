/** Links de apoio e de lojas que a equipe cadastra. `{anime}` vira o nome do título. */
export type Loja = { nome: string; url: string };
export type Apoio = { pixNome?: string; pixCidade?: string; pix: string; link: string; preco: string; yokiraPreco: string; yokiraLink: string; lojas: Loja[] };
export const MAX_LOJAS = 6;
export const MODELOS_LOJA: (Loja & { dica: string })[] = [
 { nome: 'Crunchyroll', url: 'https://www.crunchyroll.com/search?q={anime}', dica: 'Assistir com licença' },
 { nome: 'Netflix', url: 'https://www.netflix.com/search?q={anime}', dica: 'Assistir com licença' },
 { nome: 'Mangás na Amazon', url: 'https://www.amazon.com.br/s?k=mang%C3%A1+{anime}&tag=SEU-CODIGO-20', dica: 'Troque SEU-CODIGO-20 pelo seu código de Associado' },
];
/** Chave aleatória ou e-mail. CPF, CNPJ e telefone ficam de fora para não expor ninguém na internet. */
export const pixValido = (v: unknown) => typeof v === 'string' && v.length <= 120 && (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v.trim()) || /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(v.trim()));
export function enderecoLoja(url: string, anime: string) {
 try { const u = new URL(url.replaceAll('{anime}', encodeURIComponent(anime))); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.') ? u.href : null; } catch { return null; }
}
export const lojaValida = (l: Loja) => !!l.nome.trim() && l.url.length <= 300 && !/\s/.test(l.url) && !!enderecoLoja(l.url, 'a') && !l.url.includes('SEU-CODIGO');
/** A Amazon exige esta frase no site de quem participa do programa. */
export const temAmazon = (lojas: Loja[]) => lojas.some(l => /(^|\.)(amazon\.com(\.br)?|amzn\.to)$/.test((() => { try { return new URL(l.url.replaceAll('{anime}', 'a')).hostname; } catch { return ''; } })()));
