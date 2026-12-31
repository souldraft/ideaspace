/* ---------- auto-save (#176) ----------
   Every editor already saves shortly after a pause. This file makes sure that nothing depends on that pause:
   1. every 5 seconds whatever is still waiting is saved, also in the middle of typing;
   2. a save that failed is tried again by itself, for boards, maps, outlines, pages, decks and linked files;
   3. when the window is hidden or closed, everything is saved at once, and what may not get there in time is noted in
      localStorage (the only thing a closing page can surely write). The next start puts it back (autoRecover). */
const AUTO_EVERY = 5000, AUTO_RETRY = 9000, AUTO_FILE_RETRY = 30000, AUTO_NOTE = 'ideaspace.unsaved.';
const AUTO = {
  base: null,           // the boards as last saved (a copy)
  going: [],            // copies of the boards on their way to being saved
  putting: new Map(),   // tool documents being written: "store id" -> how many
  failed: new Map(),    // tool documents that could not be written: "store id" -> { store, doc, what, rev }; rev: the one in storage then
  busy: false, tried: 0, filesTried: 0, recovered: 0, keys: [],
};
/** A copy that shares the texts and pictures, so it costs little time and memory even with big boards. */
function plainCopy(v) {
  if (Array.isArray(v)) return v.map(plainCopy);
  if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = plainCopy(v[k]); return o; }
  return v;
}
const autoEditors = () => [['maps', MP, 'doc', mpSave, 'map'], ['outlines', OL, 'doc', olSave, 'outline'], ['pages', PG, 'doc', pgSave, 'page'], ['decks', DK, 'deck', saveDeck, 'deck']];
const autoBoardsDirty = () => !!(saveTimer || burst || saving || AUTO.going.length || SAVE_STATE.failed);
const autoDirty = () => autoBoardsDirty() || AUTO.putting.size > 0 || AUTO.failed.size > 0 || autoEditors().some(([, T]) => T.saveT);

/** Writes one open map, outline, page or deck. When that fails it is remembered, and tried again until it works. */
async function putOpenDoc(store_, doc, what) {
  const st = store.tools, k = store_ + ' ' + doc.id; let n = null;
  AUTO.putting.set(k, (AUTO.putting.get(k) || 0) + 1);
  try { n = await st.putToolDoc(store_, doc); } catch (e) { console.warn('save', what, e); }
  finally { const left = AUTO.putting.get(k) - 1; if (left) AUTO.putting.set(k, left); else AUTO.putting.delete(k); }
  if (n) { if (AUTO.failed.delete(k) && !AUTO.failed.size) toast('Saved again.'); return n; }
  if (!AUTO.failed.has(k)) toast(`This ${what} could not be saved. Ideaspace keeps trying.`);
  AUTO.failed.set(k, { store: store_, doc: plainCopy(doc), what, rev: doc.rev || 0 }); return null;
}
/** A document opened again before its failed save got through: as you left it, not as it is in storage. */
const autoDocs = (store_, docs) => (AUTO.failed.size ? docs.map(d => { const f = AUTO.failed.get(store_ + ' ' + d.id); return f && (d.rev || 0) <= f.rev ? { ...plainCopy(f.doc), rev: d.rev } : d; }) : docs);
const autoSame = d => autoHash({ ...d, rev: 0, updatedAt: 0, createdAt: 0 });
const autoAside = d => ({ ...plainCopy(d), id: uid(), title: (d.title || 'Untitled').slice(0, 180) + ' (recovered)' });
async function autoRetryDocs() {
  for (const [k, f] of [...AUTO.failed]) {
    const ed = autoEditors().find(([s, T, d]) => s === f.store && T[d] && T[d].id === f.doc.id);
    try {
      const now = await store.tools.toolDoc(f.store, f.doc.id); if (!now || now.deletedAt) { AUTO.failed.delete(k); continue; } // deleted meanwhile: it stays deleted
      if ((now.rev || 0) > f.rev) { // another window saved it since: theirs stays, yours is kept next to it
        if (autoSame(now) !== autoSame(f.doc) && !(await store.tools.putToolDoc(f.store, autoAside(ed ? ed[1][ed[2]] : f.doc)))) continue;
        AUTO.failed.delete(k); if (ed) { clearTimeout(ed[1].saveT); ed[1].saveT = 0; } toast('This was also changed in another window. Your version is kept as “(recovered)”.'); if (ed) await renderTool(); continue;
      }
    } catch { continue; }
    if (ed) await ed[3](); else await putOpenDoc(f.store, f.doc, f.what);
  }
}
/** Everything that waits, now. Nothing waiting: nothing happens. */
async function autoFlush(retry) {
  if (SAVE_MODE || !started) return;
  if (saveTimer || burst) saveNow(); else if (retry && SAVE_STATE.failed && !saving) saveNow('retry');
  const jobs = [saveChain];
  if (store.tools) { for (const [, T, d, put] of autoEditors()) if (T[d] && T.saveT) jobs.push(put()); if (retry && AUTO.failed.size) jobs.push(autoRetryDocs()); }
  await Promise.all(jobs);
  if (fileTimer && !fileBusy && FILES.links.size) { clearTimeout(fileTimer); fileTimer = null; await writeAllFiles(); }
}
async function autoTick() {
  if (AUTO.busy || pressing) return; AUTO.busy = true; // while a card is being dragged there is nothing final to save
  try {
    const now = Date.now(), retry = now - AUTO.tried >= AUTO_RETRY; if (retry) AUTO.tried = now;
    await autoFlush(retry);
    if (now - AUTO.filesTried >= AUTO_FILE_RETRY && !fileBusy) { AUTO.filesTried = now; const bad = [...FILES.links.keys()].filter(id => FILES.status.get(id) === 'error');
      if (bad.length) { fileBusy = true; try { for (const id of bad) await writeFile(id, { quiet: true }); } finally { fileBusy = false; if (fileAgain) { fileAgain = false; scheduleFileWrites(); } } } }
  } catch (e) { console.warn('auto-save', e); } finally { AUTO.busy = false; }
}

