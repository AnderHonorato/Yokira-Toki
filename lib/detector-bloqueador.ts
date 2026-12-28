/**
 * Detecta bloqueadores por três caminhos independentes. Um só não basta: uBlock e AdGuard
 * trocam o script do Google por um arquivo falso que "carrega" normalmente, o Brave corta a
 * rede sem esconder elementos, e bloqueadores por DNS não tocam em nada da página.
 */
export type SinalBloqueio = { id: 'rede' | 'arquivos' | 'elementos'; nome: string; bloqueado: boolean | null; detalhe: string };
export type Diagnostico = { bloqueado: boolean; sinais: SinalBloqueio[] };

const SCRIPT = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';
const esperar = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const comPrazo = (ms: number) => typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(ms) : undefined;

async function siteAcessivel() {
  try { return (await fetch('/marca/emblema-32.png', { cache: 'no-store', signal: comPrazo(6000) })).ok; } catch { return false; }
}

async function testarRede(): Promise<SinalBloqueio> {
  const base = { id: 'rede', nome: 'Script do Google' } as const;
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    try {
      const r = await fetch(SCRIPT, { signal: comPrazo(8000) });
      // Status 0/erro do Google não prova nada; já o arquivo falso tem poucos caracteres.
      if (!r.url.startsWith('https://pagead2.googlesyndication.com/')) return { ...base, bloqueado: true, detalhe: 'Trocado por um arquivo falso' };
      if (!r.ok) return { ...base, bloqueado: null, detalhe: `Google respondeu ${r.status}` };
      const falso = (await r.text()).length < 5000;
      return { ...base, bloqueado: falso, detalhe: falso ? 'Trocado por um arquivo falso' : 'Carregou de verdade' };
    } catch {
      try {
        await fetch(SCRIPT, { mode: 'no-cors', signal: comPrazo(8000) });
        return { ...base, bloqueado: null, detalhe: 'Sem conclusão' };
      } catch { /* Uma falha isolada pode ser oscilação da rede: tenta de novo. */ }
    }
    await esperar(900);
  }
  const acessivel = await siteAcessivel();
  return { ...base, bloqueado: acessivel ? true : null, detalhe: acessivel ? 'Conexão recusada' : 'Sem internet' };
}

async function testarArquivos(): Promise<SinalBloqueio> {
  const base = { id: 'arquivos', nome: 'Arquivos com nome de anúncio' } as const;
  const marca = `?v=${Date.now()}`;
  const imagem = new Promise<boolean>(ok => {
    const i = new Image();
    i.onload = () => ok(i.naturalWidth !== 32); // Substituta costuma ser um pixel vazio.
    i.onerror = () => ok(true);
    i.src = '/advertising/banners/apoio.png' + marca;
  });
  const script = new Promise<boolean>(ok => {
    const janela = window as unknown as { __yokiraApoio?: number };
    delete janela.__yokiraApoio;
    const s = document.createElement('script');
    const fim = (falhou: boolean) => { s.remove(); ok(falhou || janela.__yokiraApoio !== 1); };
    s.onload = () => fim(false);
    s.onerror = () => fim(true);
    s.src = '/js/flyad.js' + marca;
    document.head.appendChild(s);
  });
  const resultado = await Promise.race([Promise.all([imagem, script]), esperar(8000).then(() => null)]);
  if (!resultado) return { ...base, bloqueado: null, detalhe: 'Demorou demais' };
  const barrado = resultado.some(Boolean);
  if (barrado && !await siteAcessivel()) return { ...base, bloqueado: null, detalhe: 'Sem internet' };
  return { ...base, bloqueado: barrado, detalhe: barrado ? 'Barrados' : 'Carregaram' };
}

async function testarElementos(): Promise<SinalBloqueio> {
  const base = { id: 'elementos', nome: 'Espaços de anúncio' } as const;
  // Uma classe por isca: as listas escondem nomes diferentes.
  const iscas = ['adsbygoogle', 'AdSense', 'ad-slot', 'google-ad', 'sponsored-ad', 'ads-banner', 'adsbox'].map(classe => {
    const e = document.createElement('div');
    e.className = classe;
    e.setAttribute('aria-hidden', 'true');
    e.style.cssText = 'display:block;position:absolute;left:-9999px;top:0;width:300px;height:250px';
    e.textContent = '\u00a0';
    document.body.appendChild(e);
    return e;
  });
  const escondida = (e: HTMLElement) => {
    const s = getComputedStyle(e);
    return !e.isConnected || e.offsetHeight === 0 || s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0';
  };
  let achou = false;
  // As regras visuais chegam depois do elemento, em tempos diferentes para cada bloqueador.
  for (let i = 0; i < 10 && !achou; i++) { await esperar(200); achou = iscas.some(escondida); }
  iscas.forEach(e => e.remove());
  return { ...base, bloqueado: achou, detalhe: achou ? 'Escondidos' : 'Visíveis' };
}

export async function diagnosticarBloqueador(): Promise<Diagnostico> {
  const sinais = await Promise.all([testarRede(), testarArquivos(), testarElementos()]);
  return { sinais, bloqueado: sinais.some(s => s.bloqueado === true) };
}

/** Versão rápida: responde assim que o primeiro caminho confirmar o bloqueio. */
export async function temBloqueador(): Promise<boolean> {
  if (!navigator.onLine) return false;
  const testes = [testarRede(), testarArquivos(), testarElementos()];
  return new Promise(ok => {
    let faltam = testes.length;
    testes.forEach(t => void t.then(s => { if (s.bloqueado) ok(true); }, () => {}).finally(() => { if (--faltam === 0) ok(false); }));
  });
}
