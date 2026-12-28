/** Calendário das missões e do bolão, sempre no horário de Brasília. */
const DIA = 86_400_000, FUSO = 3 * 3_600_000;
export function semanaDe(agora: number) {
 const local = agora - FUSO, hoje = Math.floor(local / DIA), segunda = hoje - ((new Date(local).getUTCDay() + 6) % 7);
 return { chave: new Date(segunda * DIA).toISOString().slice(0, 10), inicio: segunda * DIA + FUSO, fim: (segunda + 7) * DIA + FUSO, numero: Math.floor((segunda - 4) / 7) };
}
const inicioDe = (ano: number, trimestre: number) => Date.UTC(ano, trimestre * 3, 1) + FUSO;
export type Temporada = { chave: string; nome: string; inicio: number; fim: number };
export function temporadaPor(chave: string): Temporada {
 const [ano, t] = [Number(chave.slice(0, 4)), Number(chave.slice(6)) - 1];
 return { chave, nome: `${['Inverno', 'Primavera', 'Verão', 'Outono'][t]} ${ano}`, inicio: inicioDe(ano, t), fim: inicioDe(ano, t + 1) };
}
export function temporadaDe(agora: number) { const d = new Date(agora - FUSO); return temporadaPor(`${d.getUTCFullYear()}-T${Math.floor(d.getUTCMonth() / 3) + 1}`); }
/** No primeiro mês ainda vale apostar na temporada atual; depois, só na próxima. */
export function temporadaAberta(agora: number): Temporada & { fechaEm: number } {
 const atual = temporadaDe(agora), prazo = 31 * DIA;
 const alvo = agora < atual.inicio + prazo ? atual : temporadaDe(atual.fim + DIA);
 return { ...alvo, fechaEm: alvo.inicio + prazo };
}

const ESTACOES: Record<string, string> = { T1: 'inverno', T2: 'primavera', T3: 'verao', T4: 'outono' };
/** A estação dá nome à borda exclusiva do desafio: AAAA-T1 é o inverno. */
export const estacaoDe = (chave: string) => ESTACOES[chave.slice(-2)] || 'outono';
