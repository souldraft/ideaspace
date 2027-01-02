// Ideaspace — error screen and start-up. Loaded as a classic script, in order, by index.html (all files share one global scope).
/* ---------- if something goes wrong, say so instead of showing a blank page ---------- */
let started = false;
function showFatal(err, hint) {
  if (document.querySelector('.fatal')) return;
  const msg = String((err && (err.message || err.name)) || err || 'Unknown error').slice(0, 300);
  const where = SAVE_MODE ? 'Save window' : 'App';
  const stack = String(err && err.stack || '').split('\n').slice(0, 4).join('\n');
  const details = [`${where} problem in Ideaspace ${APP_VERSION}`, '', 'Error: ' + msg, stack, '', 'Browser: ' + navigator.userAgent].join('\n');
  document.body.className = 'savemode'; document.body.innerHTML = '';
  document.body.append(h('div', { class: 'sv fatal' }, h('div', { class: 'sv-card', style: 'text-align:center;padding:26px 22px' },
    h('div', { style: 'font-size:34px' }, '⚠️'),
    h('h2', { style: 'margin:8px 0 6px' }, 'Ideaspace couldn’t open'),
    h('p', { style: 'color:var(--muted);margin:0 0 10px' }, hint || 'Something went wrong while starting. Your boards are not lost.'),
    h('pre', { style: 'white-space:pre-wrap;text-align:left;background:#f6f4f1;border-radius:8px;padding:10px;font-size:12px;margin:0 0 16px' }, msg),
    h('div', { style: 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap' },
      h('button', { class: 'btn pri', onclick: () => location.reload() }, 'Try again'),
      h('a', { class: 'btn', style: 'display:inline-flex;align-items:center;text-decoration:none', target: '_blank', rel: 'noopener', href: `${LINKS.support}/new?title=${encodeURIComponent(where + ' problem: ' + msg.slice(0, 80))}&body=${encodeURIComponent(details)}` }, 'Report this problem')))));
}
window.addEventListener('error', e => { if (!started) showFatal(e.error || e.message); });
window.addEventListener('unhandledrejection', e => { if (!started) showFatal(e.reason); });
/* #92: a slow start is not a failed start. After 8 s a small note says it's still opening (the page is left alone);
   the error page only comes if storage itself hasn't answered after 30 s (another tab holding it, a stuck upgrade).
   Once storage has answered, a slow load just takes its time. */
let bootStage = 'open', bootSlow = null;
const bootSlowNote = () => {
  if (started || bootSlow || !document.body) return;
  bootSlow = h('div', { id: 'bootSlow', role: 'status' }, h('b', {}, 'Still opening your boards…'),
    h('span', {}, bootStage === 'open' ? ' Storage is slow to answer. If another Ideaspace tab or window is open, close it.' : ' This computer is busy; it can take a little longer.'),
    h('button', { class: 'btn', type: 'button', onclick: () => location.reload() }, 'Try again'));
  document.body.append(bootSlow);
};
const storageWatch = (waited = 8000) => {
  if (started) return;
  if (store.migrating) return setTimeout(() => storageWatch(waited), 4000); // a storage upgrade in progress gets more time
  bootSlowNote();
  if (bootStage === 'open' && waited >= 30000) return showFatal('Storage did not answer', 'Ideaspace couldn’t open its storage in this browser. Close other Ideaspace tabs or windows and press Try again.');
  if (bootStage === 'open') setTimeout(() => storageWatch(waited + 4000), 4000);
};
setTimeout(storageWatch, 8000);

/* ---------- boot ---------- */
(async () => {
  try {
    await store.open(); bootStage = 'load';
    if (!SAVE_MODE) slidesMovedN = await moveSlides(); // slides on boards -> decks in the Slides tool (once; again after an import)
    S = (await store.load()) || seed();
    if (!S.cards) S = seed();
    S = migrate(S);
    Object.values(S.cards).forEach(c => { maxZ = Math.max(maxZ, c.z || 0); });
    await startEngine();
    if (!SAVE_MODE) autoRecover(S); // #176: a change made just before the window was closed
    await saveNow('load');
    if (SAVE_MODE && await moveSaveAway()) { started = true; return; } // #185
    if (SAVE_MODE) initSaveView(); else { initApp(); afterStart(); setTimeout(slidesStartNote, 1200); refreshBacklinks(); }
    if (!SAVE_MODE) autoStart().catch(e => console.warn(e));
    started = true; bootStage = 'done'; if (bootSlow) { bootSlow.remove(); bootSlow = null; }
    if (!SAVE_MODE) setTimeout(storageNotices, 400);
    if (store.v2) setTimeout(() => store.v2.pruneOps(Date.now() - 30 * 864e5).then(() => store.v2.gcAssets()).catch(e => console.warn('log tidy-up', e)), 8000); // the log keeps 30 days
  } catch (e) { console.error(e); showFatal(e); }
})();