/* ---------- closing ---------- */
const autoHash = v => { const s = canonJSON(v === undefined ? null : v); let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length; };
/** One thing of the boards, by the names outsideChanges() uses. */
const autoAt = (s, k, id) => (k === 'rest' ? (id in s ? { v: s[id] } : null) : LISTS.includes(k) ? (s[k] || []).find(x => x.id === id) || null : (s[k] || {})[id] || null);
function autoNote() {
  if (SAVE_MODE || !started) return; const key = AUTO_NOTE + TAB_ID, note = { at: Date.now(), boards: [], docs: [] };
  if (autoBoardsDirty() && AUTO.base) {
    const may = [AUTO.base, ...AUTO.going]; // what storage can hold when this window is gone
    note.boards = outsideChanges(AUTO.base, AUTO.base, S).map(({ k, id }) => ({ k, id, val: autoAt(S, k, id), was: [...new Set(may.map(s => autoHash(autoAt(s, k, id))))] }));
  }
  const docs = new Map([...AUTO.failed].map(([k, f]) => [k, { store: f.store, doc: { ...f.doc, rev: f.rev }, n: 0 }]));
  for (const [s, T, d] of autoEditors()) { const doc = T[d], k = doc && s + ' ' + doc.id; if (doc && (T.saveT || AUTO.putting.has(k) || AUTO.failed.has(k))) docs.set(k, { store: s, doc: { ...(s === 'pages' ? pgOut(doc) : doc), rev: AUTO.failed.has(k) ? AUTO.failed.get(k).rev : doc.rev }, n: AUTO.putting.get(k) || 0 }); }
  note.docs = [...docs.values()];
  if (!note.boards.length && !note.docs.length) return void localStorage.removeItem(key);
  try { localStorage.setItem(key, JSON.stringify(note)); }
  catch { // no room for big pictures: the words matter most
    note.boards = note.boards.filter(o => JSON.stringify(o).length < 1e5); note.docs = note.docs.filter(o => JSON.stringify(o).length < 5e5);
    try { localStorage.setItem(key, JSON.stringify(note)); } catch (e) { console.warn(e); }
  }
}
const autoForget = () => { try { localStorage.removeItem(AUTO_NOTE + TAB_ID); } catch {} };
function autoLeave() { // the note first: it is written even if the page is gone a moment later
  try { autoNote(); } catch (e) { console.warn('auto-save note', e); }
  autoFlush().then(() => { if (!autoDirty()) autoForget(); }, () => {});
}

