/* Guarda só arte, fontes e ícones. Páginas, contas e respostas da API vêm sempre da rede. */
const CACHE = 'yokira-1', FORA = '/fora-do-ar.html', ARTE = /^\/(emblemas|marca|fontes|arte)\/.+\.(webp|png|avif|svg|woff2?)$/;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll([FORA, '/marca/app-192.png'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(n => Promise.all(n.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
 const url = new URL(e.request.url);
 if (e.request.method !== 'GET' || url.origin !== location.origin) return;
 if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.match(FORA))); return; }
 if (!ARTE.test(url.pathname)) return;
 e.respondWith(caches.open(CACHE).then(async c => {
  const salvo = await c.match(e.request), nova = fetch(e.request).then(r => { if (r.status === 200) c.put(e.request, r.clone()); return r; });
  if (salvo) { e.waitUntil(nova.catch(() => {})); return salvo; }
  return nova;
 }));
});
/* Tocar no aviso volta para o Yōkira já aberto. */
self.addEventListener('notificationclick', e => {
 e.notification.close();
 const destino = new URL(e.notification.data || '/', location.origin);
 e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(j => { const aberta = j.find(c => new URL(c.url).origin === location.origin); return aberta ? aberta.focus() : clients.openWindow(destino.origin === location.origin ? destino.href : '/'); }));
});
