// Ideaspace — saving more than one board to a file: a space (all or some of its boards) or everything; the
// "Save to a file" dialog and Open file's "where should it go?" question. Classic script, loaded after files.js.
/* =====================================================================
   A set file (.ideaspace.json, format "ideaspace-set") holds one or more spaces. Each space in it has the same
   shape as a board file (title, root, cards, conns, view), with the space's id as the root, so it is read with
   the same checks. A set can be linked like a board: its key in FILES is "set:<space id>" or "set:all", and
   writeFile / checkFile in files.js write it a moment after each change.
   ===================================================================== */
const SET_FORMAT = 'ideaspace-set', SET_VERSION = 1;
const setKey = scope => scope.type === 'all' ? 'set:all' : 'set:' + scope.space;
const isSetKey = id => typeof id === 'string' && id.startsWith('set:');
const linkLabel = id => id === 'set:all' ? 'everything' : isSetKey(id) ? `the space “${boardTitle(id.slice(4))}”` : `“${boardTitle(id)}”`;
// what a link covers, in words for the chip and the file menu
function linkWhat(id) {
  const rec = FILES.links.get(id);
  if (!isSetKey(id)) return 'this board';
  if (id === 'set:all') return 'everything';
  const n = rec && rec.scope && rec.scope.boards ? rec.scope.boards.length : 0;
  return n ? `${n} board${n === 1 ? '' : 's'} of “${boardTitle(rec.scope.space)}”` : `the space “${boardTitle(id.slice(4))}”`;
}
// the file that the place you are looking at saves to: its own board file first, then its space, then everything
function fileLinkOf(id) {
  const b = fileRootOf(id); if (b) return b;
  const space = isRoot(id) ? id : (path(id)[0] || curSpace);
  const r = FILES.links.get('set:' + space);
  if (r && r.scope && (!r.scope.boards || id === space || r.scope.boards.includes(topBoardOf(id)))) return r.id;
  return FILES.links.has('set:all') ? 'set:all' : null;
}

/* --- Writing --- */
function topOf(id, root) { let c = S.cards[id], g = 0; while (c && c.board !== root && g++ < 100) c = S.cards[c.board]; return c && c.board === root ? c.id : null; }
function spaceEntry(root, boards, loose) {
  const keep = id => { const t = topOf(id, root); if (!t) return false; return S.cards[t].type === 'board' ? !boards || boards.includes(t) : loose !== false; };
  const cards = descendants(root).filter(keep).map(id => S.cards[id]).filter(c => c && !c.trashed && alive(c)).map(c => JSON.parse(JSON.stringify(c)));
  const ids = new Set(cards.map(c => c.id));
  const conns = Object.values(S.conns).filter(k => ids.has(k.from) && ids.has(k.to)).map(k => JSON.parse(JSON.stringify(k)));
  const bg = {}; [root, ...cards.filter(c => c.type === 'board').map(c => c.id)].forEach(id => { if (S.boardBg && S.boardBg[id]) bg[id] = S.boardBg[id]; });
  return { title: boardTitle(root), root, cards, conns, view: { bg } };
}
function setRoots(scope) {
  if (scope.type === 'all') return [...S.spaces.map(sp => sp.id), ...(children('unsorted').length ? ['unsorted'] : [])];
  return spaceById(scope.space) ? [scope.space] : [];
}
function setPayload(scope) {
  const one = scope.type === 'space';
  return { format: SET_FORMAT, version: SET_VERSION, app: 'Ideaspace ' + APP_VERSION, scope: scope.type, title: one ? boardTitle(scope.space) : 'Everything',
    spaces: setRoots(scope).map(r => spaceEntry(r, one ? scope.boards : null, one ? scope.loose : true)) };
}
/** #123: “Everything” also holds the maps, outlines, pages and decks (with their links and pictures), as the full backup does. */
async function setPayloadFull(scope) {
  const full = scope.type === 'all' && store.tools ? await fullBackupData() : {}, p = setPayload(scope); // boards read last, so they are the newest
  if (hasTools(full.tools)) p.tools = full.tools;
  if (full.incomplete) Object.defineProperty(p, 'incomplete', { value: true }); // some documents could not be read (not written to the file)
  return p;
}
const TOOL_KINDS = ['maps', 'outlines', 'pages', 'decks'];
const hasTools = t => !!t && typeof t === 'object' && TOOL_KINDS.some(k => Array.isArray(t[k]) && t[k].length);
/** A changed map, outline, page or deck also writes a linked “everything” file (boards do this in save()). */
function watchToolDocs() {
  const st = store.tools; if (!st || st.filesWatched) return; st.filesWatched = true;
  for (const fn of ['putToolDoc', 'deleteToolDoc', 'putLink', 'deleteLink']) {
    const was = st[fn]; if (typeof was !== 'function') continue;
    st[fn] = async function (...a) { const r = await was.apply(this, a); if (FILES.links.has('set:all')) scheduleFileWrites(); return r; };
  }
}
/** Brings a file's maps, outlines, pages and decks in through restoreTools(), without replacing anything of yours: one that
 *  is already here unchanged is skipped, and one that differs comes in as a copy, “… (from file)”. Returns how many came in. */
