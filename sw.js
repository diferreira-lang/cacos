'use strict';
/* Modo offline do Cacos.
   Com rede, usa sempre a versão mais recente e guarda uma cópia.
   Sem rede (ou com rede muito lenta), abre a cópia guardada. */
const CACHE = 'cacos-v1';
const FICHEIROS = [
  './',
  'manifest.webmanifest',
  'icones/icone-192.png',
  'icones/icone-512.png',
  'icones/icone-mascara-512.png',
  'icones/icone-apple-180.png'
];
const ESPERA_REDE = 2500; // ms

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(FICHEIROS.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(nomes => Promise.all(nomes.filter(n => n.startsWith('cacos-') && n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Qualquer abertura da app (./, index.html, ?origem=…) usa a mesma página
  const chave = e.request.mode === 'navigate' ? new URL('./', self.registration.scope).href : url.href;

  // 'no-store' evita ficar à espera de um pedido anterior que tenha encravado
  const daRede = fetch(chave, { cache: 'no-store' }).then(async r => {
    if (r.ok) await (await caches.open(CACHE)).put(chave, r.clone());
    return r;
  });
  e.waitUntil(daRede.catch(() => {}));
  e.respondWith(responder(chave, daRede));
});

async function responder(chave, daRede) {
  const guardada = await caches.match(chave);
  if (!guardada) return daRede;
  const limite = new Promise(r => setTimeout(r, ESPERA_REDE));
  const r = await Promise.race([daRede.catch(() => null), limite]);
  return r && r.ok ? r : guardada;
}
