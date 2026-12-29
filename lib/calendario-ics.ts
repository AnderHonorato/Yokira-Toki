import type { Exibicao } from './agenda';
const data = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
const limpo = (t: string) => t.replace(/([\\;,])/g, '\\$1').replace(/[\r\n]+/g, ' ');
/** Linhas do calendário têm no máximo 75 bytes; as maiores continuam na seguinte, com um espaço. */
const dobrar = (l: string) => { const e = new TextEncoder(); let saida = '', n = 0; for (const c of l) { const b = e.encode(c).length; if (n + b > 74) { saida += '\r\n '; n = 1; } saida += c; n += b; } return saida; };
/** Arquivo que o calendário do celular e do computador abre, com aviso 10 minutos antes. */
export function montarIcs(itens: readonly (Exibicao & { nome: string; minutos: number; link: string })[], agora: number) {
 return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yokira//Agenda//PT', 'CALSCALE:GREGORIAN', ...itens.flatMap(x => ['BEGIN:VEVENT', `UID:${x.tituloId}-${x.episodio}@yokira`, `DTSTAMP:${data(agora)}`, `DTSTART:${data(x.quando)}`, `DTEND:${data(x.quando + x.minutos * 60_000)}`, `SUMMARY:${limpo(`${x.nome} - episódio ${x.episodio}`)}`, `URL:${x.link}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Episódio novo', 'TRIGGER:-PT10M', 'END:VALARM', 'END:VEVENT']), 'END:VCALENDAR', ''].map(dobrar).join('\r\n');
}