async function bringTools(tools, cards = null) { // cards: where the file's cards went (their id in the file → their id here)
  if (!hasTools(tools) || !store.tools) return 0;
  const TOOL_OF = { maps: 'map', outlines: 'outline', pages: 'page', decks: 'slides' }, ids = new Map(), out = {};
  const same = d => { const { rev, createdAt, updatedAt, deletedAt, ...rest } = d; return canonJSON(rest); };
  const mine = (await fullBackupData()).tools || {}; // with the pictures written in, as they are in the file
  for (const k of TOOL_KINDS) {
    const all = new Map((await store.tools.toolDocs(k, { withDeleted: true })).map(d => [d.id, d])), here = new Map((mine[k] || []).map(d => [d.id, d]));
    out[k] = [];
    for (const d of Array.isArray(tools[k]) ? tools[k] : []) {
      if (!d || typeof d !== 'object' || !ID_RE.test(String(d.id))) continue;
      const old = here.get(d.id) || all.get(d.id);
      if (!old) { out[k].push(d); continue; }
      if (same(old) === same(d)) { if (old.deletedAt) out[k].push(d); continue; } // in the Trash: it comes back
      const id = uid(); ids.set(TOOL_OF[k] + ':' + d.id, id); out[k].push({ ...d, id, title: String(d.title || 'Untitled').slice(0, 180) + ' (from file)' });
    }
  }
  // a reference ({ tool, doc }) to a document that got a new id follows it
  const follow = v => { if (Array.isArray(v)) return v.map(follow); if (!v || typeof v !== 'object') return v;
    const o = {}; for (const [k, x] of Object.entries(v)) o[k] = follow(x); const n = typeof v.tool === 'string' && ids.get(v.tool + ':' + v.doc); if (n) o.doc = n; return o; };
  for (const k of TOOL_KINDS) out[k] = follow(out[k]);
  if (cards) out.maps = out.maps.map(m => { // #29: an idea that links to a card follows it when the card got a fresh id; otherwise the link stays as it is
    if (!m.nodes || typeof m.nodes !== 'object') return m; const nodes = {};
    for (const [k, n] of Object.entries(m.nodes)) { const l = n && n.link; nodes[k] = l && typeof l === 'object' && (cards.has(l.card) || cards.has(l.board)) ? { ...n, link: { ...l, card: cards.get(l.card) || l.card, ...(l.board ? { board: cards.get(l.board) || l.board } : {}) } } : n; }
    return { ...m, nodes };
  });
  if (cards) { // #27 #28: the same for the cards that a page's blocks mention or cite
    const to = l => (l && typeof l === 'object' && (cards.has(l.card) || cards.has(l.board)) ? { ...l, ...(l.card ? { card: cards.get(l.card) || l.card } : {}), ...(l.board ? { board: cards.get(l.board) || l.board } : {}) } : l);
    out.pages = out.pages.map(p => (Array.isArray(p.blocks) ? { ...p, blocks: p.blocks.map(b => { if (!b || !(Array.isArray(b.notes) || Array.isArray(b.mentions))) return b; const n = { ...b }; for (const k of ['notes', 'mentions']) if (Array.isArray(b[k])) n[k] = b[k].map(to); return n; }) } : p));
  }
  const known = new Set((await store.tools.links()).map(l => l.id));
  out.links = (Array.isArray(tools.links) ? tools.links : []).filter(l => l && typeof l === 'object').map(l => { const n = follow(l), moved = canonJSON(n) !== canonJSON(l); return moved ? { ...n, id: 'ln-' + uid() } : n; }).filter(l => !known.has(l.id));
  return restoreTools(out);
}
// fingerprint of a set's content (order of keys and cards does not count), the same way as for a board
const setHash = p => hashOf({ title: p.title, icon: p.tools ? canonJSON(p.tools) : '', color: '', cards: [], conns: [], view: p.spaces.map(e => [e.title, e.root, byIdSort(e.cards), byIdSort(e.conns), e.view]) });

