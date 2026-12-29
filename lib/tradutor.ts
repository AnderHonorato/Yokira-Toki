/** Monta a função que traduz um texto pronto da tela. Chaves com {} valem para qualquer trecho naquele lugar. */
type Molde = { re: RegExp; pista: string; destino: string; solto: boolean; peso: number };
const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function montarTradutor(dicionario: Record<string, string>) {
 const exatos = new Map<string, string>(), moldes: Molde[] = [], feitos = new Map<string, string | null>(), saidas = new Set<string>();
 for (const [de, para] of Object.entries(dicionario)) {
  if (!de.includes('{}')) { exatos.set(de, para); continue; }
  const partes = de.split('{}'), letras = partes.join('').replace(/[^\p{L}]/gu, '');
  moldes.push({ re: new RegExp(`^${partes.map(escapar).join('(.*?)')}$`, 'u'), pista: partes.reduce((a, b) => b.length > a.length ? b : a, ''), destino: para, solto: letras.length >= 6, peso: partes.join('').length });
 }
 // O molde com mais texto próprio vence.
 moldes.sort((a, b) => b.peso - a.peso);
 /** "Ação e Aventura" dentro de uma frase. */
 const trecho = (t: string) => { const n = t.trim(), direto = exatos.get(n); if (direto !== undefined) return direto; const p = n.split(' e '); return p.length > 1 && p.every(x => exatos.has(x)) ? p.map(x => exatos.get(x)).join(` ${exatos.get('e') ?? 'e'} `) : t; };
 const conhecido = (t: string) => { const n = t.trim(); return !n || /^[\d.,:%/+\s-]+$/.test(n) || exatos.has(n); };
 function traduzir(n: string): string | null {
  const direto = exatos.get(n); if (direto !== undefined) return direto;
  // "Ação · Drama", "Ação / Drama" e "Ação, Rara": cada parte por si, quando todas são do site.
  for (const s of [' · ', ' / ', ', ']) if (n.includes(s)) { const p = n.split(s); if (p.every(x => exatos.has(x))) return p.map(x => exatos.get(x)).join(s); }
  for (const m of moldes) {
   if (!n.includes(m.pista)) continue;
   const r = m.re.exec(n); if (!r) continue;
   const trechos = r.slice(1);
   // Moldes curtos, como "{} de {}", só valem com números ou palavras do próprio site: assim não mexem em frases de gente.
   if (!m.solto && !trechos.every(conhecido)) continue;
   let i = 0; return m.destino.replace(/\{\}/g, () => { return trecho(trechos[i++] ?? ''); });
  }
  return null;
 }
 return (texto: string): string | null => {
  const n = texto.replace(/\s+/g, ' ').trim();
  if (n.length < 2 || n.length > 400 || !/\p{L}/u.test(n)) return null;
  // A página avisa também sobre o texto que acabamos de trocar: ele não passa de novo.
  if (saidas.has(n)) return null;
  let r = feitos.get(n);
  if (r === undefined) { r = traduzir(n); if (feitos.size > 4000) feitos.clear(); feitos.set(n, r); if (r !== null && !exatos.has(r)) saidas.add(r); }
  if (r === null || r === n) return null;
  return (/^\s/.test(texto) ? ' ' : '') + r + (/\s$/.test(texto) ? ' ' : '');
 };
}
