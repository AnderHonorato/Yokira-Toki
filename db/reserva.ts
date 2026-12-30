/**
 * Banco reserva (libSQL por HTTP). O principal manda; o reserva recebe em segundo plano o que foi gravado.
 * Se o principal bater o limite do dia, leituras e gravações passam para o reserva, que anota tudo no `_diario`.
 * Quando o principal volta, `devolver` repete nele o que foi anotado, uma vez só cada.
 * Sem RESERVA_URL e RESERVA_TOKEN, nada disso existe e o site usa só o principal.
 */
type Valor = string | number | boolean | null | undefined | ArrayBuffer | Uint8Array;
type Comando = { sql: string; args: Valor[] };
type Resultado = { results: Record<string, unknown>[]; linhas: unknown[][]; success: true; meta: { changes: number; last_row_id: number; rows_read: number; rows_written: number } };
type Celula = { type: string; value?: string | number; base64?: string };
type Hrana = { cols: { name: string }[]; rows: Celula[][]; affected_row_count: number; last_insert_rowid: string | null; rows_read?: number; rows_written?: number };
type PassoHrana = { condition?: unknown; stmt: { sql: string; args?: Celula[] } };

const paraCelula = (v: Valor): Celula => {
  if (v === null || v === undefined) return { type: 'null' };
  if (typeof v === 'boolean') return { type: 'integer', value: v ? '1' : '0' };
  if (typeof v === 'number') return Number.isSafeInteger(v) ? { type: 'integer', value: String(v) } : { type: 'float', value: v };
  if (typeof v === 'string') return { type: 'text', value: v };
  let texto = ''; for (const b of new Uint8Array(v as ArrayBuffer)) texto += String.fromCharCode(b);
  return { type: 'blob', base64: btoa(texto) };
};
const deCelula = (c: Celula): unknown => c.type === 'null' ? null : c.type === 'integer' ? Number(c.value) : c.type === 'blob' ? Uint8Array.from(atob(c.base64 || ''), x => x.charCodeAt(0)) : c.value;
const paraResultado = (r: Hrana): Resultado => {
  const linhas = r.rows.map(l => l.map(deCelula));
  return { linhas, results: linhas.map(l => Object.fromEntries(r.cols.map((c, i) => [c.name, l[i]]))), success: true, meta: { changes: r.affected_row_count, last_row_id: Number(r.last_insert_rowid) || 0, rows_read: r.rows_read || 0, rows_written: r.rows_written || 0 } };
};
export const ehLeitura = (sql: string) => { const t = sql.trimStart(); return /^(select|explain|pragma)\b/i.test(t) || (/^with\b/i.test(t) && !/\b(insert\s+(or\s+\w+\s+)?into|replace\s+into|update\s+\S+\s+set|delete\s+from)\b/i.test(t)); };
/** Erro de SQL é resposta, não queda: repetir em outro banco só esconderia o problema. */
const deSql = /SQLITE_(?!FULL|BUSY)|constraint|no such|syntax|too many|too big|datatype/i;
/** O texto do limite grátis de leituras ou de gravações do dia. */
export const acabouLimite = (erro: unknown) => /free tier daily|daily (row )?(read|write)?\s*limit/i.test(textoDoErro(erro));
const foraDoAr = (erro: unknown) => { const t = textoDoErro(erro); return !deSql.test(t) && /overloaded|exceeded (timeout|its)|was reset|network|timed? ?out|unavailable|internal error|connection lost/i.test(t); };
function textoDoErro(erro: unknown): string { const t: string[] = []; for (let e = erro, i = 0; e instanceof Error && i < 5; e = e.cause, i++) t.push(e.message); return t.join(' '); }