/* --- Reading. Never throws: { data } or { error } --- */
function parseSetFile(d, name) {
  if (typeof d.version === 'number' && d.version > SET_VERSION) return { error: `${name} was saved by a newer Ideaspace (file format ${d.version}). Update Ideaspace to open it — the file was not changed.` };
  if (!Array.isArray(d.spaces) || !d.spaces.length) return { error: `${name} has no boards in it. It may be damaged. Nothing was changed.` };
  const spaces = []; let skipped = 0;
  for (const e of d.spaces.slice(0, 200)) {
    if (!e || typeof e !== 'object' || Array.isArray(e)) continue;
    const r = parseBoardFile(JSON.stringify(Object.assign({}, e, { format: BOARD_FORMAT, version: BOARD_VERSION, title: e.title || 'Space' })), name);
    if (r.data) { spaces.push(r.data); skipped += r.data.skipped || 0; }
  }
  if (!spaces.length) return { error: `${name} is missing its boards. It may be damaged. Nothing was changed.` };
  return { data: { set: true, scope: d.scope === 'all' ? 'all' : 'space', title: String(d.title || 'Ideaspace file').slice(0, 200), spaces, skipped, tools: hasTools(d.tools) ? d.tools : null } }; // each document is checked by the store when it is added
}
function parseAnyFile(text, name) {
  let d; try { d = JSON.parse(text); } catch { return parseBoardFile(text, name); }
  return d && typeof d === 'object' && !Array.isArray(d) && d.format === SET_FORMAT ? parseSetFile(d, name) : parseBoardFile(text, name);
}

/* --- Putting a file's cards into a space. Ids are kept when they are free; what is added sits beside what is there --- */
function addSpaceNamed(name) { const sp = { id: 's' + uid(), name: String(name || 'Space').slice(0, 60) }; S.spaces.push(sp); return sp.id; }
function addIntoRoot(d, root, moved) { // moved: a Map that is told where each card went (#29)
  const clash = id => !!S.cards[id] || isRoot(id), map = { [d.root]: root }, used = new Set();
  d.cards.forEach(c => { const id = clash(c.id) || used.has(c.id) ? uid() : c.id; map[c.id] = id; used.add(id); });
  if (moved) for (const [k, v] of Object.entries(map)) moved.set(k, v);
  const tops = d.cards.filter(c => c.board === d.root), here = children(root).filter(c => Number.isFinite(c.x));
  let dx = 0, dy = 0;
  if (tops.length && here.length) {
    const minX = Math.min(...tops.map(c => c.x || 0)), minY = Math.min(...tops.map(c => c.y || 0));
    dx = Math.max(...here.map(c => (c.x || 0) + (c.w || 240))) + 120 - minX; dy = Math.min(...here.map(c => c.y || 0)) - minY;
  }
  d.cards.forEach(c => { const n = Object.assign({}, c, { id: map[c.id], board: map[c.board] || root }); if (c.board === d.root) { n.x = (c.x || 0) + dx; n.y = (c.y || 0) + dy; } S.cards[n.id] = n; maxZ = Math.max(maxZ, n.z || 0); });
  d.conns.forEach(k => { const id = S.conns[k.id] ? uid() : k.id; S.conns[id] = Object.assign({}, k, { id, from: map[k.from], to: map[k.to] }); });
  if (!S.boardBg) S.boardBg = {};
  for (const [k, v] of Object.entries(d.bg || {})) { if (k === d.root) { if (!S.boardBg[root]) S.boardBg[root] = v; } else if (map[k]) S.boardBg[map[k]] = v; }
  return root;
}

