// Ideaspace — where boards are saved: board files, file-backed boards, start screen, backup reminder. Loaded as a classic script, in order, by index.html (all files share one global scope).
/* =====================================================================
   WHERE BOARDS ARE SAVED — board files (.ideaspace.json), boards that live in a file on your device,
   the start screen, the New board dialog, the save-status chip and the backup reminder.
   S stays the one source of truth (in this browser, or in the Windows app's boards.json); a file-backed
   board is mirrored to its file a moment after each change.
   ===================================================================== */
const TAGLINE = 'One board, two moods.';
// Other taglines to choose from: "Think tidy. Think wild. Same board." / "Focus when you need it. Wander when you don't."
const BOARD_FORMAT = 'ideaspace-board', BOARD_VERSION = 1;
const FS_OK = typeof window.showSaveFilePicker === 'function' && typeof window.showOpenFilePicker === 'function';
const FILE_TYPES = [{ description: 'Ideaspace board', accept: { 'application/json': ['.json'] } }];

/* --- The board file: one board and everything inside it --- */
function boardFilePayload(rootId) {
  const root = S.cards[rootId];
  const cards = descendants(rootId).map(id => S.cards[id]).filter(c => c && !c.trashed && alive(c)).map(c => JSON.parse(JSON.stringify(c)));
  const ids = new Set(cards.map(c => c.id)), conns = Object.values(S.conns).filter(k => ids.has(k.from) && ids.has(k.to)).map(k => JSON.parse(JSON.stringify(k)));
  const bg = {}; [rootId, ...cards.filter(c => c.type === 'board').map(c => c.id)].forEach(id => { if (S.boardBg && S.boardBg[id]) bg[id] = S.boardBg[id]; });
  return { format: BOARD_FORMAT, version: BOARD_VERSION, app: 'Ideaspace ' + APP_VERSION, title: boardTitle(rootId), icon: root && root.icon || '', color: root && root.color || '', root: rootId, cards, conns, view: { bg } };
}
const payloadText = p => JSON.stringify(Object.assign({ saved: new Date().toISOString() }, p), null, 1);
// Fingerprint of a board's content. Key order and card order don't count (storage may give them back in another order).
const canonJSON = v => Array.isArray(v) ? '[' + v.map(canonJSON).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + canonJSON(v[k])).join(',') + '}' : JSON.stringify(v === undefined ? null : v);
const byIdSort = list => [...list].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
function hashOf(p) { const s = canonJSON([p.title, p.icon, p.color, byIdSort(p.cards), byIdSort(p.conns), p.view]); let h1 = 2166136261; for (let i = 0; i < s.length; i++) { h1 ^= s.charCodeAt(i); h1 = Math.imul(h1, 16777619); } return (h1 >>> 0).toString(36) + ':' + s.length; }

/* Reads a board file. Never throws: returns { data } or { error } with words a person can act on. */
function parseBoardFile(text, name = 'This file') {
  let d;
  try { d = JSON.parse(text); } catch { return { error: `${name} is damaged or isn’t an Ideaspace board (it isn’t valid JSON). Nothing was changed.` }; }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { error: `${name} isn’t an Ideaspace board. Nothing was changed.` };
  if (d.cards && !Array.isArray(d.cards) && typeof d.cards === 'object' && Array.isArray(d.spaces)) return { error: `${name} is a full Ideaspace backup, not a single board. Use ⚙ Settings → Import backup to restore it.` };
  if (d.format != null && d.format !== BOARD_FORMAT) return { error: `${name} isn’t an Ideaspace board (unknown format). Nothing was changed.` };
  if (typeof d.version === 'number' && d.version > BOARD_VERSION) return { error: `${name} was saved by a newer Ideaspace (board format ${d.version}). Update Ideaspace to open it — the file was not changed.` };
  if (!Array.isArray(d.cards) || !ID_RE.test(String(d.root || ''))) return { error: `${name} is missing its cards. It may be damaged. Nothing was changed.` };
  const cards = d.cards.map(c => sanitizeCard(c)).filter(Boolean);
  const ids = new Set(cards.map(c => c.id).concat(d.root));
  const kept = cards.filter(c => ids.has(c.board) && c.id !== d.root);
  const keptIds = new Set(kept.map(c => c.id));
  const conns = (Array.isArray(d.conns) ? d.conns : []).map(sanitizeConn).filter(k => k && keptIds.has(k.from) && keptIds.has(k.to));
  const bg = {}; if (d.view && d.view.bg && typeof d.view.bg === 'object') for (const [k, v] of Object.entries(d.view.bg)) if (ids.has(k) && v && typeof v === 'object') bg[k] = cleanBg(v); // #122: colour, texture and tone come back too; anything else is ignored
  return { data: { title: String(d.title || 'Untitled board').slice(0, 200), icon: typeof d.icon === 'string' ? d.icon.slice(0, 8) : '', color: safeColor(d.color) || '', root: d.root, cards: kept, conns, bg, skipped: d.cards.length - kept.length } };
}

