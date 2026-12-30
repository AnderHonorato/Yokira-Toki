import { MODOS } from './jogos-regras';
export type Notificacao = {
    id: string; tipo: 'conquista' | 'nivel' | 'amizade' | 'aviso'; titulo: string; descricao: string; destino: string;
    badgeId?: string | null;
    criadoEm: number; lidaEm: number | null; celebradaEm: number | null;
    /** Começo do evento que gerou o aviso: escolhe o ícone do sino. */
    origem?: string;
};
/** Só destinos internos conhecidos; não interpreta URLs, HTML ou protocolos do payload. */
export function origemNotificacao(destino: unknown): { pagina: string; params: Record<string, string>; caminho: string } {
    const padrao = { pagina: 'perfil', params: {}, caminho: '/?p=perfil' };
    if (typeof destino !== 'string' || !destino.startsWith('/?p=') || destino.length > 400) return padrao;
    const url = new URL(destino, 'https://yokira.invalid');
    if (url.origin !== 'https://yokira.invalid' || url.pathname !== '/' || url.hash) return padrao;
    const pagina = url.searchParams.get('p') || '';
    const permitidos: Record<string, string[]> = { perfil: ['plano'], forum: ['post'], jogos: ['modo'], listas: ['editar', 'post'], amizades: ['aba'], salas: ['convite'], sala: ['salaId'], player: ['id', 'episodio'],
        colecoes: ['lista'], 'perfil-publico': ['handle'], descobrir: ['aba'], clubes: ['id'], titulo: ['id'],
        admin: ['s', 'alvo'], inicio: [], catalogo: [], agenda: [], comunidade: [], chat: ['com'], tier: ['id'], top100: [], editorial: [] };
    if (!Object.hasOwn(permitidos, pagina)) return padrao;
    const params: Record<string, string> = {};
    for (const [nome, valor] of url.searchParams) {
        if (nome === 'p') continue;
        if (!permitidos[pagina].includes(nome) || !(pagina === 'admin' ? /^[a-zA-Z0-9:_-]{1,200}$/ : /^[a-zA-Z0-9_-]{1,160}$/).test(valor)) return padrao;
        if (nome === 'modo' && !(MODOS as readonly string[]).includes(valor)) return padrao;
        if (nome === 'aba' && pagina === 'descobrir' && !['hoje', 'semana', 'mata', 'missoes', 'temporada', 'bolao', 'pedidos', 'retrospectiva'].includes(valor)) return padrao;
        if (nome === 'aba' && pagina === 'amizades' && !['amigos','recebidas','enviadas','bloqueados'].includes(valor)) return padrao;
        params[nome] = valor;
    }
    return { pagina, params, caminho: '/?' + new URLSearchParams({ p: pagina, ...params }).toString() };
}

export type GrupoAviso = { chave: string; itens: Notificacao[]; ultimo: Notificacao; titulo: string; descricao: string; destino: string; naoLida: boolean; nivel: number };
/** Cada um destes conta uma história própria e nunca entra em resumo. */
const SOZINHOS = ['pagou', 'falha', 'falhas', 'comunicado', 'carta', 'apoio', 'apoio-recusado', 'plano-fim', 'plano-acabou', 'plano-lembrete', 'desafio', 'video-ok'];
const numeroDe = (t: string) => Number(t.match(/\d+/)?.[0] || 0);
const juntar = (l: (string | number)[]) => l.length < 2 ? String(l[0] ?? '') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`;
/** Avisos parecidos viram uma linha só. Só se juntam os que levam ao mesmo lugar, para o clique nunca esconder um destino. */
export function resumirNotificacoes(lista: Notificacao[]): GrupoAviso[] {
    const grupos = new Map<string, Notificacao[]>();
    for (const n of lista) {
        const chave = n.tipo === 'nivel' || n.tipo === 'conquista' ? n.tipo : n.tipo === 'amizade' ? n.titulo
            : SOZINHOS.includes(n.origem || '') ? n.id : n.origem === 'episodio' ? n.titulo : `${n.origem}|${n.titulo}|${n.destino}`;
        const g = grupos.get(chave); if (g) g.push(n); else grupos.set(chave, [n]);
    }
    return [...grupos].map(([chave, itens]) => {
        const total = itens.length, ultimo = itens.reduce((a, b) => b.criadoEm > a.criadoEm ? b : a);
        let { titulo, descricao, destino } = ultimo, nivel = 0;
        if (ultimo.tipo === 'nivel') {
            nivel = Math.max(...itens.map(n => numeroDe(n.titulo)));
            titulo = 'Você subiu de nível'; descricao = `Nível ${nivel}`;
        } else if (total > 1 && ultimo.tipo === 'conquista') {
            titulo = `${total} emblemas conquistados`; descricao = juntar(total > 3 ? [itens[0].titulo, itens[1].titulo, `mais ${total - 2}`] : itens.map(n => n.titulo));
        } else if (total > 1 && ultimo.origem === 'episodio') {
            const porNumero = [...itens].sort((a, b) => numeroDe(a.descricao) - numeroDe(b.descricao));
            titulo = titulo.replace('Episódio novo de', 'Episódios novos de'); destino = porNumero[0].destino;
            descricao = total > 4 ? `Do ${numeroDe(porNumero[0].descricao)} ao ${numeroDe(porNumero[total - 1].descricao)}` : `Episódios ${juntar(porNumero.map(n => numeroDe(n.descricao)))}`;
        }
        return { chave, itens, ultimo, titulo, descricao, destino, nivel, naoLida: itens.some(n => n.lidaEm === null) };
    }).sort((a, b) => b.ultimo.criadoEm - a.ultimo.criadoEm);
}