/* --- Linking a set to a file --- */
async function linkSetToFile(scope, handle) {
  const key = setKey(scope);
  for (const [other, rec] of FILES.links) if (other !== key) { try { if (await rec.handle.isSameEntry(handle)) { toast(`That file is already used by ${linkLabel(other)}. Choose another name.`); return false; } } catch {} }
  return startLink({ id: key, scope, handle, name: handle.name, lastHash: null, lastModified: 0, blocked: null });
}
// a linked set's file was changed outside Ideaspace (a set is not merged card by card: keep yours, or take theirs as a copy)
async function setChangedOutside(id, rec, file) {
  setFileStatus(id, 'conflict', `${rec.name} was changed outside Ideaspace.`);
  if (conflictOpen.has(id)) return;
  conflictOpen.add(id);
  let parsed; try { parsed = parseAnyFile(await file.text(), rec.name); } catch { parsed = { error: 'The file can’t be read.' }; }
  const done = () => { conflictOpen.delete(id); close(); };
  const keepMine = async () => { done(); rec.lastModified = file.lastModified; await FILES.put(rec); writeFile(id, { force: true }); };
  const copy = async () => {
    done(); checkpoint();
    const list = parsed.data.set ? parsed.data.spaces : [Object.assign({}, parsed.data, { cards: parsed.data.cards })];
    const ids = list.map(e => { const sid = addSpaceNamed(e.title + ' (from file)'); if (parsed.data.set) addIntoRoot(e, sid); else addBoardFromData(e, sid); return sid; });
    save(); await bringTools(parsed.data.tools); rec.lastModified = file.lastModified; await FILES.put(rec); writeFile(id, { force: true });
    openBoard(ids[0]); toast(`The file’s version was added as ${ids.length > 1 ? ids.length + ' new spaces' : 'a new space'}. Your version stays in ${rec.name}.`);
  };
  const close = modal('The file was changed outside Ideaspace', h('div', {},
    h('p', { style: 'margin-top:0' }, `“${rec.name}” is different from what Ideaspace last saved there — maybe it was edited in another program or on another computer.`),
    h('p', { class: 'muted' }, parsed.error ? parsed.error + ' You can still keep your version (it will replace the file).' : 'Keep your version (it replaces the file), or add the file’s version as a copy and then keep yours.')),
    [h('button', { class: 'btn', onclick: () => { done(); setFileStatus(id, 'conflict', 'Waiting for you to choose a version.'); } }, 'Decide later'),
      parsed.error ? null : h('button', { class: 'btn', onclick: copy }, 'Add the file’s version as a copy'),
      h('button', { class: 'btn pri', onclick: keepMine }, 'Keep mine')].filter(Boolean));
}

