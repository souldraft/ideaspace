// Ideaspace — moving to getideaspace.com (#185, decision 031). Boards live in the browser, separately for each address. Both
// addresses stay alive, and one button carries everything from the old one to the new one: two windows of Ideaspace talk to
// each other (postMessage, only between these two addresses), nothing goes over the internet, and the old boards stay where they are.
const MOVE_OLD = { at: 'https://souldraft.github.io', app: 'https://souldraft.github.io/ideaspace/app/' };
const MOVE_NEW = { at: 'https://getideaspace.com', app: 'https://getideaspace.com/app/' };
const MOVE_WAIT = 45000; // how long the new address waits for a sign of the old one
const MOVED_AT = 'ideaspace.movedAt', MOVED_SPACES = 'ideaspace.movedSpaces';
const moveHash = /^#(share|join)=/.test(location.hash) ? location.hash : ''; // before the app opens it and takes it out of the address
const moveMode = ['handover', 'receive', 'moving', 'moved'].find(moveFlag) || null;
/** The two addresses. For tests on this PC: http://localhost:<port> is the old one, http://127.0.0.1:<port> the new one, only with one of the words above in the address. */
const moveSides = () => {
  if (moveMode && !store.desktop && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { const s = n => ({ at: `http://${n}:${location.port}`, app: `http://${n}:${location.port}${location.pathname}` }); return { old: s('localhost'), now: s('127.0.0.1') }; }
  return { old: MOVE_OLD, now: MOVE_NEW };
};
const moveSide = () => { if (store.desktop) return null; const s = moveSides(); return location.origin === s.old.at ? 'old' : location.origin === s.now.at ? 'new' : null; };
const shareBase = () => DOMAIN_MOVE || moveSide() === 'new' ? moveSides().now.app : MOVE_OLD.app;

/** Nothing of yours here: only the welcome cards, exactly as they came. */
async function moveUntouched() {
  if (store.upgradeFailed || SAVE_STATE.failed) return false; // what is on screen may not be all there is
  const plain = s => JSON.stringify([s.spaces.map(x => x.id), Object.values(s.cards).map(c => JSON.stringify([c.type, c.board, c.title || '', c.text || '', c.url || '', (c.items || []).map(i => [i.t, !!i.d]), !!c.trashed])).sort()]);
  if (Object.keys(S.conns || {}).length || (S.myTemplates || []).length || plain(S) !== plain(seed())) return false;
  if (store.tools) for (const k of TOOL_KINDS) if ((await store.tools.toolDocs(k)).length) return false;
  return true;
}
function moveVeil(text) {
  let v = document.getElementById('moveVeil');
  if (!v) document.body.append(v = h('div', { id: 'moveVeil', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Moving your boards' }, h('div', { class: 'mvbox' }, h('h2', {}, 'Ideaspace'), h('p', { role: 'status' }), h('button', { class: 'btn', type: 'button' }, 'Cancel'))));
  v.querySelector('p').textContent = text; v.querySelector('button').hidden = !/^Bringing/.test(text); return v;
}

/* ---------- the old address gives ---------- */
/** Sends everything to a window of the new address each time that window says it is ready. Resolves with its answer. */
function moveSend(win) {
  const to = moveSides().now.at;
  return new Promise(res => {
    const on = async e => {
      if (e.origin !== to || e.source !== win || !e.data || typeof e.data !== 'object') return;
      if (e.data.ideaspaceMove === 'ready') { win.postMessage({ ideaspaceMove: 'packing' }, to); let data = null; try { if (!(await moveUntouched())) { await saveNow(); await saveChain; data = await fullBackupData(); } } catch (err) { console.error(err); win.postMessage({ ideaspaceMove: 'error' }, to); return; } win.postMessage({ ideaspaceMove: 'boards', data }, to); }
      if (e.data.ideaspaceMove === 'done') { removeEventListener('message', on); if (e.data.ok && !e.data.none) { try { localStorage.setItem(MOVED_AT, String(Date.now())); } catch {} } res(e.data); }
    };
    addEventListener('message', on);
  });
}
/** From the banner: opens the new address and hands everything over. */
function moveTakeAlong() {
  const w = open(moveSides().now.app + '?receive', 'ideaspaceMove'); if (!w) return toast('Your browser stopped the new window. Allow pop-ups for this page, then try again.');
  moveSend(w).then(() => { document.querySelectorAll('#moveBanner').forEach(b => b.remove()); moveBanner(); });
}

/* ---------- the new address takes ---------- */
/** Adds what isn't here yet. What is here stays as it is, also when it differs. */
function moveMerge(d) {
  let map = {}; try { map = JSON.parse(localStorage.getItem(MOVED_SPACES)) || {}; } catch {}
  const spaces = {}; let n = 0, kept = 0;
  for (const sp of d.spaces || []) { const id = map[sp.id] || (spaceById(sp.id) || S.cards[sp.id] ? 'mv-' + sp.id : sp.id); spaces[sp.id] = id; if (!spaceById(id)) S.spaces.push({ ...sp, id, name: id === sp.id ? sp.name : (sp.name + ' (old address)').slice(0, 80) }); }
  for (const c of Object.values(d.cards)) {
    const c2 = { ...c, board: spaces[c.board] || c.board }, here = S.cards[c.id];
    if (here) { const bare = x => canonJSON({ ...x, z: 0 }); if (bare(here) !== bare(c2)) kept++; continue; }
    S.cards[c.id] = c2; maxZ = Math.max(maxZ, c2.z || 0); n++;
  }
  for (const k of Object.values(d.conns || {})) if (!S.conns[k.id] && S.cards[k.from] && S.cards[k.to]) S.conns[k.id] = k;
  S.boardBg = S.boardBg || {}; for (const [k, v] of Object.entries(d.boardBg || {})) { const id = spaces[k] || k; if (!S.boardBg[id]) S.boardBg[id] = v; }
  const mine = new Set((S.myTemplates || []).map(t => canonJSON(t))), more = (d.myTemplates || []).filter(t => !mine.has(canonJSON(t))); if (more.length) S.myTemplates = [...(S.myTemplates || []), ...more];
  try { localStorage.setItem(MOVED_SPACES, JSON.stringify(spaces)); } catch {}
  return { n, kept };
}
/** Everything that came over, checked like a backup file and saved. Returns { ok, n, kept }. */
async function moveIn(raw) {
  const d = cleanBackup(raw), tools = d.tools || {}; for (const k of ['tools', 'backupKind', 'exportedAt', 'incomplete']) delete d[k];
  let r; const fresh = await moveUntouched(); checkpoint();
  if (fresh) { S = migrate(d); r = { n: Object.values(S.cards).filter(c => !c.trashed).length, kept: 0 }; Object.values(S.cards).forEach(c => { maxZ = Math.max(maxZ, c.z || 0); }); try { localStorage.setItem(MOVED_SPACES, JSON.stringify(Object.fromEntries(S.spaces.map(s => [s.id, s.id])))); } catch {} }
  else r = moveMerge(migrate(d));
  await saveNow(); await saveChain; if (SAVE_STATE.failed) return { ok: false, ...r };
  if (store.tools) { const add = { links: tools.links }; let want = 0; for (const k of TOOL_KINDS) { const all = new Set((await store.tools.toolDocs(k, { withDeleted: true })).map(x => x.id)); add[k] = (Array.isArray(tools[k]) ? tools[k] : []).filter(x => x && !all.has(x.id)); want += add[k].length; }
    if (want || (Array.isArray(tools.links) && tools.links.length)) r.docs = await bringTools(add) || 0; if ((r.docs || 0) < want) r.missing = want - (r.docs || 0); }
  await afterBoardsReplaced();
  return { ok: !raw.incomplete && !r.missing, ...r };
}
/** Waits for the boards from `win` (a window of the old address), brings them in and answers. */
function moveTake(win) {
  const from = moveSides().old.at;
  return new Promise(res => {
    let busy = false, heard = false, nudge = 0; const since = Date.now(), end = r => { clearInterval(nudge); removeEventListener('message', on); res(r); };
    const on = async e => {
      if (busy || e.origin !== from || e.source !== win || !e.data || typeof e.data !== 'object') return;
      heard = true;
      if (e.data.ideaspaceMove === 'error') { busy = true; return end({ ok: false }); }
      if (e.data.ideaspaceMove === 'hello') return win.postMessage({ ideaspaceMove: 'ready' }, from);
      if (e.data.ideaspaceMove !== 'boards') return;
      busy = true; let r; try { r = e.data.data ? await moveIn(e.data.data) : { ok: true, n: 0, none: true }; } catch (err) { console.error(err); r = { ok: false }; }
      try { win.postMessage({ ideaspaceMove: 'done', ...r }, from); } catch {} end(r);
    };
    addEventListener('message', on); nudge = setInterval(() => { if (busy) return; if (win.closed) end({ ok: false, closed: true }); else if (!heard && Date.now() - since > MOVE_WAIT) end({ ok: false, silent: true }); }, 1000);
    moveVeil('Bringing your boards over…').querySelector('button').onclick = () => { if (!busy) end({ ok: false, cancelled: true }); }; // once they are being written, it finishes
    if (win === window.opener) win.postMessage({ ideaspaceMove: 'ready' }, from);
  });
}
const moveSays = r => r.ok ? r.none ? 'There are no boards of yours at the old address in this browser.' : `Your boards are here: ${plural(r.n, 'card')} came over.` + (r.kept ? ` ${plural(r.kept, 'card')} had been changed in both places; the version here was kept, the other one is still at the old address.` : '')
  : r.cancelled ? 'Stopped. Your boards are still at the old address.' : r.silent ? 'The old address didn’t answer. Nothing is lost. Check your internet connection, close the small window and try again.'
  : r.closed ? 'The other window was closed before the boards came over. Nothing is lost; try again.' : 'Not everything could be brought over. Nothing is lost: your boards are still at the old address. Try again, or use a backup file.';
/** From the start screen or Settings at the new address. */
async function moveBring() {
  const w = open(moveSides().old.app + '?handover', 'ideaspaceMove', 'width=520,height=420'); if (!w) return toast('Your browser stopped the small window. Allow pop-ups for this page, then try again.');
  moveFinished(await moveTake(w));
}
function moveFinished(r) {
  const v = document.getElementById('moveVeil'); if (v) v.remove(); document.querySelectorAll('.modal-bg').forEach(m => m.remove());
  if (r.ok && !r.none) { closeStart(); history.replaceState(null, '', location.pathname); openSpaceHome(); }
  toast(moveSays(r), null, null, 12000);
}
const openSpaceHome = () => { const id = S.spaces.find(s => children(s.id).length) || S.spaces[0]; openBoard(id.id); };

/* ---------- once the app is on screen ---------- */
async function moveStart() {
  const side = moveSide(); if (!side || window !== window.top) return; const peer = window.opener;
  if (side === 'old' && moveMode === 'handover' && peer) {
    moveVeil('Handing your boards to getideaspace.com…'); const done = moveSend(peer); peer.postMessage({ ideaspaceMove: 'hello' }, moveSides().now.at);
    const r = await done; moveVeil(r.ok ? 'Done. You can close this window.' : 'That didn’t work. Your boards are still here. Close this window and try again.'); if (r.ok) setTimeout(() => window.close(), 600); return;
  }
  if (side === 'new' && moveMode === 'receive' && peer) return moveFinished(await moveTake(peer));
  if (side === 'old' && onOldAddress() && moveMode !== 'handover') {
    let gone = false; try { gone = !!localStorage.getItem(MOVED_AT); } catch {}
    if (gone ? moveHash : await moveUntouched()) return location.replace(moveSides().now.app + (moveMode === 'moving' ? '?moved' : '') + moveHash); // nothing of yours here, or a link somebody sent: straight to the new address
    moveBanner();
  }
}
/** A bookmark button made at the old address: when the boards have moved, or none were ever here, the page is saved at the new one. */
async function moveSaveAway() {
  if (moveSide() !== 'old' || !onOldAddress() || window !== window.top) return false;
  let gone = false; try { gone = !!localStorage.getItem(MOVED_AT); } catch {}
  if (!gone && !(await moveUntouched())) return false;
  location.replace(moveSides().now.app + location.search); return true;
}
/** The calm banner at the old address. After the move it says where your boards are, so nobody goes on working here by mistake. */
function moveBanner() {
  if (!onOldAddress() || store.desktop || document.getElementById('moveBanner')) return;
  let at = 0; try { at = +localStorage.getItem(MOVED_AT) || 0; } catch {}
  const bar = h('div', { id: 'moveBanner', role: 'region', 'aria-label': 'Ideaspace has moved' },
    h('p', {}, at ? `Your boards moved to getideaspace.com on ${fmtDate(at)}. What you change here stays here.` : 'Ideaspace has moved to getideaspace.com. Your boards come along with one click.'),
    at ? h('a', { class: 'btn pri', href: moveSides().now.app + (moveMode === 'moving' ? '?moved' : '') }, 'Open the new address') : h('button', { class: 'btn pri', type: 'button', onclick: moveTakeAlong }, 'Take my boards along'),
    at ? h('button', { class: 'btn tert', type: 'button', title: 'Brings over what isn’t there yet', onclick: moveTakeAlong }, 'Send again') : h('button', { class: 'btn tert', type: 'button', onclick: downloadEverything }, 'Download backup'),
    h('button', { class: 'btn tert', type: 'button', 'aria-label': 'Hide this message', title: 'Hide this message until you come back', onclick: () => bar.remove() }, lic('close')));
  document.body.prepend(bar); // first in the page, so Tab reaches it first
}
/** The line on the start screen and in Settings, at the new address. */
const moveOffer = () => h('p', { class: 'stmove' }, 'Used Ideaspace at the old address before? ', h('button', { class: 'btn', type: 'button', onclick: moveBring }, 'Bring my boards over'), h('button', { class: 'btn tert', type: 'button', onclick: () => $('#importIn').click() }, ...il('upload', 'Import backup')));
