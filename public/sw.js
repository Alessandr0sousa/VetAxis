/**
 * Service worker do Vetlume (necessário para o app ser instalável e para as notificações push).
 * Não guarda dados da clínica nem respostas da API: tudo vem sempre da rede.
 * Só quando a navegação falha por falta de internet, mostra a página offline.
 */
const CACHE = 'vetlume-offline-v2';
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

/**
 * Notificações push (lembretes de agendamento e de vencimento do plano do veterinário autônomo).
 * A API manda {title, body, url, tag}; tocar na notificação abre (ou traz para a frente) o Vetlume nessa tela.
 */
self.addEventListener('push', (event) => {
  let dados = {};
  try {
    dados = event.data ? event.data.json() : {};
  } catch {
    dados = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    self.registration.showNotification(dados.title || 'Vetlume', {
      body: dados.body || '',
      icon: '/assets/img/pwa/icon-192.png',
      badge: '/assets/img/pwa/icon-192.png',
      tag: dados.tag || undefined,
      data: { url: dados.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
      const aberta = janelas.find((j) => new URL(j.url).origin === self.location.origin);
      if (aberta) return aberta.focus().then(() => aberta.navigate(url)).catch(() => self.clients.openWindow(url));
      return self.clients.openWindow(url);
    }),
  );
});
