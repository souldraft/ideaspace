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
