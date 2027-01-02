// Ideaspace — Save to board (Chrome / Edge / Brave / Opera extension).
// It reads the page you're on only when you ask (toolbar button, shortcut, right-click menu, or the selection pill) and
// shows a small panel on that page. Clips wait in a tray kept in memory until you save them; your boards stay in
// Ideaspace, which this file reaches through a hidden page (offscreen.html). See docs/decisions/017.

const WEB_APP = 'https://souldraft.github.io/ideaspace/app/';
const NEW_APP = 'https://getideaspace.com/app/'; // #185: a choice in Settings; Chrome asks for it there, so an update never switches the extension off
const DESKTOP_APP = 'http://127.0.0.1:47123/';
const MAX_CLIPS = 10, MAX_QUOTE = 200000, MAX_NOTE = 50000; // letters; ten clips of this size still fit in the extension's storage
const web = u => /^https?:\/\//i.test(u || '');
const cut = (s, n) => String(s == null ? '' : s).slice(0, n);

/* ---------- where Ideaspace runs (options page) ---------- */
async function appBase() {
  const { target = 'web', custom = '' } = await chrome.storage.sync.get(['target', 'custom']);
  if (target === 'desktop') return DESKTOP_APP;
  if (target === 'new') return NEW_APP;
  if (target === 'custom' && /^https?:\/\/[^\s]+$/i.test(custom)) return custom.replace(/[?#].*$/, '');
  return WEB_APP;
}
// Is the Ideaspace Windows app running? It fails only if nothing answers.
async function desktopRunning() {
  try { await fetch(DESKTOP_APP + 'api/ping', { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(1500) }); return true; } catch { return false; }
}

/* ---------- the tray: clips waiting to be saved ----------
   Kept on this computer until you save or remove them, also when the browser closes. Clips from a private window stay
   in memory only, so nothing of private browsing is written to the disk. */
let trayLine = Promise.resolve(); // one change after another
const tray = async () => (await chrome.storage.session.get('tray')).tray || (await chrome.storage.local.get('tray')).tray || []; // memory is empty after a restart
function changeTray(fn) {
  const p = trayLine.then(async () => { const t = await tray(), r = await fn(t); await chrome.storage.local.set({ tray: t.filter(c => !c.private) }); await chrome.storage.session.set({ tray: t }); badge(t.length); return r; });
  trayLine = p.catch(() => {}); return p;
}
function badge(n) { chrome.action.setBadgeBackgroundColor({ color: '#14110F' }); chrome.action.setBadgeTextColor({ color: '#FFFFFF' }); chrome.action.setBadgeText({ text: n ? String(n) : '' }); }
const same = (a, b) => a.kind === b.kind && a.url === b.url && (a.quote || '') === (b.quote || '') && (a.kind !== 'image' || a.img === b.img);
const newId = () => 'c' + crypto.randomUUID().replace(/-/g, '').slice(0, 15);
/** Add a clip on top. The same clip twice stays one; an untouched empty note makes room. */
const addClip = c => changeTray(t => {
  const was = t.findIndex(x => same(x, c)); if (was >= 0) { t.unshift(...t.splice(was, 1)); return 'same'; }
  const blank = t.findIndex(x => x.kind === 'note' && !x.title && !x.note); if (blank >= 0) t.splice(blank, 1);
  if (t.length >= MAX_CLIPS) return 'full';
  t.unshift(Object.assign({ id: newId(), clipped: Date.now() }, c)); return 'added';
});

function clipFrom(p) {
  const c = { kind: web(p.url) ? (p.quote ? 'quote' : 'page') : 'note', url: web(p.url) ? cut(p.url, 4000) : '', title: cut(p.title, 300), desc: '', img: '', icon: '', quote: cut(p.quote, MAX_QUOTE), note: '',
    site: cut(p.site, 100), author: cut(p.author, 200), published: cut(p.published, 20) };
  if (c.kind === 'quote' && /^text=/.test(p.at || '')) c.at = cut(p.at, 1500); // where the quote is on the page
  if (String(p.quote || '').length > MAX_QUOTE) c.long = true;
  if (c.kind === 'page') { c.desc = cut(p.desc, 400); c.img = web(p.img) ? cut(p.img, 1500) : ''; }
  if (web(p.icon) || /^data:image\//.test(p.icon || '')) c.icon = cut(p.icon, 20000);
  if (c.url && !c.site) c.site = new URL(c.url).hostname.replace(/^www\./, '');
  return c;
}

/* ---------- asking to save: button, shortcut, right-click ---------- */
/** Read the page. null: Chrome doesn't let extensions in here (its own pages, the Web Store, PDFs). */
async function readTab(tab) {
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['read.js'] });
    const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => globalThis.ideaspaceRead() });
    if (!r || !r.result) return null;
    if (!r.result.icon && tab.favIconUrl) r.result.icon = tab.favIconUrl;
    return r.result;
  } catch { return null; }
}
const inPage = (tabId, what) => chrome.scripting.executeScript({ target: { tabId }, func: w => globalThis.ideaspacePanel && globalThis.ideaspacePanel[w](), args: [what] });
async function showPanel(tabId) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ['read.js', 'panel.js', 'pill.js'] });
  await inPage(tabId, 'open');
}
/** The same panel in the button's own popup, for pages that can't show it. */
async function showPopup(tab) {
  await chrome.action.setPopup({ tabId: tab.id, popup: 'popup.html' });
  try { await chrome.action.openPopup({ windowId: tab.windowId }); } catch { /* an older browser: the next click on the button opens it */ }
}

