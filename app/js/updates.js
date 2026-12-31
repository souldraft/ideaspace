// Ideaspace — updates (#173, decision 024). Loaded as a classic script by index.html (all files share one global scope).
// The website: app/version.json says which build is live; a newer one is loaded by itself while nobody is using this window.
// The Windows app: Ideaspace.exe asks the same file, downloads and checks the new program (desktop/updater.py); this window
// only shows how far it is, and says when it is a good moment to restart.
const UPD = { ready: false, state: 'none', version: '', notes: [], date: '', can: true, auto: true, error: '', at: 0, active: Date.now(), born: Date.now(), touched: /^#(share|join)=/.test(location.hash), busy: false, server: '' };
const UPD_IDLE = 10 * 60e3; // this long without a key, click or movement counts as "nobody is using it"
const UPD_FRESH = 3 * 60e3; // #178: a window just opened, in which nothing was clicked, typed or scrolled yet, may still get the new version.
// Not one opened with a link to a shared board or live session: the link is used up at the start, so a reload would lose it
const updFresh = () => !UPD.touched && Date.now() - UPD.born < UPD_FRESH;
const updPref = (k, def) => { try { const v = localStorage.getItem('ideaspace.' + k); return v == null ? def : v === '1'; } catch { return def; } };
const updSet = (k, on) => { try { localStorage.setItem('ideaspace.' + k, on ? '1' : '0'); } catch {} };
const updAuto = () => store.desktop ? UPD.auto : updPref('autoUpdate', true) && updPref('checkUpdates', true);
const updApi = (what, method = 'GET') => fetch('/api/update' + (what ? '?do=' + what : ''), { method, cache: 'no-store', headers: { 'X-SaveMe': '1' } });

/** Is there a newer version? Throws when it couldn't be asked. */
async function askUpdate(force) {
  if (store.desktop) {
    const r = await updApi(force ? 'check' : '', force ? 'POST' : 'GET'); if (!r.ok) throw new Error('offline');
    const d = await r.json();
    if (d.version !== APP_VERSION) { UPD.server = d.version; } // another window updated the program: this page is the old one
    Object.assign(UPD, { state: d.state, version: d.latest, notes: d.notes || [], date: d.date || '', can: d.can, auto: d.auto, error: d.error || '', ready: d.state === 'ready' });
  } else {
    const r = await fetch('version.json', { cache: 'no-store' }); if (!r.ok) throw new Error('offline');
    const d = await r.json(); if (!(d.build > 0)) throw new Error('offline');
    Object.assign(UPD, { version: String(d.version), notes: (Array.isArray(d.notes) ? d.notes : []).map(String), date: String(d.date || ''), ready: d.build > APP_BUILD, build: d.build });
    UPD.state = UPD.ready ? 'ready' : 'none';
  }
  UPD.at = Date.now(); syncUpdBtn(); return UPD;
}
async function checkUpdates(force) {
  if (!force && !(store.desktop || updAuto())) return UPD;
  try { return await askUpdate(force); } catch (e) { if (force) throw e; return UPD; }
}
function syncUpdBtn() {
  for (const b of document.querySelectorAll('.updbtn')) {
    const on = UPD.ready || !!UPD.server; b.classList.toggle('ready', on); const n = b.querySelector('.badge'); if (n) n.hidden = !on;
    b.title = on ? `Update — a new version is ready` : 'Update — you have the newest version'; b.setAttribute('aria-label', b.title);
  }
}

/** A moment when a restart disturbs nobody: the window is hidden, just opened, or untouched for a while; nothing half done. */
function updMoment() {
  if (!(document.hidden || updFresh() || Date.now() - UPD.active > UPD_IDLE)) return false;
  if (SAVE_STATE.failed || document.fullscreenElement || document.querySelector('.modal-bg, #present:not([hidden]), #dkpresent, .coach, .pop:not(.closing)')) return false;
  if (!store.desktop && FILES.links.size) return false; // a reload can take away the browser's permission to write a linked file: only when asked
  return !document.body.matches('.co-live, .co-viewer') && !(typeof CO !== 'undefined' && CO.s);
}
const updActive = () => !document.hidden && !updFresh() && Date.now() - UPD.active < UPD_IDLE; // told to Ideaspace.exe with every look for changes (panels.js), so one window can't restart it under another
/** Everything written down: the board, the open map, outline, page and deck, and linked files. False when something could not be saved. */
async function updSaved() {
  try {
    const all = store.desktop; // there a save may have failed while the program was changing places, and nothing else would try again
    if (MP.editing) mpCommit(false);
    if (MP.doc && (all || MP.saveT)) await mpSave(); if (OL.doc && (all || OL.saveT)) await olSave();
    if (PG.doc && (all || PG.saveT)) await pgSave(); if (DK.deck && (all || DK.saveT)) await saveDeck();
  } catch { return false; }
  if (saveTimer || burst || SAVE_STATE.failed) saveNow(); await saveChain;
  if (fileTimer && FILES.links.size) { clearTimeout(fileTimer); fileTimer = null; await writeAllFiles(); }
  for (let i = 0; i < 50 && fileBusy; i++) await new Promise(r => setTimeout(r, 200));
  return !autoDirty();
}
/** The last step of every update. Work done since the start is saved first; if that isn't possible, the page stays. */
async function updReload(quiet) {
  for (let i = 0; i < 20; i++) {
    if (quiet && !updMoment()) return false; // somebody came back: another time
    if (await updSaved()) { if (quiet && !updMoment()) return false; location.reload(); return true; }
    if (quiet) return false; await new Promise(r => setTimeout(r, 500));
  }
  toast('Your last change isn’t saved yet, so the update waits.'); return false;
}
async function updTick() {
  if (UPD.busy) return;
  if (Date.now() - UPD.at > (store.desktop ? (updFresh() ? 1500 : 60e3) : 15 * 60e3)) await checkUpdates();
  if (UPD.server && updMoment()) return void updReload(true);
  if (UPD.ready && UPD.can && updAuto() && updMoment()) installUpdate(true);
}

/** Saves, then starts the new version. quiet: by itself, so it does nothing unless the new version can really be had now. */
async function installUpdate(quiet) {
  if (UPD.busy) return; UPD.busy = true;
  try {
    if (UPD.server) return void await updReload(quiet);
    if (!await updSaved()) { if (!quiet) toast('Your last change isn’t saved yet, so the update waits.'); return; }
    if (quiet && !updMoment()) return; // somebody started to work while it was saving
    if (store.desktop) await updDesktop(quiet); else await updWeb(quiet);
  } finally { UPD.busy = false; }
}
async function updWeb(quiet) {
  let tried = {}; try { tried = JSON.parse(sessionStorage.getItem('ideaspace.updTried') || '{}'); } catch {}
  if (quiet && tried.build === UPD.build && Date.now() - tried.at < 30 * 60e3) return; // it didn't bring the new version last time: not again at once
  try { sessionStorage.setItem('ideaspace.updTried', JSON.stringify({ build: UPD.build, at: Date.now() })); } catch {}
  if (!quiet || updFresh()) toast('Updating Ideaspace…');
  try { // the offline copy first: it fetches every file fresh, so the reload can't mix old and new ones
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) { await reg.update(); const w = reg.installing || reg.waiting;
      if (w) await new Promise(r => { const done = () => { if (/activated|redundant/.test(w.state)) r(); }; w.addEventListener('statechange', done); done(); setTimeout(r, 30e3); }); }
  } catch {}
  if (!await updReload(quiet)) try { sessionStorage.removeItem('ideaspace.updTried'); } catch {} // given up: the next quiet moment may try again
}
async function updDesktop(quiet) {
  const r = await updApi(quiet ? 'install-quiet' : 'install', 'POST').catch(() => null);
  if (!r || !r.ok) { if (!quiet) toast('The update could not start just now. Please try again in a minute.'); return; }
  // nothing can be saved while the program changes places, so nothing can be typed or clicked either
  const veil = h('div', { class: 'modal-bg updveil', role: 'alert' }, h('div', { class: 'modal' }, h('h3', {}, 'Updating Ideaspace…'), h('p', {}, 'Your work is saved. This takes a few seconds, and Ideaspace comes back by itself.')));
  const stop = e => { e.preventDefault(); e.stopImmediatePropagation(); }, KEYS = ['keydown', 'keypress', 'beforeinput', 'paste', 'drop'];
  if (document.activeElement) document.activeElement.blur(); document.body.append(veil); KEYS.forEach(k => window.addEventListener(k, stop, true));
  const old = APP_VERSION, close = () => { veil.remove(); KEYS.forEach(k => window.removeEventListener(k, stop, true)); };
  const ping = async () => { try { return (await (await fetch('/api/ping', { cache: 'no-store' })).json()).version; } catch { return null; } };
  for (let i = 0; i < 180; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const v = await ping(); if (v && v !== old) { await updReload(); close(); return; }
    if (v) { try { await askUpdate(); if (UPD.state === 'error') break; } catch {} }
  }
  close(); await updSaved(); toast('The new version did not start, so Ideaspace stays at ' + old + '. Your boards are fine.', null, null, 9000);
}

