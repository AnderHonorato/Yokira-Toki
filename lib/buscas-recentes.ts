const CHAVE = 'yokira-buscas';
export function lerBuscas(): string[] { try { const v = JSON.parse(localStorage.getItem(CHAVE) || '[]') as unknown; return Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, 5) as string[] : []; } catch { return []; } }
export function guardarBusca(t: string) { const q = t.trim().slice(0, 60); if (q.length < 2) return; try { localStorage.setItem(CHAVE, JSON.stringify([q, ...lerBuscas().filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 5))); } catch { /* Sem armazenamento, só não lembra. */ } }
export function limparBuscas() { try { localStorage.removeItem(CHAVE); } catch { /* Nada guardado. */ } }
