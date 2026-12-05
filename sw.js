/* App Meu Trajeto - service worker: guarda o app no celular para abrir sem internet.
   Ao mudar qualquer arquivo do app, aumente o numero da VERSAO para os celulares baixarem a nova. */
var VERSAO = 'mt-app-v3';
var MAPA = 'mt-mapa';
var LIMITE_MAPA = 600;
var ARQUIVOS = [
  './', './index.html', './manifest.webmanifest', './leaflet.js', './leaflet.css', './fontes.css',
  './barlow-400.woff2', './barlow-500.woff2', './barlow-600.woff2', './barlow-700.woff2',
  './barlow-condensed-600.woff2', './barlow-condensed-700.woff2', './barlow-condensed-800.woff2',
  './brasao-insanos.webp', './brasao-regional.webp',
  './icone-180.png', './icone-192.png', './icone-512.png', './icone-maskable-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) { return c.addAll(ARQUIVOS.map(function (u) { return new Request(u, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (nomes) {
    return Promise.all(nomes.filter(function (n) { return n !== VERSAO && n !== MAPA; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

function comPrazo(promessa, ms) {
  return new Promise(function (ok, erro) {
    var t = setTimeout(function () { erro(new Error('prazo')); }, ms);
    promessa.then(function (r) { clearTimeout(t); ok(r); }, function (e) { clearTimeout(t); erro(e); });
  });
}

function aparar(cache) {
  cache.keys().then(function (k) { if (k.length > LIMITE_MAPA) { for (var i = 0; i < k.length - LIMITE_MAPA; i++) cache.delete(k[i]); } });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  /* Pedacos do mapa ja vistos ficam guardados (ate 600) para aparecer sem internet. */
  if (url.hostname === 'tile.openstreetmap.org') {
    e.respondWith(caches.open(MAPA).then(function (c) {
      return c.match(req).then(function (achou) {
        var rede = fetch(req).then(function (r) { if (r && r.ok) { c.put(req, r.clone()); aparar(c); } return r; });
        return achou || rede;
      });
    }));
    return;
  }

  if (url.origin !== self.location.origin) return; /* buscas de cidade e de rota: so com internet */

  /* A pagina: tenta a internet por 4 s (para pegar atualizacao); sem sinal, abre a guardada. */
  if (req.mode === 'navigate') {
    e.respondWith(comPrazo(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }), 4000).then(function (r) {
      if (r && r.ok) { var copia = r.clone(); caches.open(VERSAO).then(function (c) { c.put('./index.html', copia); }); }
      return r;
    }).catch(function () {
      return caches.match('./index.html');
    }));
    return;
  }

  /* Demais arquivos do app: primeiro o guardado. */
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (achou) { return achou || fetch(req); }));
});