async function openUpdates() {
  const area = h('div', { class: 'updarea' }, h('p', { class: 'muted' }, 'Looking for a newer version…'));
  const auto = h('input', { type: 'checkbox', checked: updAuto() });
  auto.addEventListener('change', async () => {
    if (!store.desktop) { updSet('autoUpdate', auto.checked); if (auto.checked) updSet('checkUpdates', true); return; }
    try { const r = await updApi(auto.checked ? 'auto-on' : 'auto-off', 'POST'); if (!r.ok) throw 0; UPD.auto = auto.checked; } catch { auto.checked = !auto.checked; toast('The setting could not be saved.'); }
  });
  const close = modal('Updates', h('div', {}, area,
    h('label', { class: 'agree plain' }, auto, h('span', {}, 'Update Ideaspace by itself when I’m not using it'))));
  const you = `Ideaspace ${APP_VERSION}`;
  const show = () => {
    auto.checked = updAuto();
    if (UPD.server) return area.replaceChildren(h('p', {}, `Ideaspace was updated to ${UPD.server} in another window. This window still shows ${APP_VERSION}.`), h('button', { class: 'btn pri updnow', onclick: () => { close(); installUpdate(); } }, ...il('refresh', 'Load the new version')));
    const notes = UPD.notes.length ? h('ul', { class: 'updnotes' }, ...UPD.notes.map(n => h('li', {}, n))) : null;
    if (UPD.state === 'downloading') return area.replaceChildren(h('p', {}, `Ideaspace ${UPD.version} is being downloaded. You can go on working.`), ...[notes].filter(Boolean));
    if (UPD.state === 'error') return area.replaceChildren(h('p', { class: 'warn' }, `Ideaspace ${UPD.version} could not be installed (${UPD.error}). You still have ${APP_VERSION}, and your boards are fine.`), updFile('Download it yourself'));
    if (!UPD.ready) return area.replaceChildren(h('p', {}, `You have the newest version, ${you}.`), ...(notes ? [h('p', { class: 'muted' }, 'New in it:'), notes] : []));
    area.replaceChildren(...[h('p', {}, store.desktop ? `Ideaspace ${UPD.version} is ready. You have ${APP_VERSION}.` : 'A new version of Ideaspace is ready.'), notes,
      UPD.can ? h('button', { class: 'btn pri updnow', onclick: () => { close(); installUpdate(); } }, ...il('refresh', store.desktop ? 'Restart and update' : 'Update now')) : updFile('Download Ideaspace ' + UPD.version)].filter(Boolean));
  };
  try { await checkUpdates(true); show(); } catch { area.replaceChildren(h('p', { class: 'warn' }, `Couldn’t look for updates just now. You have ${you}. Ideaspace tries again by itself.`)); return; }
  while (UPD.state === 'downloading' && area.isConnected) { await new Promise(r => setTimeout(r, 2000)); try { await askUpdate(); } catch {} show(); }
}
const updFile = text => h('div', {}, h('a', { class: 'btn pri', href: 'https://github.com/souldraft/ideaspace/releases/latest/download/Ideaspace.exe', target: '_blank', rel: 'noopener', style: 'display:inline-flex;text-decoration:none' }, ...il('download', text)),
  h('p', { class: 'muted' }, 'Open the downloaded Ideaspace.exe and choose Yes. Your boards stay where they are.'));