async function start(tab, make) {
  if (!tab) return;
  const page = await readTab(tab), blocked = !page || page.pdf;
  const p = page || { url: tab.url, title: tab.title, icon: tab.favIconUrl };
  const clip = make ? make(p) : clipFrom(p); if (tab.incognito) clip.private = true;
  if (!make && page && page.open && (await tray()).some(x => same(x, clip))) return inPage(tab.id, 'close'); // the same button again
  const r = await addClip(clip);
  await chrome.storage.session.set({ full: r === 'full' });
  if (blocked) return showPopup(tab);
  try { await showPanel(tab.id); } catch { await showPopup(tab); }
}
chrome.action.onClicked.addListener(tab => start(tab));

function menus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'page', title: 'Save page to Ideaspace', contexts: ['page'] });
    chrome.contextMenus.create({ id: 'selection', title: 'Save “%s” to Ideaspace', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'link', title: 'Save link to Ideaspace', contexts: ['link'] });
    chrome.contextMenus.create({ id: 'image', title: 'Save picture to Ideaspace', contexts: ['image'] });
    chrome.contextMenus.create({ id: 'bookmarks', title: 'Add bookmarks to a board…', contexts: ['action'] }); // right-click on the toolbar button
  });
}
chrome.runtime.onStartup.addListener(async () => badge((await tray()).length)); // clips from last time are still waiting
chrome.runtime.onInstalled.addListener(async details => {
  menus(); badge((await tray()).length);
  chrome.storage.session.remove('boards');
  await register();
  if (details.reason === 'install') chrome.runtime.openOptionsPage();
});
chrome.contextMenus.onClicked.addListener((info, tab) => info.menuItemId === 'bookmarks' ? does.bookmarks() : start(tab, p => {
  if (info.menuItemId === 'link' && web(info.linkUrl)) return clipFrom({ url: info.linkUrl, title: '' }); // Ideaspace gets its preview when the board opens
  if (info.menuItemId === 'image' && web(info.srcUrl)) return Object.assign(clipFrom({ url: p.url, title: p.title, site: p.site, author: p.author, published: p.published, icon: p.icon }), { kind: 'image', img: cut(info.srcUrl, 4000) });
  return clipFrom(Object.assign({}, p, { quote: info.menuItemId === 'selection' ? p.quote || info.selectionText : '' }));
}));

