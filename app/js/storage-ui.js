// Ideaspace — the storage upgrade as people see it: the one-time notice, the "didn't finish" notice,
// the reminder after 14 days, and Settings › Your data (backups, restore, go back, remove old data).
const fmtDate = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const fmtTime = t => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

async function downloadBackup(key, name) {
  const state = await store.v2.backupState(key); if (!state) return toast('That backup can’t be found.');
  const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: name || `ideaspace-backup-before-upgrade-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Called once the app is on screen. */
async function storageNotices() {
  try { moveBanner(); } catch {} // #121
  if (store.upgradeFailed) {
    modal('Your boards are safe', h('div', {},
      h('p', { style: 'margin-top:0' }, 'Ideaspace tried to upgrade how it stores your boards, but the upgrade didn’t finish. Nothing was changed: your boards are exactly as they were, in the same place.'),
      h('p', {}, 'Ideaspace will try again next time. If you see this again, please tell us on GitHub (💬 Support) — and keep a backup with ⚙ Settings › Export backup.'),
      h('p', { class: 'muted', style: 'font-size:var(--fs-s)' }, 'Details: ' + store.upgradeFailed)),
      [h('button', { class: 'btn pri', onclick: () => document.querySelector('.modal-bg').remove() }, 'OK')]);
    return;
  }
  if (!store.v2) return;
  if (store.upgraded) {
    const close = modal('Ideaspace has upgraded how it stores your boards', h('div', {},
      h('p', { style: 'margin-top:0' }, 'Your boards now use a faster, more reliable storage on this device. Everything is where you left it.'),
      h('p', {}, 'A backup of everything from before the upgrade has been kept in this browser. You can also download it as a file, to keep it somewhere safe.'),
      h('p', { class: 'muted', style: 'font-size:var(--fs-s)' }, 'The previous copy of your boards is kept for 14 days. Settings › Your data lets you restore the backup or go back.')),
      [h('button', { class: 'btn', onclick: () => close() }, 'Continue'), h('button', { class: 'btn pri', onclick: () => { downloadBackup(store.upgraded); close(); } }, 'Download backup file')]);
    return;
  }
  try { // after 14 days, offer (never force) removing the previous copy — at most once a day
    const m = await store.v2.meta();
    if (m.oldDataKeepUntil && Date.now() > m.oldDataKeepUntil && !m.oldDataRemoved && await store.hasV1()) {
      const k = 'ideaspace.oldDataAsked', last = +localStorage.getItem(k) || 0;
      if (Date.now() - last > 864e5) { localStorage.setItem(k, String(Date.now())); toast('The copy of your boards from before the upgrade is no longer needed.', 'Remove it…', () => openSettings()); }
    }
  } catch {}
}

/** Settings › Your data. Filled in after the dialog opens (reads the database). */
function storageSection() {
  const box = h('div', { class: 'stdata' });
  (async () => {
    if (store.desktop) return box.append(h('h4', {}, 'Your data'), h('p', {}, 'Your boards are kept in Ideaspace’s file on this PC (boards.json), and your maps, outlines, pages and decks in tools.json, each with a backup copy next to it.'));
    box.append(h('h4', {}, 'Your data'));
    if (localStorage.getItem(V1_FLAG) === 'v1') {
      box.append(h('p', {}, 'You went back to the previous storage. Your boards are kept there, as before the upgrade.'),
        h('button', { class: 'btn', onclick: () => { if (!confirm('Use the new storage again? Your boards will be upgraded again (a backup is made first) and the page reloads.')) return; localStorage.removeItem(V1_FLAG); location.reload(); } }, 'Use the new storage again'));
      return;
    }
    if (!store.v2) return box.append(h('p', {}, 'Your boards are stored in this browser.'));
    const m = await store.v2.meta(), backups = await store.v2.backups(), hasOld = !m.oldDataRemoved && await store.hasV1();
    box.append(h('p', {}, m.migratedAt ? `Stored in this browser with the new storage since ${fmtDate(m.migratedAt)}.` : 'Stored in this browser with the new storage.'));
    if (backups.length) {
      const list = h('div', { class: 'stbk' });
      backups.slice(0, 5).forEach(b => list.append(h('div', { class: 'stbkrow' },
        h('span', {}, (b.source === 'before-restore' ? 'Before a restore · ' : 'Before the upgrade · ') + fmtTime(b.ts)),
        h('button', { class: 'btn', onclick: () => downloadBackup(b.key, `ideaspace-backup-${new Date(b.ts).toISOString().slice(0, 10)}.json`) }, 'Download'),
        h('button', { class: 'btn', onclick: () => restoreBackup(b) }, 'Restore…'))));
      box.append(h('p', { style: 'margin-bottom:6px' }, 'Backups kept in this browser:'), list);
    }
    if (hasOld) {
      const within = m.oldDataKeepUntil && Date.now() < m.oldDataKeepUntil;
      box.append(h('p', {}, within ? `The previous copy of your boards is kept until ${fmtDate(m.oldDataKeepUntil)}, in case you want to go back.` : 'The previous copy of your boards (from before the upgrade) is still kept.'),
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
          within ? h('button', { class: 'btn', onclick: goBackToV1 }, 'Go back to the previous version…') : null,
          h('button', { class: 'btn', onclick: async () => {
            if (!confirm('Remove the previous copy of your boards? Your boards themselves stay as they are now, and the backups listed above are kept. This can’t be undone.')) return;
            await store.removeV1(); await store.v2.markOldDataRemoved(); toast('Previous copy removed.'); box.replaceWith(storageSection());
          } }, 'Remove old data…')));
    }
  })().catch(e => { console.warn(e); box.append(h('p', {}, 'Storage details aren’t available right now.')); });
  return box;
}

async function restoreBackup(b) {
  if (!confirm(`Replace everything in Ideaspace with the backup from ${fmtTime(b.ts)}? A copy of how things are now is kept first, so you can come back to it.`)) return;
  const state = await store.v2.backupState(b.key); if (!state || !state.cards) return toast('That backup can’t be read.');
  await store.v2.keepCopy(S, 'before-restore');
  await snapshot('before restoring a backup');
  S = migrate(state); await saveNow('restore'); resetUndo();
  document.querySelectorAll('.modal-bg').forEach(m => m.remove()); route(true); toast('Backup restored.');
  if (typeof afterBoardsReplaced === 'function') await afterBoardsReplaced(); // slides in an older backup move to Slides again
}

async function goBackToV1() {
  if (!confirm('Go back to the previous storage? Your boards as they are now are copied there, and the page reloads. You can switch to the new storage again in Settings.')) return;
  await saveNow();
  await store.saveV1(JSON.parse(JSON.stringify(S)));
  await store.v2.markWentBack();
  localStorage.setItem(V1_FLAG, 'v1');
  location.reload();
}

/* ---------------- #121 The domain move (VISION 0a): back up everything at the old address, import it at the new one ---------------- */
const MOVE_DONE = 'ideaspace.moveBannerDone';
// the same names as model/secrets.js: API keys and other secrets never go into a backup
const MOVE_SECRET = /^(api[-_]?key|apikey|access[-_]?token|refresh[-_]?token|token|secret|client[-_]?secret|password|passwd|authorization|auth|bearer|private[-_]?key)$/i;
function moveStrip(v, d = 0) {
  if (d > 60 || v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(x => moveStrip(x, d + 1));
  const o = {}; for (const [k, x] of Object.entries(v)) if (!MOVE_SECRET.test(k)) o[k] = moveStrip(x, d + 1); return o;
}
/** The domain move (VISION 0a) is on hold (Shiva, 18 Dec 2026): set DOMAIN_MOVE to true when getideaspace.com is about to go live.
 *  Until then the banner and the start-screen line show only with ?moving (old address) or ?moved (new address), for the tests. */
const DOMAIN_MOVE = false;
function moveFlag(f) { try { return new URLSearchParams(location.search).has(f); } catch { return false; } }
/** The old address (souldraft.github.io) once the move is on, or ?moving for tests. */
function onOldAddress() { try { return (DOMAIN_MOVE && /(^|\.)github\.io$/i.test(location.hostname)) || moveFlag('moving'); } catch { return false; } }
/** Nothing of yours here yet (only the welcome board): the start screen offers the import. */
function moveImportWanted() { if (!DOMAIN_MOVE && !moveFlag('moved')) return false; try { return Object.values(S.cards).filter(c => !c.trashed).length <= 6; } catch { return false; } }
/** Everything in one file: the boards with their pictures (as S keeps them) plus maps, outlines, pages, decks and their links,
 *  with any picture a document refers to by "asset:" written in, so the file is complete on its own. */
async function fullBackupData() {
  const out = JSON.parse(JSON.stringify(S));
  out.backupKind = 'everything'; out.exportedAt = new Date().toISOString();
  if (store.tools) {
    let assets = new Map(); try { assets = await store.tools.allAssets(); } catch {}
    const inline = v => { if (typeof v === 'string' && v.startsWith('asset:')) { const a = assets.get(v.slice(6)); return a && a.data || v; }
      if (Array.isArray(v)) return v.map(inline); if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = inline(x); return o; } return v; };
    const tools = {};
    for (const st of ['maps', 'outlines', 'pages', 'decks']) { try { tools[st] = inline(await store.tools.toolDocs(st)); } catch { tools[st] = []; out.incomplete = true; } }
    try { tools.links = await store.tools.links(); } catch { tools.links = []; }
    out.tools = tools;
  }
  return moveStrip(out);
}
async function downloadEverything() {
  const blob = new Blob([JSON.stringify(await fullBackupData())], { type: 'application/json' });
  if (typeof markExported === 'function') markExported('all');
  const a = h('a', { href: URL.createObjectURL(blob), download: `ideaspace-backup-${new Date().toISOString().slice(0, 10)}.ideaspace.json` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
/** After an import: the other tools' documents from the file (each validated by the store; nothing else is removed). */
async function restoreTools(tools) {
  if (!tools || typeof tools !== 'object' || !store.tools) return 0; let n = 0;
  for (const st of ['maps', 'outlines', 'pages', 'decks']) for (const d of Array.isArray(tools[st]) ? tools[st] : []) { try { if (await store.tools.putToolDoc(st, d)) { n++; AUTO.failed.delete(st + ' ' + d.id); } } catch {} }
  for (const l of Array.isArray(tools.links) ? tools.links : []) { try { await store.tools.putLink(l); } catch {} }
  return n;
}
/** The calm banner at the old address, until it is dismissed or the backup is downloaded. */
function moveBanner() {
  if (!onOldAddress() || store.desktop || document.getElementById('moveBanner')) return;
  try { if (localStorage.getItem(MOVE_DONE)) return; } catch {}
  const done = () => { try { localStorage.setItem(MOVE_DONE, String(Date.now())); } catch {} bar.remove(); };
  const bar = h('div', { id: 'moveBanner', role: 'region', 'aria-label': 'Ideaspace is moving' },
    h('p', {}, 'We are moving to getideaspace.com. Download a backup of all your boards first.'),
    h('button', { class: 'btn pri', type: 'button', onclick: async () => { await downloadEverything(); toast('Backup downloaded. Open it at getideaspace.com with Import backup.'); done(); } }, ...il('download', 'Download backup')),
    h('button', { class: 'btn tert', type: 'button', 'aria-label': 'Hide this message', title: 'Hide this message', onclick: done }, lic('close')));
  document.body.prepend(bar); // first in the page, so Tab reaches it first
}