/* Puts a parsed board into S as a new board. Ids are kept when they are free (so a file keeps the same ids). */
function addBoardFromData(d, parent, rootId) {
  const clash = id => !!S.cards[id] || isRoot(id);
  const map = {};
  map[d.root] = rootId || (clash(d.root) ? uid() : d.root);
  d.cards.forEach(c => { map[c.id] = clash(c.id) || Object.values(map).includes(c.id) ? uid() : c.id; });
  let b = S.cards[map[d.root]];
  if (!b) b = makeCard('board', parent, Object.assign({ id: map[d.root], title: d.title, icon: d.icon || '📄', color: d.color || undefined }, freeSpot(parent)));
  d.cards.forEach(c => { const n = Object.assign({}, c, { id: map[c.id], board: map[c.board] || b.id }); S.cards[n.id] = n; maxZ = Math.max(maxZ, n.z || 0); });
  d.conns.forEach(k => { const id = S.conns[k.id] ? uid() : k.id; S.conns[id] = Object.assign({}, k, { id, from: map[k.from], to: map[k.to] }); });
  for (const [k, v] of Object.entries(d.bg || {})) if (map[k]) { S.boardBg[map[k]] = v; }
  return b.id;
}
/* Replaces what is inside a board with a file's version (one Undo brings yours back). */
function replaceBoardFromData(boardId, d) {
  checkpoint();
  const old = new Set(descendants(boardId));
  old.forEach(id => delete S.cards[id]);
  Object.keys(S.conns).forEach(k => { if (old.has(S.conns[k].from) || old.has(S.conns[k].to)) delete S.conns[k]; });
  const b = S.cards[boardId]; b.title = d.title; if (d.icon) b.icon = d.icon; if (d.color) b.color = d.color;
  addBoardFromData(d, b.board, boardId);
  save();
}