/* ---------- Ideaspace itself, in the hidden page ---------- */
let making = null;
async function ask(op, args) {
  const base = await appBase();
  if (base === DESKTOP_APP && !(await desktopRunning())) throw new Error('not-running');
  if (base !== WEB_APP && base !== DESKTOP_APP && !(await chrome.permissions.contains({ origins: [new URL(base).origin + '/*'] }))) throw new Error('no-access');
  if (!(await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })).length) {
    making = making || chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['IFRAME_SCRIPTING'], justification: 'Shows your board list and saves clips, using your own Ideaspace.' }).finally(() => { making = null; });
    await making;
  }
  const r = await chrome.runtime.sendMessage({ to: 'offscreen', base, op, args });
  if (!r || r.error) throw new Error(r ? r.error : 'no-answer');
  return r.ok;
}
async function sayWhy(e) {
  const base = await appBase(), at = base === DESKTOP_APP ? 'desktop' : base === WEB_APP || base === NEW_APP ? 'web' : 'custom';
  switch (e && e.message) {
    case 'not-running': return 'Ideaspace app isn’t running. Start Ideaspace.exe, then try again.';
    case 'no-access': return 'Open Settings and save your Ideaspace address again, so Chrome can allow it.';
    case 'moved-away': return 'Your boards moved to getideaspace.com. Open the extension’s Settings and choose it there.';
    case 'no-answer': return at === 'web' ? 'Can’t reach Ideaspace. Check your internet connection.' : at === 'desktop' ? 'The Ideaspace app didn’t answer. Restart it, then try again.' : 'No Ideaspace answers at your own address.';
    case 'no-board': return 'That board is gone. Choose another one.';
    case 'no-session': return 'The live session has ended. Choose one of your own boards.';
    case 'viewer': return 'You are a viewer in this session, so you can’t send clips.';
    case 'too-many': return 'The owner has many suggestions waiting. Try again in a moment.';
    case 'too-long': return 'Too long for a live session (6,000 letters at most). Save it to one of your own boards.';
    case 'no-undo': return 'This can’t be undone here any more. You can delete the cards in Ideaspace.';
    case 'not-saved': return 'Not saved: Ideaspace’s storage is full or blocked.';
    default: return 'Ideaspace couldn’t save this. Try again.';
  }
}
/** Which boards you used last, per Ideaspace address. */
async function used(id, title) {
  const base = await appBase(), { recent = {} } = await chrome.storage.local.get('recent');
  recent[base] = [{ id, title: cut(title, 200) }, ...(recent[base] || []).filter(x => x.id !== id)].slice(0, 4); await chrome.storage.local.set({ recent });
}
async function state() {
  const base = await appBase(), [{ recent = {} }, { boards, full, pick }] = await Promise.all([chrome.storage.local.get('recent'), chrome.storage.session.get(['boards', 'full', 'pick'])]);
  const known = boards && boards.base === base ? boards : null, last = (recent[base] || [])[0];
  const dress = p => { const b = known && known.list.find(x => x.id === p.id); return b ? { id: p.id, title: p.title, icon: b.icon, color: b.color } : p; }; // the board's icon, from the last list
  return { clips: await tray(), full: !!full, boards: known ? known.list : null, live: known ? known.live : null, recent: (recent[base] || []).map(x => x.id),
    pick: dress(pick && pick.base === base ? pick : last ? { id: last.id, title: last.title } : { id: 'unsorted', title: 'Unsorted' }) };
}
const remember = async (list, live) => { const base = await appBase(); await chrome.storage.session.set({ boards: { base, list, live } }); };

