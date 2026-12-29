'use client';
type Desafio = { tipo: 'turnstile'; chave: string } | { tipo: 'proprio'; desafio: string; dificuldade: number };
type Turnstile = { render(el: HTMLElement, o: Record<string, unknown>): string; remove(id: string): void };
const AJUDANTE = `onmessage=async e=>{const{desafio,dificuldade}=e.data,t=new TextEncoder();for(let i=0;;i+=256){const r=await Promise.all(Array.from({length:256},(_,k)=>crypto.subtle.digest('SHA-256',t.encode(desafio+':'+(i+k)))));const k=r.findIndex(b=>!(new DataView(b).getUint32(0)>>>(32-dificuldade)));if(k>=0){postMessage(i+k);return}}}`;
const pedir = (uso: string) => fetch('/api/yokira?acao=captcha&uso=' + uso, { cache: 'no-store' }).then(async r => { const d = await r.json() as Desafio & { erro?: string }; if (!r.ok) throw new Error(d.erro); return d; });
/** A conta roda fora da tela principal, então nada trava enquanto a pessoa espera. */
function resolver(desafio: string, dificuldade: number) {
 return new Promise<string>((ok, falha) => {
  const url = URL.createObjectURL(new Blob([AJUDANTE], { type: 'text/javascript' })), w = new Worker(url), fim = () => { w.terminate(); URL.revokeObjectURL(url); };
  w.onmessage = e => { fim(); ok(`${desafio}:${e.data}`); }; w.onerror = () => { fim(); falha(new Error('A verificação não abriu. Atualize a página e tente de novo.')); };
  w.postMessage({ desafio, dificuldade });
 });
}
async function turnstile(chave: string, caixa: HTMLElement) {
 const janela = window as unknown as { turnstile?: Turnstile };
 if (!janela.turnstile) await new Promise<void>((ok, falha) => { const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = () => ok(); s.onerror = () => falha(new Error('A verificação foi bloqueada no seu navegador.')); document.head.appendChild(s); });
 caixa.scrollIntoView({ block: 'center', behavior: 'smooth' });
 return new Promise<string>((ok, falha) => { const id = janela.turnstile!.render(caixa, { sitekey: chave, theme: 'auto', language: document.documentElement.lang.toLowerCase() || 'pt-br', size: 'flexible', callback: (v: string) => { ok(v); setTimeout(() => janela.turnstile?.remove(id)); }, 'error-callback': () => { janela.turnstile?.remove(id); falha(new Error('Não deu para verificar. Tente de novo.')); } }); });
}
export async function provarHumano(caixa: HTMLElement, uso: 'entrar' | 'cadastro') { const d = await pedir(uso); return d.tipo === 'turnstile' ? turnstile(d.chave, caixa) : resolver(d.desafio, d.dificuldade); }
