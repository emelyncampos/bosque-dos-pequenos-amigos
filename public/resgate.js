/*
 * Resgate de aparelhos presos numa versão de até 27/12/2026. Roda dentro do service worker.
 * Aquelas versões guardavam as vozes no pacote obrigatório, e algumas não sabiam trocar de versão sozinhas.
 * Só nelas, a versão nova assume na hora e reabre o jogo. Nas outras, quem decide é src/app/update.ts.
 */
(function () {
  var rescue = caches.keys().then(function (names) {
    return Promise.all(names.filter(function (n) { return n.indexOf('precache') >= 0; }).map(function (n) {
      return caches.open(n).then(function (c) { return c.keys(); });
    }));
  }).then(function (lists) {
    return lists.some(function (keys) { return keys.some(function (r) { return /\.(mp3|webp|task)(\?|$)/.test(r.url); }); });
  }).catch(function () { return false; });

  self.addEventListener('install', function (e) {
    e.waitUntil(rescue.then(function (old) { if (old) return self.skipWaiting(); }));
  });
  self.addEventListener('activate', function (e) {
    e.waitUntil(rescue.then(function (old) {
      if (!old) return;
      return self.clients.claim().then(function () { return self.clients.matchAll({ type: 'window' }); }).then(function (pages) {
        // Sem esperar: a página só reabre depois que esta ativação termina.
        pages.forEach(function (p) { p.navigate(p.url).catch(function () {}); });
      });
    }));
  });
})();