/* ---------- live sessions (Collaborate): they run in an Ideaspace tab; the panel only shows them and leads there ---------- */
async function appTabs() {
  const u = new URL(await appBase()); // only Ideaspace's own address, which this extension may already use
  try { return (await chrome.tabs.query({ url: u.origin + u.pathname.replace(/[^/]*$/, '') + '*' })).filter(t => !t.discarded); } catch { return []; }
}
/** Run a function in an Ideaspace tab, with Ideaspace's own functions. A tab that doesn't answer is left out. */
const inApp = (tabId, func, ms = 1500) => Promise.race([
  chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', func }).then(r => r[0] && r[0].result, () => null), new Promise(r => setTimeout(r, ms, null))]);
async function liveTab() {
  const found = await Promise.all((await appTabs()).map(async tab => ({ tab, s: await inApp(tab.id, () => {
    if (typeof CO === 'undefined' || !CO.s || !coLive()) return null; const s = CO.s, all = s.role === 'host' ? coPeopleList() : s.people || [];
    return { role: s.role, people: all.filter(x => !x.away).map(x => ({ name: String(x.name || '?').slice(0, 40), color: String(x.color || ''), me: x.id === s.me })) };
  }) })));
  return found.find(x => x.s) || null;
}
const showTab = async tab => { await chrome.tabs.update(tab.id, { active: true }); await chrome.windows.update(tab.windowId, { focused: true }); };

/* ---------- messages from the panel, the popup, the pill and the options page ---------- */
const does = {
  state,
  /** The popup was opened directly on a page that can't show the panel: clip that page. */
  async popup() { const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }); if (!(await tray()).length) await addClip(Object.assign(clipFrom({ url: tab && tab.url, title: tab && tab.title, icon: tab && tab.favIconUrl }), tab && tab.incognito ? { private: true } : {})); return state(); },
  async boards() {
    const pages = (await tray()).filter(c => c.kind === 'page').map(c => ({ id: c.id, url: c.url })), r = await ask('boards', { pages }); await remember(r.boards, r.live);
    return Object.assign(await state(), { saved: r.saved || {} }); // which of the waiting pages you already have
  },
  edit({ id, title, note }) { return changeTray(t => { const c = t.find(x => x.id === id); if (c) { if (title != null) c.title = cut(title, 300); if (note != null) c.note = cut(note, MAX_NOTE); } }); },
  async remove({ id }) { await changeTray(t => { const i = t.findIndex(x => x.id === id); if (i >= 0) t.splice(i, 1); }); await chrome.storage.session.set({ full: false }); return state(); },
  async clear() { await changeTray(t => { t.length = 0; }); await chrome.storage.session.set({ full: false }); return state(); },
  /** Closed with × or Esc: one clip you didn't change goes away; anything you worked on waits in the tray. */
  async dismissed({ touched }) { await changeTray(t => { if (t.length === 1 && !touched && !t[0].note) t.length = 0; }); },
  async pick({ id, title }) { await chrome.storage.session.set({ pick: { base: await appBase(), id, title: cut(title, 200) } }); },
  async create({ title, near }) { const r = await ask('create', { title, near }), s = await state(); await remember(r.boards, s.live); await does.pick({ id: r.id, title }); return Object.assign(await state(), { made: r.id }); },
  async save({ board, suggest }) {
    const clips = (await tray()).filter(c => c.url || c.title || c.note); if (!clips.length) throw new Error('empty');
    const r = await ask(suggest ? 'suggest' : 'save', { board, clips: clips.slice().reverse() }), ids = new Set(clips.map(c => c.id)); // oldest first
    await changeTray(t => { for (let i = t.length - 1; i >= 0; i--) if (ids.has(t[i].id)) t.splice(i, 1); }); await chrome.storage.session.set({ full: false });
    await chrome.storage.session.set({ lastSave: suggest ? null : { base: await appBase(), clips } });
    if (!suggest) { await used(board, r.title); await does.pick({ id: board, title: r.title }); }
    return { title: r.title, host: r.host || '', n: clips.length };
  },
  /** A picture chosen on the page. Its card keeps the page it came from. */
  async picture({ page, img, title }, from) {
    if (!web(img) || !page) throw new Error('empty');
    const r = await addClip(Object.assign(clipFrom({ url: page.url, title: title || page.title, site: page.site, author: page.author, published: page.published, icon: page.icon }), { kind: 'image', img: cut(img, 4000) }, from.tab && from.tab.incognito ? { private: true } : {}));
    await chrome.storage.session.set({ full: r === 'full' }); return state();
  },
  async session() { const l = await liveTab(); return l ? l.s : null; },
  /** The join link, only when you press Copy. The PIN stays in Ideaspace: you tell it to people yourself. */
  async invite() { const l = await liveTab(), link = l && await inApp(l.tab.id, () => CO.s && CO.s.role === 'host' ? CO.s.link : ''); if (!web(link)) throw new Error('no-session'); return link; },
  /** Go to the session, or open Ideaspace with its Collaborate window. */
  async collaborate() {
    const l = await liveTab(); if (l) return showTab(l.tab);
    if (await appBase() === DESKTOP_APP && !(await desktopRunning())) throw new Error('not-running');
    let tab = (await appTabs())[0]; if (tab) await showTab(tab); else tab = await chrome.tabs.create({ url: await appBase() });
    for (let i = 0; i < 40; i++) { // it may still be loading
      if (await inApp(tab.id, () => { try { if (!started || typeof openCollab !== 'function') return false; } catch { return false; } if (!(CO.dlg && CO.dlg.body.isConnected)) openCollab(); return true; })) return;
      await new Promise(r => setTimeout(r, 300));
    }
  },
  /** Undo the last save: its cards go to the Trash in Ideaspace, and the clips wait here again. */
  async undo() {
    const { lastSave } = await chrome.storage.session.get('lastSave'); if (!lastSave || lastSave.base !== await appBase()) throw new Error('no-undo');
    await ask('undo', { ids: lastSave.clips.map(c => c.id) }); await chrome.storage.session.set({ lastSave: null });
    await changeTray(t => { t.unshift(...lastSave.clips.map(c => Object.assign({}, c, { id: newId() }))); }); // new ids: the old ones belong to the cards in the Trash
    return state();
  },
  async openBoard({ id }) { await chrome.tabs.create({ url: await appBase() + '#b=' + encodeURIComponent(id) }); },
  options() { chrome.runtime.openOptionsPage(); },
  /** #171: bookmarks.html lists the browser's bookmarks (it asks you first) and saves the ones you tick as link cards. */
  async bookmarks() { await chrome.tabs.create({ url: chrome.runtime.getURL('bookmarks.html') }); },
  async addBookmarks({ board, links }) {
    const list = (Array.isArray(links) ? links : []).filter(l => web(l.url)).slice(0, 500).map(l => ({ id: newId(), url: cut(l.url, 4000), title: cut(l.title, 300) })); if (!list.length) throw new Error('empty');
    const r = await ask('bookmarks', { board, links: list }); await used(board, r.title); await does.pick({ id: board, title: r.title }); return r;
  },
  async undoBookmarks({ ids }) { return ask('undo', { ids }); },
  /** The pill was clicked: add the quote and show the panel on that page. */
  async quote({ page }, from) { if (!from.tab) return; const r = await addClip(Object.assign(clipFrom(page), from.tab.incognito ? { private: true } : {})); await chrome.storage.session.set({ full: r === 'full' }); await showPanel(from.tab.id); },
  async font() { const b = new Uint8Array(await (await fetch(chrome.runtime.getURL('fonts/InterVariable.woff2'))).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); },
  register: () => register()
};
chrome.runtime.onMessage.addListener((m, from, reply) => {
  if (!m || m.to !== 'background' || from.id !== chrome.runtime.id || !Object.hasOwn(does, m.do)) return;
  (async () => { try { reply({ ok: await does[m.do](m, from) }); } catch (e) { reply({ error: await sayWhy(e) }); } })();
  return true;
});

