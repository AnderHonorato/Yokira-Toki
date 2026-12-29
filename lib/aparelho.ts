/** Liga os avisos com o site fechado. Sem chave no servidor ou sem suporte no navegador, não faz nada. */
export async function ligarAparelho(usuarioId: string) {
 try {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
  const registro = await navigator.serviceWorker.getRegistration(); if (!registro) return;
  let inscricao = await registro.pushManager.getSubscription();
  if (!inscricao) {
   const { chave } = await (await fetch('/api/yokira?acao=aparelho-chave')).json() as { chave?: string | null }; if (!chave) return;
   inscricao = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(chave.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) });
  }
  const marca = `${usuarioId}:${inscricao.endpoint}`; if (localStorage.getItem('yokira-aparelho') === marca) return;
  const r = await fetch('/api/yokira', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'aparelho-ligar', endereco: inscricao.endpoint }) });
  if (r.ok) localStorage.setItem('yokira-aparelho', marca);
 } catch { /* O aviso dentro do site continua funcionando. */ }
}