/* ---------- the next start ---------- */
function autoNotes() {
  const out = [];
  try { for (const key of Object.keys(localStorage)) if (key.startsWith(AUTO_NOTE)) { let n = null; try { n = JSON.parse(localStorage.getItem(key)); } catch {} AUTO.keys.push(key); if (n && typeof n === 'object') out.push(n); } } catch {}
  return out.sort((a, b) => (a.at || 0) - (b.at || 0));
}
/** Puts the noted changes into s. What was changed elsewhere since then stays; your version of such a card is added next to it. */
function autoRecover(s) {
  const notes = autoNotes(); let did = 0;
  const place = id => id === 'unsorted' || (s.spaces || []).some(x => x.id === id) || !!s.cards[id];
  for (const n of notes) {
    const cards = [];
    for (const o of Array.isArray(n.boards) ? n.boards : []) {
      if (!o || typeof o.id !== 'string' || !['rest', 'spaces', 'myTemplates', 'cards', 'conns', 'boardBg'].includes(o.k) || !Array.isArray(o.was)) continue;
      const now = autoAt(s, o.k, o.id), h = autoHash(now); if (h === autoHash(o.val)) continue; // it was saved after all
      if (o.was.includes(h) || (o.k === 'cards' && o.val && !now)) { applyOutside(s, [{ k: o.k, id: o.id, val: o.val, was: sameKey(now) }]); did++; if (o.k === 'cards' && o.val) cards.push(o.id); }
      else if (o.k === 'cards' && o.val) { const id = uid(); s.cards[id] = { ...o.val, id, x: (o.val.x || 0) + 30, y: (o.val.y || 0) + 30 }; cards.push(id); did++; }
    }
    for (const id of cards) if (s.cards[id] && !place(s.cards[id].board)) s.cards[id].board = 'unsorted';
  }
  AUTO.notes = notes; AUTO.recovered += did; return did;
}
async function autoRecoverDocs() {
  const st = store.tools, left = [];
  for (const n of AUTO.notes || []) for (const o of Array.isArray(n.docs) ? n.docs : []) {
    if (!o || !o.doc || !['maps', 'outlines', 'pages', 'decks'].includes(o.store)) continue; if (!st) { left.push(o); continue; }
    try {
      const now = await st.toolDoc(o.store, o.doc.id); if (!now || now.deletedAt || autoSame(now) === autoSame(o.doc)) continue;
      const mine = (now.rev || 0) <= (o.doc.rev || 0) + (o.n || 0); // nobody else saved it since
      if (await st.putToolDoc(o.store, mine ? o.doc : autoAside(o.doc))) AUTO.recovered++;
    } catch (e) { console.warn('recover', e); left.push(o); }
  }
  return left;
}
/** The old notes go as soon as the boards in them are in storage; documents that could not be put back yet stay noted. */
function autoForgetOld() {
  if (!AUTO.docsDone) return; const keep = AUTO_NOTE + 'later';
  for (const k of AUTO.keys) { try { localStorage.removeItem(k); } catch {} } AUTO.keys = [];
  if (AUTO.left.length) { try { localStorage.setItem(keep, JSON.stringify({ at: Date.now(), boards: [], docs: AUTO.left })); } catch (e) { console.warn(e); } }
}
/** After the first save of this start. The notes go only when everything in them is in storage. */
async function autoStart() {
  AUTO.left = await autoRecoverDocs(); AUTO.docsDone = true; AUTO.notes = null; if (AUTO.keys.length && !SAVE_STATE.failed) autoForgetOld(); // otherwise the first save that works does it (core.js)
  if (AUTO.recovered) setTimeout(() => toast('Your last change before closing was kept.'), 900);
  setInterval(autoTick, AUTO_EVERY);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoLeave(); });
  addEventListener('pagehide', autoLeave);
  addEventListener('pageshow', e => { if (e.persisted) autoFlush(true).then(() => { if (!autoDirty()) autoForget(); }, () => {}); });
}