/* ---------- scripts that need your OK first (options page): the pill on every page, and your own Ideaspace address ---------- */
let registering = Promise.resolve(); // one after another: two at the same moment would add the same script twice
const register = () => (registering = registering.catch(() => {}).then(registerNow));
async function registerNow() {
  const { pill = true, pillEverywhere = false, pillOff = [] } = await chrome.storage.sync.get(['pill', 'pillEverywhere', 'pillOff']), base = await appBase(), all = [];
  if (pill && pillEverywhere && await chrome.permissions.contains({ origins: ['http://*/*', 'https://*/*'] }))
    all.push({ id: 'pill', matches: ['http://*/*', 'https://*/*'], excludeMatches: pillOff.flatMap(x => [`*://${x}/*`, `*://*.${x}/*`]), js: ['read.js', 'pill.js'], runAt: 'document_idle' });
  if (base !== WEB_APP && base !== DESKTOP_APP && await chrome.permissions.contains({ origins: [new URL(base).origin + '/*'] })) {
    const matches = [new URL(base).origin + '/*'];
    all.push({ id: 'own-link', matches, js: ['app/link.js'], allFrames: true, runAt: 'document_start' }, { id: 'own-boards', matches, js: ['app/boards.js'], allFrames: true, runAt: 'document_start', world: 'MAIN' });
  }
  const had = await chrome.scripting.getRegisteredContentScripts(); if (had.length) await chrome.scripting.unregisterContentScripts({ ids: had.map(x => x.id) });
  if (all.length) await chrome.scripting.registerContentScripts(all);
}
