// Guarda o app no tablet para abrir sem internet.
var C = 'apconf-2';
var ARQS = ['./', 'index.html', 'codec.js', 'manifest.json'];
self.addEventListener('install', function(e){ e.waitUntil(caches.open(C).then(function(c){ return c.addAll(ARQS); })); self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k !== C; }).map(function(k){ return caches.delete(k); })); }).then(function(){ return self.clients.claim(); })); });
// rede primeiro (pega versão nova), cache se estiver sem internet
self.addEventListener('fetch', function(e){
  e.respondWith(fetch(e.request).then(function(r){ var c = r.clone(); caches.open(C).then(function(k){ k.put(e.request, c); }); return r; })
    .catch(function(){ return caches.match(e.request); }));
});
