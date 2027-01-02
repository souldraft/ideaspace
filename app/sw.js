// Ideaspace offline support: keeps a copy of the app so it opens without internet.
// Your boards are not stored here; they live in the browser's own storage.
const CACHE = 'ideaspace-2.12.7-step2-150';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './css/app.css',
  './css/skin.css',
  './vendor/qrcode/qrcode.js',
  './vendor/fonts/InterVariable.woff2',
  './vendor/fonts/InstrumentSerif-Regular.woff2',
  './vendor/fonts/InstrumentSerif-Italic.woff2',
  './js/motion.js', './js/core.js',
  './js/board.js',
  './js/panels.js', './js/updates.js', './js/autosave.js',
  './js/tools.js',
  './js/export.js',
  './js/extras.js',
  './js/safety.js',
  './js/files.js',
  './js/filesets.js',
  './js/templates.js',
  './js/savepopup.js',
  './js/boot.js',
  './js/storage-ui.js',
  './js/move.js',
  './js/views.js',
  './js/toolhost.js',
  './js/cardrail.js',
  './js/boards.js',
  './js/slides.js',
  './js/deckrail.js',
  './js/outline.js',
  './js/map.js',
  './js/maprail.js',
  './js/page.js',
  './js/pagerail.js',
  './js/collab.js',
  './js/clipshare.js',
  './js/deckexport.js',
  './js/toolsearch.js',
  './js/shortcuts.js',
  './js/focus.js',
  './js/peek.js',
  './js/recent.js',
  './js/draft.js',
  './js/copyai.js',
  './js/chrome.js',
  './js/bridge.js',
  './js/model/types.js',
  './js/model/validate.js',
  './js/model/tools.js',
  './js/model/secrets.js',
  './js/store/convert.js',
  './js/store/store.js',
  './js/store/v3.js',
  './js/store/desktop.js',
  './js/io/format.js',
  './js/io/legacy.js',
  './js/io/sharecode.js',
  './js/ops/ops.js',
  './js/ops/engine.js',
  './js/layout/tree.js',
];
// tools/check-sw.mjs fails the tests if a file in app/css or app/js is missing here.

self.addEventListener('install', e => {
  // #82: fetch fresh copies (cache: 'reload'), so a new version never mixes in files the browser cached from the old one
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function retire() { caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k)))).then(() => self.registration.unregister()).catch(() => {}); }

// Network first (so updates arrive right away), the saved copy when offline.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.endsWith('/version.json')) return; // #173: always asked fresh, never answered from the saved copy
  e.respondWith(
    fetch(req).then(res => {
      // #121 domain move: a page that now redirects elsewhere (souldraft.github.io -> getideaspace.com) means this
      // address is retired, so this worker removes its copies and itself and never serves the old files again.
      if (req.mode === 'navigate' && (res.type === 'opaqueredirect' || res.redirected)) { retire(); return res; }
      if (res.ok && res.type === 'basic' && !res.redirected) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? './index.html' : req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