/* --- The "Save to a file" dialog: this board, a space (and which of its boards), or everything --- */
function openSaveDialog(id) {
  const board = (typeof id === 'string' && S.cards[id] && alive(S.cards[id]) && id) || fileRootOf(cur) || topBoardOf(cur);
  let canPick = FS_OK; // no file window in this browser (Safari, Firefox), or it would not open: Download instead, and why
  const spaceNow = isRoot(curSpace) && curSpace !== 'unsorted' ? curSpace : firstSpace();
  const boardsIn = sid => children(sid).filter(c => c.type === 'board').sort((a, b) => (a.title || '').localeCompare(b.title || ''));
  const nBoards = S.spaces.reduce((n, sp) => n + boardsIn(sp.id).length, 0);
  const opt = (val, title, sub) => h('label', { class: 'nbopt' + (val === 'board' && !board ? ' off' : '') },
    h('input', { type: 'radio', name: 'svwhat', value: val, checked: val === (board ? 'board' : 'space'), disabled: val === 'board' && !board }),
    h('span', {}, h('b', {}, title), h('small', {}, sub)));
  const spSel = h('select', { class: 'inp', 'aria-label': 'Space' }, ...S.spaces.map(sp => h('option', { value: sp.id, selected: sp.id === spaceNow }, sp.name)));
  const list = h('div', { class: 'svboards', role: 'group', 'aria-label': 'Boards to include' });
  const spaceBox = h('div', { class: 'svspace' }, spSel, list);
  const fname = h('input', { class: 'inp', 'aria-label': 'File name', maxLength: 120, spellcheck: false });
  const okBtn = h('button', { class: 'btn pri' }, canPick ? 'Save' : 'Download');
  const body = h('div', { class: 'nbdlg svdlg' },
    h('fieldset', {}, h('legend', {}, 'What to save'),
      opt('board', 'This board', board ? `“${boardTitle(board)}” and everything inside it.` : 'Open a board to save just that board.'),
      opt('space', 'A space', 'Choose a space, then the boards to include.'), spaceBox,
      opt('all', 'Everything', `All ${S.spaces.length} space${S.spaces.length === 1 ? '' : 's'} and ${nBoards} board${nBoards === 1 ? '' : 's'}, with your maps, outlines, pages and slides.`)),
    h('label', { class: 'nblab' }, 'File name', fname),
    canPick ? h('p', { class: 'muted svnote' }, 'You pick where the file goes. Ideaspace then keeps saving to it as you work.')
      : h('div', { class: 'nbnote' }, h('p', {}, 'This browser can’t keep saving to a file (Chrome and Edge can), so Ideaspace downloads a copy instead.')));
  const what = () => (body.querySelector('input[name=svwhat]:checked') || {}).value || 'space';
  let edited = false;
  const suggest = () => safeName(what() === 'board' ? boardTitle(board) : what() === 'space' ? boardTitle(spSel.value) : 'Ideaspace - everything') + '.ideaspace.json';
  const sync = () => {
    if (!edited) fname.value = suggest();
    spaceBox.classList.toggle('off', what() !== 'space');
    okBtn.disabled = what() === 'space' && !list.querySelector('input:checked');
  };
  const fill = () => {
    list.textContent = '';
    const bs = boardsIn(spSel.value), loose = children(spSel.value).filter(c => c.type !== 'board').length;
    if (!bs.length && !loose) list.append(h('p', { class: 'muted' }, 'This space is empty.'));
    if (bs.length > 1) list.append(h('label', { class: 'svb svall' }, h('input', { type: 'checkbox', checked: true, onchange: e => { list.querySelectorAll('input[data-b]').forEach(i => { i.checked = e.target.checked; }); sync(); } }), h('b', {}, 'All boards')));
    bs.forEach(b => list.append(h('label', { class: 'svb' }, h('input', { type: 'checkbox', 'data-b': b.id, checked: true }), b.title || 'Untitled board')));
    if (loose) list.append(h('label', { class: 'svb' }, h('input', { type: 'checkbox', 'data-loose': '1', checked: true }), `Cards on the space itself (${loose})`));
    sync();
  };
  fname.addEventListener('input', () => { edited = true; });
  body.addEventListener('change', e => {
    if (e.target === spSel) { body.querySelector('input[value=space]').checked = true; fill(); return; }
    if (e.target.dataset && e.target.dataset.b) { const all = list.querySelector('.svall input'); if (all) all.checked = [...list.querySelectorAll('input[data-b]')].every(i => i.checked); body.querySelector('input[value=space]').checked = true; }
    sync();
  });
  spaceBox.addEventListener('pointerdown', () => { const r = body.querySelector('input[value=space]'); if (!r.checked) { r.checked = true; sync(); } });
  okBtn.onclick = async () => {
    const w = what(); let name = fname.value.trim() || suggest(); if (!/\.json$/i.test(name)) name += '.ideaspace.json';
    let scope = null;
    if (w === 'space') {
      const bs = [...list.querySelectorAll('input[data-b]')], lo = list.querySelector('input[data-loose]');
      const picked = bs.filter(i => i.checked).map(i => i.dataset.b);
      scope = { type: 'space', space: spSel.value, boards: picked.length === bs.length ? null : picked, loose: lo ? lo.checked : true }; // every board ticked: boards added later are saved too
    } else if (w === 'all') scope = { type: 'all' };
    if (!canPick) {
      close();
      const p = scope ? await setPayloadFull(scope) : boardFilePayload(board);
      downloadBlob(new Blob([payloadText(p)], { type: 'application/json' }), name);
      markExported(scope ? scope.type === 'all' ? 'all' : scope.space : board);
      doneFlash($('#fileChip'), 'Saved ✓'); // #80
      return toast(p.incomplete ? 'This file has your boards, but some maps, outlines, pages or slides could not be read.' : `Downloaded ${name}. Open it later with Open file.`);
    }
    let handle; // the save window opens straight from this click, as browsers require
    try { handle = await window.showSaveFilePicker({ suggestedName: name, types: FILE_TYPES }); }
    catch (e) {
      if (e && e.name === 'AbortError') return; // cancelled: nothing changes and the question stays open
      canPick = false; okBtn.textContent = 'Download'; okBtn.focus();
      const note = body.querySelector('.svnote'); if (note) note.replaceWith(h('div', { class: 'nbnote', role: 'status' }, h('p', {}, 'Your browser didn’t open its save window here, so Ideaspace can download a copy instead.')));
      return;
    }
    close();
    const key = scope ? setKey(scope) : board;
    const ok = scope ? await linkSetToFile(scope, handle) : await linkBoardToFile(board, handle);
    if (ok) { doneFlash($('#fileChip'), 'Saved ✓'); toast(`Autosaving to ${handle.name}`, 'Stop', () => moveToBrowserOnly(key), 9000); } // #80
  };
  const close = modal('Save to a file', body, [h('button', { class: 'btn', onclick: () => close() }, 'Cancel'), okBtn]);
  fill();
  setTimeout(() => { const r = body.querySelector('input[name=svwhat]:checked'); r && r.focus(); }, 30);
}