export class Reserva {
  private url: string; private token: string; private buscar: typeof fetch;
  constructor(url: string, token: string, buscar: typeof fetch = (...a) => fetch(...a)) { this.url = url; this.token = token; this.buscar = buscar; }
  /** Tudo em uma transação só, como o lote do principal. */
  async lote(comandos: Comando[], anotar = false): Promise<Resultado[]> {
    const passos: PassoHrana[] = [{ stmt: { sql: anotar || comandos.some(c => !ehLeitura(c.sql)) ? 'BEGIN IMMEDIATE' : 'BEGIN' } }];
    const passo = (sql: string, args: Valor[] = []) => passos.push({ condition: { type: 'ok', step: passos.length - 1 }, stmt: { sql, args: args.map(paraCelula) } });
    for (const c of comandos) passo(c.sql, c.args);
    if (anotar) passo('insert into _diario(id,em,comandos) values(?,?,?)', [crypto.randomUUID(), Date.now(), JSON.stringify(comandos.map(c => [c.sql, c.args.map(paraCelula)]))]);
    passo('COMMIT'); const fim = passos.length - 1;
    passos.push({ condition: { type: 'not', cond: { type: 'ok', step: fim } }, stmt: { sql: 'ROLLBACK' } });
    const r = await this.buscar(`${this.url}/v2/pipeline`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.token}` }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ requests: [{ type: 'execute', stmt: { sql: 'PRAGMA foreign_keys=ON' } }, { type: 'batch', batch: { steps: passos } }, { type: 'close' }] }) });
    if (!r.ok) throw new Error(`RESERVA ${r.status}`);
    const resposta = (await r.json() as { results: { type: string; error?: { message: string }; response?: { result: { step_results: (Hrana | null)[]; step_errors: ({ message: string } | null)[] } } }[] }).results[1];
    if (resposta?.type !== 'ok' || !resposta.response) throw new Error(`RESERVA ${resposta?.error?.message || 'sem resposta'}`);
    const { step_results: feitos, step_errors: erros } = resposta.response.result, erro = erros.slice(0, fim + 1).find(Boolean);
    // O mesmo nome que o principal dá, para a tela tratar igual.
    if (erro) throw new Error(`D1_ERROR: ${erro.message}: SQLITE_ERROR`);
    return feitos.slice(1, comandos.length + 1).map(x => paraResultado(x!));
  }
}
class Consulta {
  private banco: BancoDuplo; readonly sql: string; readonly args: Valor[];
  constructor(banco: BancoDuplo, sql: string, args: Valor[] = []) { this.banco = banco; this.sql = sql; this.args = args; }
  bind(...args: Valor[]) { return new Consulta(this.banco, this.sql, args); }
  all() { return this.banco.executar([this], async d => [await d.all()]).then(r => r[0]); }
  run() { return this.banco.executar([this], async d => [await d.run()]).then(r => r[0]); }
  async raw() { const r = await this.banco.executar([this], async d => [{ linhas: await d.raw() } as unknown as D1Result]); return (r[0] as unknown as Resultado).linhas; }
  async first(coluna?: string) { const l = (await this.all()).results[0] as Record<string, unknown> | undefined; return l === undefined ? null : coluna ? l[coluna] : l; }
}
const ESPERA_LIMITE = 60_000, ESPERA_FALHA = 8_000;
export class BancoDuplo {
  private paradoAte = 0; private esteveParado = false; private fila: Promise<unknown> = Promise.resolve();
  readonly principal: D1Database; readonly reserva: Reserva; private depois: (p: Promise<unknown>) => void; private agora: () => number;
  constructor(principal: D1Database, reserva: Reserva, depois: (p: Promise<unknown>) => void, agora = () => Date.now()) { this.principal = principal; this.reserva = reserva; this.depois = depois; this.agora = agora; }
  prepare(sql: string) { return new Consulta(this, sql); }
  batch(lista: Consulta[]) { return this.executar(lista, null); }
  private preparar(c: Consulta) { const p = this.principal.prepare(c.sql); return c.args.length ? p.bind(...c.args) : p; }
  async executar(lista: Consulta[], uma: ((d: D1PreparedStatement) => Promise<D1Result[]>) | null): Promise<D1Result[]> {
    const escreve = lista.some(c => !ehLeitura(c.sql));
    if (this.agora() >= this.paradoAte) {
      try {
        const r = uma ? await uma(this.preparar(lista[0])) : await this.principal.batch(lista.map(c => this.preparar(c)));
        if (escreve) this.espelhar(lista);
        if (this.esteveParado) { this.esteveParado = false; this.depois(this.devolver().catch(() => {})); }
        return r;
      } catch (erro) {
        const limite = acabouLimite(erro);
        // Numa falha passageira não dá para saber se a gravação entrou. Só a leitura vai para o reserva.
        if (!limite && (escreve || !foraDoAr(erro))) throw erro;
        if (limite) { this.paradoAte = this.agora() + ESPERA_LIMITE; this.esteveParado = true; } else this.paradoAte = 0;
        console.error('RESERVA', limite ? 'limite' : 'falha', textoDoErro(erro).slice(0, 160));
        try { return await this.reserva.lote(lista, escreve && limite) as unknown as D1Result[]; }
        catch (outro) { if (deSql.test(textoDoErro(outro))) throw outro; console.error('RESERVA', 'também falhou', textoDoErro(outro).slice(0, 160)); throw erro; }
      }
    }
    return await this.reserva.lote(lista, escreve) as unknown as D1Result[];
  }
  /** Uma de cada vez, na ordem, e sem segurar quem está esperando a página. */
  private espelhar(lista: Consulta[]) {
    this.fila = this.fila.then(() => this.reserva.lote(lista)).catch(e => console.error('RESERVA', 'cópia', textoDoErro(e).slice(0, 160)));
    this.depois(this.fila);
  }
  /** Repete no principal o que aconteceu durante a queda. A marca em `diario_feito` impede repetir duas vezes. */
  async devolver(quantos = 20): Promise<number> {
    const [pendentes] = await this.reserva.lote([{ sql: 'select id,comandos from _diario where falhou is null order by em,rowid limit ?', args: [quantos] }]);
    let feitos = 0;
    for (const { id, comandos } of pendentes.results as { id: string; comandos: string }[]) {
      const lista = JSON.parse(comandos) as [string, Celula[]][];
      try {
        await this.principal.batch([...lista.map(([sql, args]) => { const p = this.principal.prepare(sql); return args.length ? p.bind(...args.map(deCelula)) : p; }), this.principal.prepare('insert into diario_feito(id,em) values(?,?)').bind(id, this.agora())]);
      } catch (erro) {
        const t = textoDoErro(erro);
        if (/no such table: diario_feito/i.test(t) || !deSql.test(t)) return feitos;
        if (!/diario_feito\.id/i.test(t)) { console.error('RESERVA', 'devolução', t.slice(0, 160)); await this.reserva.lote([{ sql: 'update _diario set falhou=? where id=?', args: [t.slice(0, 200), id] }]); continue; }
      }
      await this.reserva.lote([{ sql: 'delete from _diario where id=?', args: [id] }]); feitos++;
    }
    return feitos;
  }
}