function startUpdates() {
  for (const b of document.querySelectorAll('.updbtn')) b.onclick = openUpdates;
  syncUpdBtn();
  for (const t of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) window.addEventListener(t, () => { UPD.active = Date.now(); }, { passive: true, capture: true });
  for (const t of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'beforeinput', 'paste', 'drop']) window.addEventListener(t, () => { UPD.touched = true; }, { passive: true, capture: true }); // moving the mouse isn't work yet
  try { const t = JSON.parse(sessionStorage.getItem('ideaspace.updTried') || 'null'); if (t && t.build <= APP_BUILD) { sessionStorage.removeItem('ideaspace.updTried'); setTimeout(() => toast('Ideaspace was updated.', 'What’s new', openUpdates, 6000), 1200); } } catch {}
  setTimeout(async () => {
    if (store.desktop && !updPref('checkUpdates', true)) { try { await updApi('auto-off', 'POST'); localStorage.removeItem('ideaspace.checkUpdates'); } catch {} } // the old switch, kept
    updTick(); setInterval(updTick, 60e3);
    if (store.desktop) { const t = setInterval(() => { if (updFresh()) updTick(); else clearInterval(t); }, 2000); } // the download is often ready within seconds
  }, 2500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - UPD.at > 5 * 60e3) checkUpdates(); else if (document.hidden) setTimeout(updTick, 5000); });
}