/* --- Open file: ask where it goes, then add it (and keep it linked when the file can be saved back to) --- */
function askOpenWhere(data, name, done) {
  const space = isRoot(curSpace) && curSpace !== 'unsorted' ? curSpace : firstSpace();
  const n = data.set ? data.spaces.length : 1;
  const holds = data.set ? (n > 1 ? `${n} spaces` : `the space “${data.spaces[0].title}”`) : `the board “${data.title}”`;
  const opt = (val, title, sub, checked) => h('label', { class: 'nbopt' }, h('input', { type: 'radio', name: 'opwhere', value: val, checked }), h('span', {}, h('b', {}, title), h('small', {}, sub)));
  const body = h('div', { class: 'nbdlg' },
    h('p', { style: 'margin-top:0' }, `${name} holds ${holds}.`),
    h('fieldset', {}, h('legend', {}, 'Where should it go?'),
      opt('here', `Into this space (“${boardTitle(space)}”)`, data.set ? 'Its boards and cards are added beside what is already here.' : 'Added as a board in this space.', true),
      opt('new', n > 1 ? 'As new spaces' : 'As a new space', n > 1 ? 'Each space in the file becomes a space of its own.' : 'A space of its own, next to your others.', false)));
  const go = () => { const w = (body.querySelector('input[name=opwhere]:checked') || {}).value || 'here'; close(); done(w, space); };
  body.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  const close = modal('Open file', body, [h('button', { class: 'btn', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn pri', onclick: go }, 'Open')]);
  setTimeout(() => { const r = body.querySelector('input:checked'); r && r.focus(); }, 30);
}
async function placeOpened(data, where, space, name, link) {
  closeStart(); checkpoint();
  const had = new Set(Object.keys(S.cards)), moved = new Map();
  let go, linked = false;
  if (!data.set) {
    const id = addBoardFromData(data, where === 'new' ? addSpaceNamed(data.title) : space); save(); go = id;
    if (link) { await FILES.put({ id, handle: link.handle, name: link.handle.name, lastModified: link.file.lastModified, lastHash: hashOf(boardFilePayload(id)), blocked: null }); setFileStatus(id, 'saved', ''); linked = true; }
  } else if (where === 'here') { data.spaces.forEach(e => addIntoRoot(e, space, moved)); save(); await bringTools(data.tools, moved); go = space; }
  else {
    const ids = data.spaces.map(e => addIntoRoot(e, addSpaceNamed(e.title), moved)); save(); await bringTools(data.tools, moved); go = ids[0];
    if (link && ids.length === 1 && !data.tools) { // an “everything” file with maps, pages… is not linked to one space, which would drop them
      const scope = { type: 'space', space: ids[0], boards: null, loose: true }, key = setKey(scope);
      await FILES.put({ id: key, scope, handle: link.handle, name: link.handle.name, lastModified: link.file.lastModified, lastHash: setHash(setPayload(scope)), blocked: null });
      setFileStatus(key, 'saved', ''); linked = true;
    }
  }
  openBoard(go); renderFileChip();
  const skipped = data.skipped ? ` (${data.skipped} damaged card${data.skipped === 1 ? ' was' : 's were'} skipped)` : '';
  setTimeout(() => { showRect(rectOfIds(children(cur).filter(c => !had.has(c.id)).map(c => c.id)) || contentBounds()); toast(linked ? `Opened ${name}${skipped}. Changes save to the file.`
    : link ? `Added a copy of ${name}${skipped}. To keep saving to a file, use Save to a file.`
    : `Added a copy of ${name}${skipped}. This browser can’t save back to files — use Save to a file to download a copy.`); }, 120);
}