/* --- File links: which board lives in which file (handles are kept in IndexedDB on this device) --- */
const FILES = {
  db: null, links: new Map(), status: new Map(), note: new Map(), mem: new Map(),
  open() { return this.db || (this.db = new Promise((res, rej) => { const r = indexedDB.open('ideaspace-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('links', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  async run(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('links', mode), q = fn(t.objectStore('links')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); },
  async all() { try { return await this.run('readonly', s => s.getAll()); } catch { return [...this.mem.values()]; } },
  async get(id) { try { return (await this.run('readonly', s => s.get(id))) || this.mem.get(id); } catch { return this.mem.get(id); } },
  async put(rec) { this.links.set(rec.id, rec); try { await this.run('readwrite', s => s.put(rec)); this.mem.delete(rec.id); } catch { this.mem.set(rec.id, rec); } },
  async del(id) { this.links.delete(id); this.status.delete(id); this.mem.delete(id); try { await this.run('readwrite', s => s.delete(id)); } catch {} }
};
function fileRootOf(id) { let c = id, g = 0; while (c && !isRoot(c) && g++ < 100) { if (FILES.links.has(c)) return c; c = S.cards[c] && S.cards[c].board; } return null; }
function topBoardOf(id) { let c = id, g = 0; while (c && S.cards[c] && !isRoot(S.cards[c].board) && g++ < 100) c = S.cards[c].board; return S.cards[c] && S.cards[c].type === 'board' ? c : null; }
function setFileStatus(id, st, note) { FILES.status.set(id, st); if (note !== undefined) FILES.note.set(id, note); renderFileChip(); if ($('#backupNag')) checkBackupNag(); }
async function hasPermission(rec, ask) {
  try {
    const o = { mode: 'readwrite' };
    if ((await rec.handle.queryPermission(o)) === 'granted') return true;
    return ask ? (await rec.handle.requestPermission(o)) === 'granted' : false;
  } catch { return false; }
}

let fileTimer = null, fileBusy = false, fileAgain = false;
function scheduleFileWrites() { if (!FILES.links.size) return; clearTimeout(fileTimer); fileTimer = setTimeout(() => { fileTimer = null; writeAllFiles(); }, 700); for (const id of FILES.links.keys()) if (FILES.status.get(id) === 'saved') setFileStatus(id, 'dirty'); }
async function writeAllFiles() {
  if (fileBusy) { fileAgain = true; return; }
  fileBusy = true;
  try { for (const id of [...FILES.links.keys()]) await writeFile(id); }
  finally { fileBusy = false; if (fileAgain) { fileAgain = false; scheduleFileWrites(); } }
}
async function writeFile(id, opts = {}) {
  const rec = (await FILES.get(id)) || FILES.links.get(id); if (!rec) return;
  FILES.links.set(id, rec);
  const set = rec.scope, b = S.cards[id];
  if (set) { if (set.type === 'space' && !spaceById(set.space)) return setFileStatus(id, 'paused', 'The space was deleted, so its file is left alone.'); }
  else if (!b || !alive(b)) return setFileStatus(id, 'paused', b ? 'The board is in the Trash, so its file is left alone.' : 'The board was deleted.');
  if (rec.blocked && !opts.force) return setFileStatus(id, 'error', rec.blocked);
  const p = set ? await setPayloadFull(set) : boardFilePayload(id), hsh = set ? setHash(p) : hashOf(p);
  if (p.incomplete) return setFileStatus(id, 'error', 'Some maps, outlines, pages or slides could not be read just now, so the file was left as it is.'); // never replace a full file with less
  if (hsh === rec.lastHash && !opts.force) return setFileStatus(id, 'saved');
  if (!(await hasPermission(rec, opts.ask))) return setFileStatus(id, 'perm');
  setFileStatus(id, 'saving');
  try {
    if (!opts.force) {
      const f = await rec.handle.getFile();
      if (rec.lastModified && f.lastModified !== rec.lastModified) return set ? setChangedOutside(id, rec, f) : fileChangedOutside(id, rec, f);
    }
    const w = await rec.handle.createWritable();
    await w.write(payloadText(p)); await w.close();
    const f2 = await rec.handle.getFile();
    Object.assign(rec, { lastHash: hsh, lastModified: f2.lastModified, blocked: null, name: rec.handle.name || rec.name });
    await FILES.put(rec);
    setFileStatus(id, 'saved', '');
  } catch (e) {
    const why = e && e.name === 'NotFoundError' ? 'the file was moved or deleted' : e && e.name === 'NotAllowedError' ? 'permission was taken away' : e && e.name === 'QuotaExceededError' ? 'the disk is full' : (e && e.message) || 'unknown error';
    setFileStatus(id, 'error', `Couldn’t save to ${rec.name}: ${why}. Your changes are safe in Ideaspace.`);
    if (!opts.quiet) toast(`Couldn’t save to ${rec.name} (${why}). Your changes are kept here.`, 'Save as…', () => set ? openSaveDialog() : saveBoardAs(id));
  }
}
const conflictOpen = new Set();
async function fileChangedOutside(id, rec, file) {
  setFileStatus(id, 'conflict', `${rec.name} was changed outside Ideaspace.`);
  if (conflictOpen.has(id)) return;
  let parsed; try { parsed = parseBoardFile(await file.text(), rec.name); } catch (e) { parsed = { error: 'The file can’t be read.' }; }
  conflictOpen.add(id);
  const done = () => { conflictOpen.delete(id); close(); };
  const useFile = async () => { done(); replaceBoardFromData(id, parsed.data); Object.assign(rec, { lastModified: file.lastModified, lastHash: hashOf(boardFilePayload(id)), blocked: null }); await FILES.put(rec); setFileStatus(id, 'saved', ''); route(true); toast(`Loaded the file’s version. Ctrl+Z brings yours back.`); };
  const keepMine = async () => { done(); rec.lastModified = file.lastModified; await FILES.put(rec); writeFile(id, { force: true }); };
  const keepBoth = async () => { done(); const nb = addBoardFromData(Object.assign({}, parsed.data, { title: parsed.data.title + ' (from file)' }), S.cards[id].board); save(); rec.lastModified = file.lastModified; await FILES.put(rec); writeFile(id, { force: true }); toast(`The file’s version was added as “${boardTitle(nb)}”.`); };
  const close = modal('The file was changed outside Ideaspace', h('div', {},
    h('p', { style: 'margin-top:0' }, `“${rec.name}” is different from what Ideaspace last saved there — maybe it was edited in another program or on another computer.`),
    parsed.error ? h('p', { class: 'muted' }, parsed.error + ' You can still keep your version (it will replace the file).') : h('p', { class: 'muted' }, 'Which version do you want?')),
    [h('button', { class: 'btn', onclick: () => { done(); setFileStatus(id, 'conflict', 'Waiting for you to choose a version.'); } }, 'Decide later'),
      parsed.error ? null : h('button', { class: 'btn', onclick: keepBoth }, 'Keep both'),
      parsed.error ? null : h('button', { class: 'btn', onclick: useFile }, 'Use the file’s version'),
      h('button', { class: 'btn pri', onclick: keepMine }, 'Keep mine')].filter(Boolean));
}

/* On start: look at every linked file once (permission, outside changes, damaged files) */
async function initFiles() {
  if (!('indexedDB' in window)) return;
  watchToolDocs();
  let recs = []; try { recs = await FILES.all(); } catch { return; }
  for (const rec of recs) {
    if (rec.scope ? rec.scope.type === 'space' && !spaceById(rec.scope.space) : !S.cards[rec.id]) { await FILES.del(rec.id); continue; }
    FILES.links.set(rec.id, rec);
    await checkFile(rec, false);
  }
  renderFileChip();
}
async function checkFile(rec, ask) {
  const id = rec.id;
  if (!(await hasPermission(rec, ask))) return setFileStatus(id, 'perm');
  let f; try { f = await rec.handle.getFile(); } catch (e) { return setFileStatus(id, 'error', `${rec.name} can’t be found — it may have been moved, renamed or deleted. Your board is safe here; use Save as to make a new file.`); }
  if (rec.lastModified && f.lastModified === rec.lastModified) return writeFile(id);
  if (rec.scope) return setChangedOutside(id, rec, f);
  const parsed = parseBoardFile(await f.text(), rec.name);
  if (parsed.error) { rec.blocked = parsed.error + ' Ideaspace won’t write to it until you choose what to do.'; await FILES.put(rec); return setFileStatus(id, 'error', rec.blocked); }
  const mineChanged = hashOf(boardFilePayload(id)) !== rec.lastHash;
  if (!mineChanged) {
    replaceBoardFromData(id, parsed.data);
    Object.assign(rec, { lastModified: f.lastModified, lastHash: hashOf(boardFilePayload(id)) }); await FILES.put(rec);
    setFileStatus(id, 'saved', ''); if (cur === id || fileRootOf(cur) === id) route(true);
    toast(`“${boardTitle(id)}” was updated from its file (it changed outside Ideaspace).`);
  } else fileChangedOutside(id, rec, f);
}

/* --- Menu actions --- */
async function linkBoardToFile(id, handle) {
  for (const [other, rec] of FILES.links) if (other !== id) { try { if (await rec.handle.isSameEntry(handle)) { toast(`That file is already used by “${boardTitle(other)}”. Choose another name.`); return false; } } catch {} }
  return startLink({ id, handle, name: handle.name, lastHash: null, lastModified: 0, blocked: null });
}
/** #123: link and write for the first time. Saying no to the browser's question, or a write that fails, leaves a file
 *  that was already linked exactly as it was. */
async function startLink(rec) {
  const id = rec.id, prev = FILES.links.get(id), st = FILES.status.get(id), note = FILES.note.get(id);
  if (!(await hasPermission(rec, true))) { toast('Not saved: your browser wasn’t allowed to write to that file. Nothing was changed.', 'Try again', () => openSaveDialog()); return false; }
  await FILES.put(rec); await writeFile(id, { force: true, ask: true });
  if (FILES.status.get(id) === 'saved') return true;
  if (prev) { await FILES.put(prev); setFileStatus(id, st || 'dirty', note || ''); }
  return false;
}
/** Save to a file, asking what to save first (#123): the board given (or the one you are in) is chosen to start with. */
function saveBoardAs(id) { openSaveDialog(isSetKey(id) ? undefined : id); }
async function openBoardFile() {
  if (!FS_OK) { $('#boardFileIn').click(); return; }
  let handle;
  try { [handle] = await window.showOpenFilePicker({ types: FILE_TYPES, multiple: false }); }
  catch (e) { if (e && e.name !== 'AbortError') toast('Couldn’t open the file window: ' + e.message); return; }
  for (const [id, rec] of FILES.links) { try { if (await rec.handle.isSameEntry(handle)) { closeStart(); openBoard(rec.scope ? rec.scope.space || curSpace : id); return toast(`${handle.name} is already open — Ideaspace is saving to it.`); } } catch {} }
  let file, parsed;
  try { file = await handle.getFile(); parsed = parseAnyFile(await file.text(), handle.name); } catch (e) { parsed = { error: `${handle.name} can’t be read (${e.message}).` }; }
  if (parsed.error) return modal('Can’t open this file', h('p', {}, parsed.error), [h('button', { class: 'btn pri', onclick: e => e.target.closest('.modal-bg').remove() }, 'OK')], 'small');
  askOpenWhere(parsed.data, handle.name, (where, space) => placeOpened(parsed.data, where, space, handle.name, { handle, file }));
}
async function importBoardFileFallback(file) {
  const parsed = parseAnyFile(await file.text(), file.name);
  if (parsed.error) return modal('Can’t open this file', h('p', {}, parsed.error), [h('button', { class: 'btn pri', onclick: e => e.target.closest('.modal-bg').remove() }, 'OK')], 'small');
  askOpenWhere(parsed.data, file.name, (where, space) => placeOpened(parsed.data, where, space, file.name, null));
}
function downloadBoardFile(id) {
  id = id || fileRootOf(cur) || topBoardOf(cur);
  if (!id) { exportData(); return; }
  downloadBlob(new Blob([payloadText(boardFilePayload(id))], { type: 'application/json' }), safeName(boardTitle(id)) + '.ideaspace.json');
  markExported(id); toast(`Downloaded “${boardTitle(id)}”. Open it later with Open file.`);
}
async function moveToBrowserOnly(id) {
  const rec = FILES.links.get(id); if (!rec) return;
  await FILES.del(id); renderFileChip();
  toast(`Stopped autosaving to ${rec.name}. ${linkLabel(id).replace(/^./, ch => ch.toUpperCase())} is kept ${store.desktop ? 'in the app' : 'in this browser'}; the file was left as it is.`);
}

/* --- Status chip (top bar) and its menu --- */
const FILE_LABELS = { saved: 'Saved to file', saving: 'Saving…', perm: 'Needs permission', dirty: 'Unsaved changes', error: 'Not saved to file', conflict: 'File changed', paused: 'File paused' };
function renderFileChip() {
  const chip = $('#fileChip'); if (!chip || !S) return;
  const root = fileLinkOf(cur), st = root ? FILES.status.get(root) || 'dirty' : null, rec = root && FILES.links.get(root);
  const label = root ? (['saved', 'saving', 'dirty'].includes(st) && rec && rec.name ? rec.name : FILE_LABELS[st]) : cur === 'unsorted' ? '' : store.desktop ? 'Saved in the app' : 'Saved here'; // #107 (was “Browser only”); autosaving: the file's name
  chip.hidden = !label;
  const ss = typeof SAVE_STATE === 'object' ? SAVE_STATE : { at: 0, failed: false, slow: 0 }; // #78: the save dot
  const cls = 'pill fchip' + (st ? ' st-' + st : '') + (ss.failed ? ' sv-error' : ss.at ? ' sv-saved' : '') + (ss.slow ? ' sv-saving' : '');
  if (chip.className !== cls) chip.className = cls;
  const name = chip.querySelector('.fname'); // #78: this runs after every save, so only touch what changed
  if (!name || !chip.querySelector('.fdot')) { chip.textContent = ''; chip.append(h('span', { class: 'fdot' }), h('span', { class: 'fname' }, label)); }
  else if (name.textContent !== label) name.textContent = label;
  chip.title = root ? `${FILE_LABELS[st]} — ${(rec || {}).name || ''} (${linkWhat(root)})${FILES.note.get(root) ? '\n' + FILES.note.get(root) : ''}` : store.desktop ? 'Saved in Ideaspace’s file on this PC (boards.json). Click for more.' : 'Saved here: in this browser’s storage on this computer, not uploaded anywhere. Click to save it to a file or download a backup.';
  if (ss.failed) chip.title = 'Not saved: your browser storage is full or blocked. Export a backup now.\n' + chip.title;
  else if (ss.at) chip.title = `Saved · ${new Date(ss.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}\n` + chip.title;
  chip.setAttribute('aria-label', chip.title);
}
function openFileMenu(anchor) {
  const root = fileLinkOf(cur), rec = root && FILES.links.get(root), st = root && FILES.status.get(root);
  const item = (label, fn, sub) => h('button', { class: 'fmi', onclick: () => { pop.remove(); fn(); } }, h('b', {}, label), sub ? h('span', {}, sub) : null);
  const head = root
    ? h('div', { class: 'fmh' }, h('b', {}, !st || st === 'saved' ? 'Autosaving to a file' : FILE_LABELS[st]), h('span', {}, `${rec.name} · ${linkWhat(root)}`), FILES.note.get(root) ? h('p', {}, FILES.note.get(root)) : null)
    : h('div', { class: 'fmh' }, h('b', {}, store.desktop ? 'Saved in the app' : 'Saved here, in this browser'), h('p', {}, store.desktop ? 'Saved in Ideaspace’s file on this PC (boards.json).' : 'Saved in this browser’s storage, which can be cleared unexpectedly. Save to a file regularly to avoid losing your work.'));
  const items = [];
  if (root && st === 'perm') items.push(item(`Allow saving to ${rec.name}`, () => checkFile(rec, true), 'Your browser asks once per visit.'));
  if (root && st === 'error' && rec.blocked) items.push(item('Save my version to the file', async () => { rec.blocked = null; await FILES.put(rec); writeFile(root, { force: true, ask: true }); }, 'Replaces what is in the file now.'));
  if (root && st === 'conflict') items.push(item('Choose a version…', async () => { try { (rec.scope ? setChangedOutside : fileChangedOutside)(root, rec, await rec.handle.getFile()); } catch { toast('The file can’t be read.'); } }));
  items.push(item(root ? 'Save to another file…' : 'Save to a file…', openSaveDialog, FS_OK ? 'This board, a space or everything. Keeps saving as you work.' : 'This board, a space or everything, downloaded as a file.'));
  items.push(item('Open file…', openBoardFile, FS_OK ? 'Into this space, or as a new space.' : 'Adds a copy, into this space or as a new space.'));
  if (root) items.push(item('Stop autosaving', () => moveToBrowserOnly(root), `Keep it ${store.desktop ? 'in the app' : 'in this browser'} only. The file is kept.`));
  const dlBoard = fileRootOf(cur) || topBoardOf(cur);
  const bk = exportLog(), bkAt = Math.max(0, ...(dlBoard ? [bk[dlBoard] || 0] : []), ...Object.values(bk).filter(Number.isFinite)); // #78: when the last backup was made
  head.append(h('p', { class: 'fmbk' }, bkAt ? `Last backup: ${new Date(bkAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'No backup downloaded yet.'));
  items.push(item('Download a backup', () => downloadBoardFile(dlBoard || undefined), dlBoard ? 'This board as an .ideaspace.json file.' : 'Everything, as one backup file.'));
  if (!FS_OK) items.push(h('p', { class: 'fmnote' }, 'This browser can’t save straight to a file (Chrome and Edge can). Download a backup now and then to keep a copy.'));
  const pop = popover(anchor, h('div', { class: 'fmenu' }, head, ...items));
}

/* --- Start screen --- */
const RECENT_KEY = 'ideaspace.recent';
function noteRecent(id) {
  if (!id || id === 'unsorted') return;
  if (typeof noteOpened === 'function') noteOpened('board', id); // #87: Home's Recent (all kinds, with times)
  try { const r = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').filter(x => x !== id); r.unshift(id); localStorage.setItem(RECENT_KEY, JSON.stringify(r.slice(0, 12))); } catch {}
}
function recentBoards() {
  let r = []; try { r = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch {}
  const ok = id => spaceById(id) || (S.cards[id] && S.cards[id].type === 'board' && alive(S.cards[id]));
  const list = r.filter(ok);
  S.spaces.forEach(sp => { if (!list.includes(sp.id)) list.push(sp.id); });
  return list.slice(0, 8);
}
function startNotice() {
  return store.desktop ? 'Your boards are saved in Ideaspace’s file on this PC (boards.json), with a backup copy; maps, outlines, pages and decks are in tools.json beside it. You can also keep a board in a file of its own.'
    : 'Your boards are saved in this browser’s storage. Browser storage can be cleared unexpectedly. Save to a file regularly to avoid losing your work.';
}
function closeStart(byUser) { const s = $('#startScreen'); if (s) { s.remove(); document.removeEventListener('keydown', startKeys); }
  // #107: the first time, closing the start screen (✕ or Esc) on the welcome board starts the tour once
  if (byUser === true && START_FIRST) { START_FIRST = false; let done = true; try { done = !!localStorage.getItem('ideaspace.tourDone'); } catch {} if (!done && typeof startTour === 'function') setTimeout(() => { if (!$('#startScreen') && !document.querySelector('.modal-bg, .coach')) startTour(); }, 250); } } // not if something else opened meanwhile
function startKeys(e) { if (e.key === 'Escape' && $('#startScreen') && !document.querySelector('.modal-bg')) closeStart(true); }
let START_FIRST = false;
function openStart(first) {
  closeStart(); START_FIRST = first === true;
  try { localStorage.setItem('ideaspace.seenStart', '1'); } catch {}
  // #107: lead with what to do; the storage note is one quiet line at the bottom (the strong warning is the backup nag)
  const quiet = store.desktop ? 'Saved in the app on this PC. Download a backup any time in Settings.' : 'Saved in this browser. Download a backup any time in Settings.';
  const scr = h('div', { id: 'startScreen', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Ideaspace start' },
    h('div', { class: 'stbox' },
      h('div', { class: 'stlogo' }, h('i', { innerHTML: $('#logo i') ? $('#logo i').innerHTML : '' })),
      h('h1', {}, 'Ideaspace'),
      h('p', { class: 'sttag' }, TAGLINE),
      h('div', { class: 'stbtns' },
        h('button', { class: 'btn pri', onclick: () => newBoardDialog() }, '＋ New board'),
        h('button', { class: 'btn', onclick: openBoardFile }, 'Open a file'),
        h('button', { class: 'btn sttour', onclick: () => { START_FIRST = false; closeStart(); startTour(); } }, 'Take the 1-minute tour')),
      h('div', { class: 'hmlists' }),
      typeof moveImportWanted === 'function' && moveImportWanted() ? h('p', { class: 'stmove' }, 'Moving from the old address? Import your backup here. ', h('button', { class: 'btn', type: 'button', onclick: () => $('#importIn').click() }, ...il('upload', 'Import backup'))) : null, // #121
      h('p', { class: 'stquiet' }, quiet),
      h('button', { class: 'stx', 'aria-label': 'Close the start screen', title: 'Close (Esc)', onclick: () => closeStart(true) }, lic('close')))); // last in the DOM, top right on screen
  document.body.append(scr); document.addEventListener('keydown', startKeys);
  if (typeof refreshHomeLists === 'function') refreshHomeLists(); // #87: Pinned and Recent
  setTimeout(() => { const b = scr.querySelector('.stbtns .btn'); b && b.focus(); }, 30);
}
async function showPersistState(el) {
  if (store.desktop || !navigator.storage || !navigator.storage.persisted) return;
  let on = false; try { on = await navigator.storage.persisted(); } catch {}
  el.textContent = '';
  if (on) el.append('✓ This browser has agreed to keep your boards (persistent storage is on).');
  else el.append('Your browser may clear its storage when the disk is nearly full. ', h('button', { class: 'linkbtn', onclick: async () => { let ok = false; try { ok = await navigator.storage.persist(); } catch {} toast(ok ? 'Done — this browser will keep your boards.' : 'The browser said no. It decides by itself (installing Ideaspace as an app or bookmarking it often helps). Save to a file to be safe.'); showPersistState(el); } }, 'Ask it to keep them'));
}

/* --- New board dialog --- */
function newBoardDialog() {
  const space = isRoot(curSpace) && curSpace !== 'unsorted' ? curSpace : firstSpace();
  const name = h('input', { class: 'inp', placeholder: 'Board name', value: '', 'aria-label': 'Board name', maxLength: 120 });
  const opt = (val, title, sub, checked) => h('label', { class: 'nbopt' }, h('input', { type: 'radio', name: 'nbwhere', value: val, checked }), h('span', {}, h('b', {}, title), h('small', {}, sub)));
  const dl = h('input', { type: 'checkbox' });
  const body = h('div', { class: 'nbdlg' },
    h('label', { class: 'nblab' }, 'Name', name),
    h('fieldset', {}, h('legend', {}, 'Where to keep it'),
      opt('local', store.desktop ? 'In the Ideaspace app' : 'This browser only', store.desktop ? 'Saved in boards.json on this PC, like your other boards.' : 'Quick and private. Browser storage can be cleared, so download a backup now and then.', true),
      FS_OK ? opt('file', 'A file on my device', 'Pick a file (.ideaspace.json). Changes save to it automatically, and you can back it up, sync it or send it like any file.', false)
        : h('div', { class: 'nbnote' }, h('p', {}, 'This browser can’t save straight to a file (Chrome and Edge can).'), h('label', {}, dl, ' Download a copy as soon as it’s made'))),
    h('p', { class: 'muted', style: 'margin:8px 0 0' }, `It goes in “${boardTitle(space)}”.`));
  const create = async () => {
    const where = (body.querySelector('input[name=nbwhere]:checked') || {}).value || 'local';
    const title = name.value.trim() || 'Untitled board';
    close(); closeStart(); checkpoint();
    const b = makeCard('board', space, Object.assign({ title }, freeSpot(space))); save();
    openBoard(b.id);
    if (where === 'file') { // still inside the click, so the browser lets the save window open
      let handle;
      try { handle = await window.showSaveFilePicker({ suggestedName: safeName(title) + '.ideaspace.json', types: FILE_TYPES }); }
      catch (e) { toast(e && e.name === 'AbortError' ? 'No file chosen — the board is kept in this browser. Use the save chip to pick a file later.' : 'Couldn’t open the save window: ' + e.message); return; }
      if (await linkBoardToFile(b.id, handle)) toast(`“${title}” saves to ${handle.name}.`);
    } else if (dl.checked) downloadBoardFile(b.id);
  };
  name.addEventListener('keydown', e => { if (e.key === 'Enter') create(); });
  const close = modal('New board', body, [h('button', { class: 'btn tert', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn pri', onclick: create }, 'Create')]);
  setTimeout(() => name.focus(), 30);
}

/* --- Backup reminder (#124): "Download a backup?" every 3 weeks, for boards that are only in this browser.
   Only when there are at least 3 things of your own (not the welcome cards), 3 weeks or more old, that no linked file or
   recent download covers. Never on a first visit, while presenting, typing, in a dialog or as a guest in a live board;
   it waits and tries again. It never takes the focus. Settings › Backup turns it off. --- */
const DAY = 864e5;
function exportLog() { try { return JSON.parse(localStorage.getItem('ideaspace.lastExport') || '{}'); } catch { return {}; } }
function markExported(id) { try { const m = exportLog(); m[id] = Date.now(); localStorage.setItem('ideaspace.lastExport', JSON.stringify(m)); } catch {} hideBackupNag(); }
function hideBackupNag() { const n = $('#backupNag'); if (n) n.remove(); }
const NAG_EVERY = 21 * DAY, NAG_OFF = 'ideaspace.backupReminder', NAG_FIRST = 'ideaspace.firstVisit';
const nagOn = () => { try { return localStorage.getItem(NAG_OFF) !== 'off'; } catch { return false; } };
function setBackupReminder(on) { try { localStorage.setItem(NAG_OFF, on ? 'on' : 'off'); } catch {} if (on) checkBackupNag(); else hideBackupNag(); }
function nagSnooze() { try { return JSON.parse(localStorage.getItem('ideaspace.nagSnooze') || '{}') || {}; } catch { return {}; } }
const nagGuest = () => typeof CO === 'object' && !!CO.s && CO.s.role === 'guest';
const nagBusy = () => !!document.querySelector('#present, #dkpresent, #startScreen, .modal-bg, .coach') || document.body.classList.contains('focusmode') || isTypingTarget(document.activeElement);
/** Is it time to ask? Returns { last } (when the last backup was made, 0 = never) or null. */
async function backupDue(now = Date.now()) {
  if (store.desktop || SAVE_MODE || !FILES.ready || !S || !nagOn() || nagGuest() || now < (+nagSnooze().all || 0)) return null;
  let first = 0; try { first = +localStorage.getItem(NAG_FIRST) || 0; } catch {}
  const log = exportLog(), since = now - NAG_EVERY, recent = t => (+t || 0) > since; if (recent(first) || recent(log.all)) return null;
  const key = c => JSON.stringify([c.type, c.title || '', c.text || '', c.url || '']), welcome = new Set(Object.values(seed().cards).map(key));
  const safe = new Map(), covered = b => { if (!safe.has(b)) { const top = topBoardOf(b); safe.set(b, !!fileLinkOf(b) || recent(log[top]) || recent(log[isRoot(b) ? b : path(b)[0]])); } return safe.get(b); };
  let n = 0, oldest = now;
  const count = t => { n++; oldest = Math.min(oldest, t || now); };
  for (const c of Object.values(S.cards)) if (!c.trashed && !welcome.has(key(c)) && !covered(c.type === 'board' ? c.id : c.board)) count(c.created);
  if (store.tools) for (const st of ['maps', 'outlines', 'pages', 'decks']) { try { for (const d of await store.tools.toolDocs(st)) count(d.createdAt); } catch {} }
  return n >= 3 && oldest <= since ? { last: Math.max(0, ...Object.values(log).filter(Number.isFinite)) } : null;
}
let nagT = 0, nagRun = 0;
async function checkBackupNag() {
  clearTimeout(nagT); const run = ++nagRun, due = await backupDue().catch(() => null); if (run !== nagRun) return; // a newer check is on its way
  if (!due) return hideBackupNag();
  if ($('#backupNag')) return;
  if (nagBusy()) { nagT = setTimeout(checkBackupNag, 30000); return; }
  const later = () => { try { const m = nagSnooze(); m.all = Date.now() + NAG_EVERY; localStorage.setItem('ideaspace.nagSnooze', JSON.stringify(m)); } catch {} hideBackupNag(); };
  const when = due.last ? 'Your last backup was on ' + new Date(due.last).toLocaleDateString([], { day: 'numeric', month: 'long' }) + '.' : 'Your work is only in this browser.';
  document.body.append(h('div', { id: 'backupNag', role: 'region', 'aria-label': 'Backup reminder' },
    h('p', { role: 'status' }, h('b', {}, 'Download a backup?'), ' ', when),
    h('button', { class: 'btn', type: 'button', onclick: async () => { try { await exportData(); } catch (e) { console.error(e); toast('The backup could not be made here.'); } } }, ...il('download', 'Download backup')),
    h('button', { class: 'btn tert', type: 'button', title: 'Ask again in 3 weeks', onclick: later }, 'Not now')));
}

/* Called once the board app has started (not in the Save popup) */
function afterStart() {
  initFiles().catch(e => console.warn(e)).then(() => { FILES.ready = true; checkBackupNag(); }); // which boards save to a file is known first
  let first = false; try { first = !localStorage.getItem('ideaspace.seenStart'); } catch {}
  if (first) { try { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem(NAG_FIRST, String(Date.now())); } catch {} setTimeout(() => openStart(true), 300); }
}
