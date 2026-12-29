/** Aspas em tudo e apóstrofo antes do que o Excel leria como fórmula. */
const celula = (v: unknown) => { const t = String(v ?? ''); return `"${(typeof v !== 'number' && /^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replaceAll('"', '""')}"`; };
/** Ponto e vírgula e marca de codificação: abre direto no Excel em português. */
export function montarPlanilha(linhas: Record<string, unknown>[]) {
 if (!linhas.length) return '';
 const colunas = Object.keys(linhas[0]); return '\uFEFF' + [colunas.map(celula).join(';'), ...linhas.map(l => colunas.map(c => celula(l[c])).join(';'))].join('\r\n');
}
