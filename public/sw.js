/**
 * Service worker do VetAxis (necessário para o app ser instalável).
 * Não guarda dados da clínica nem respostas da API: tudo vem sempre da rede.
 * Só quando a navegação falha por falta de internet, mostra a página offline.
 */
const CACHE = 'vetaxis-offline-v1';
const OFFLINE = '/offline.html';
const ARQUIVOS = [OFFLINE, '/assets/img/pwa/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ARQUIVOS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return; // API, scripts e imagens: comportamento normal
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE)));
});
