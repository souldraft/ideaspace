// Ideaspace — search, trash, settings, tip, projects, updates, support. Loaded as a classic script, in order, by index.html (all files share one global scope).
/* --- search --- */
function runSearch() {
  const q = $('#q').value.trim().toLowerCase(), box = $('#results');
  if (!q) { box.hidden = true; return; }
  const hits = Object.values(S.cards).filter(c => alive(c)).filter(c => [c.heading, c.sub, c.text, c.title, c.url, c.desc, ...(c.items || []).map(i => i.t)].some(v => v && String(v).toLowerCase().includes(q))).slice(0, 40);
  const more = typeof toolHits === 'function' ? toolHits(q) : []; // maps, outlines, pages and decks (toolsearch.js)
  box.innerHTML = '';
  if (!hits.length && !more.length) { // #65: a small drawing, one sentence, and recent boards to go to
    const rec = (typeof recentBoards === 'function' ? recentBoards() : []).filter(id => id !== cur).slice(0, 4);
    box.append(h('div', { class: 'rnone' }, emptyArt('search'), h('p', {}, `Nothing matches “${$('#q').value.trim()}” on any board.`),
      rec.length ? h('div', { class: 'rsep' }, 'Recent boards') : null,
      ...rec.map(id => h('div', { class: 'res', onclick: () => { box.hidden = true; $('#q').value = ''; openBoard(id); } }, h('span', {}, '▦'), h('div', { class: 'rt' }, boardTitle(id))))));
  }
  hits.forEach(c => box.append(h('div', { class: 'res', onclick: () => goToCard(c) }, h('span', { 'aria-hidden': 'true' }, typeIcon(c.type)), h('div', { style: 'min-width:0' }, h('div', { class: 'rt' }, label(c)), h('div', { class: 'rp' }, path(c.board).map(boardTitle).join(' › '))))));
  if (more.length) { if (hits.length) box.append(h('div', { class: 'rsep' }, 'In other tools')); box.append(...more); }
  box.hidden = false;
}
function goToCard(c) {
  $('#results').hidden = true; $('#q').value = '';
  const go = () => {
    const el = ensureCardEl(c.id); if (!el) return; // on a big board the card may not be on the page yet
    const w = $('#wrap'); glideView(() => { camTo(Math.max(0, (c.x + c.w / 2) * zoom - w.clientWidth / 2), Math.max(0, c.y * zoom - 120), w); }); // #70
    el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1500);
  };
  if (c.board === cur) go(); else { openBoard(c.board); setTimeout(go, 60); }
}

/* --- trash & settings dialogs --- */
function openTrash() {
  const list = h('div');
  const fill = () => {
    list.innerHTML = '';
    const items = Object.values(S.cards).filter(c => c.trashed).sort((a, b) => b.trashed - a.trashed);
    if (!items.length) list.append(h('p', {}, 'Trash is empty.'));
    items.forEach(c => list.append(h('div', { class: 'trow' }, h('span', { 'aria-hidden': 'true' }, typeIcon(c.type)), h('span', { class: 'tl' }, label(c)),
      h('button', { class: 'btn', onclick: () => { delete c.trashed; const p = c.board; if (!isRoot(p) && !(S.cards[p] && alive(S.cards[p]))) c.board = firstSpace(); save(); fill(); render(); } }, 'Restore'),
      h('button', { class: 'btn danger', onclick: () => { if (!confirm('Delete forever? This cannot be undone.')) return; purge([c.id, ...descendants(c.id)]); save(); fill(); } }, 'Delete'))));
    if (items.length) list.append(h('div', { class: 'mact' }, h('button', { class: 'btn danger', onclick: () => { if (!confirm(`Permanently delete all ${items.length} item(s) in the trash? This cannot be undone.`)) return; items.forEach(c => purge([c.id, ...descendants(c.id)])); save(); fill(); } }, 'Empty trash')));
  };
  fill(); modal('Trash', list);
}
function purge(ids) { ids.forEach(x => delete S.cards[x]); for (const k of Object.values(S.conns)) if (ids.includes(k.from) || ids.includes(k.to)) delete S.conns[k.id]; }
function openSettings() {
  const isFile = location.protocol === 'file:';
  const bm = h('a', { class: 'bmk', href: bookmarkletCode(), title: 'Drag me to your bookmarks bar', onclick: e => { e.preventDefault(); toast('Drag this button onto your bookmarks bar'); } }, ...il('pinOn', 'Ideaspace'));
  const motionRow = () => { const cur = motionPref(); // #56
    const b = (v, label) => h('button', { class: 'pbtn' + (cur === v ? ' on' : ''), 'aria-pressed': String(cur === v), onclick: e => { setMotionPref(v); e.currentTarget.parentNode.replaceWith(motionRow()); } }, label);
    return h('div', { class: 'swrow motionrow', role: 'group', 'aria-label': 'Motion' }, b('device', 'Match my device'), b('reduce', 'Reduced'), b('full', 'Full')); };
  const themeRow = () => { const dark = document.body.classList.contains('dark');
    return h('div', { class: 'swrow themerow', role: 'group', 'aria-label': 'Theme' },
      h('button', { class: 'pbtn' + (dark ? ' on' : ''), 'aria-pressed': String(dark), onclick: e => { const row = e.currentTarget.parentNode; themeSwitch(true, e.currentTarget).then(() => { const n = themeRow(); row.replaceWith(n); n.querySelector('.on').focus(); }); } }, 'Dark (default)'),
      h('button', { class: 'pbtn' + (dark ? '' : ' on'), 'aria-pressed': String(!dark), onclick: e => { const row = e.currentTarget.parentNode; themeSwitch(false, e.currentTarget).then(() => { const n = themeRow(); row.replaceWith(n); n.querySelector('.on').focus(); }); } }, 'Light — warm paper')); };
  const body = h('div', {},
    h('h4', {}, 'Theme'),
    themeRow(),
    h('h4', {}, 'Motion'),
    motionRow(),
    h('h4', {}, 'Save from any website'),
    h('p', {}, 'Drag this button onto your browser’s bookmarks bar. On any web page, click it and choose a board — just like a browser extension, but it works in Chrome, Edge, Firefox, Safari, Opera and Brave.'),
    bm,
    h('p', { style: 'font-size:var(--fs-s)' }, 'Using Chrome, Edge, Brave or Opera? You can also add the ', h('a', { href: 'https://souldraft.github.io/ideaspace/#extension', target: '_blank', rel: 'noopener' }, 'Ideaspace extension'), ' — it adds right-click saving and Alt+Shift+S.'),
    h('p', { style: 'font-size:var(--fs-s)' }, 'Tip: select some text on the page first and it is saved as a note with the link. Bookmarks bar hidden? Press Ctrl+Shift+B (⌘+Shift+B on Mac).'),
    store.desktop ? h('p', { class: 'warn', style: 'background:#eaf6ee;border-color:#b7e1c4;color:#1d5a32!important' }, 'You are using the Ideaspace desktop app. This button saves straight into it, as long as Ideaspace is running (look for its icon near the clock). Your boards are kept in a file on this PC.') : null,
    isFile ? h('p', { class: 'warn' }, 'You opened Ideaspace as a local file. Websites are not allowed to open local files, so the bookmark button only works once Ideaspace is online (e.g. GitHub Pages). Until then use “Save link” in the left toolbar.') : null,
    h('h4', {}, 'Link previews'),
    h('label', { style: 'display:flex;gap:10px;align-items:flex-start;cursor:pointer' },
      h('input', { type: 'checkbox', checked: previewsOn(), style: '--mt:2px', onchange(e) { localStorage.setItem('saveme.previews', e.target.checked ? 'on' : 'off'); toast(e.target.checked ? 'Link previews are on' : 'Link previews are off'); } }),
      h('span', {}, 'Show a picture and description for links you add by hand. To get them, Ideaspace sends the link’s web address (only that) to microlink.io' + (store.desktop ? ' when the desktop app can’t find a picture itself' : '') + '. Links saved with the Ideaspace bookmark button don’t need this.')),
    h('h4', {}, 'Install as an app'),
    h('p', {}, 'Chrome / Edge: press “⬇ Install app” at the top (or the install icon in the address bar). Windows: you can also download Ideaspace.exe from the website.'),
    h('h4', {}, 'Appearance'),
    h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, h('button', { class: 'btn', onclick: e => themeSwitch(undefined, e.currentTarget) }, ...il('moon', 'Dark / light')), h('button', { class: 'btn', onclick: e => openBgPicker(e.target) }, ...il('palette', 'Canvas background')),
      ),
    h('h4', {}, 'Writing'),
    h('label', { style: 'display:flex;gap:10px;align-items:flex-start;cursor:pointer' },
      h('input', { type: 'checkbox', id: 'spellToggle', checked: spellOn(), style: '--mt:2px', onchange(e) { setSpellcheck(e.target.checked); toast(e.target.checked ? 'Spellcheck is on' : 'Spellcheck is off'); } }),
      h('span', {}, h('b', {}, 'Check spelling on cards'), ' — underline spelling mistakes as you type, on cards and everywhere else you write. Kept on this device. It uses your browser’s own spellchecker; if you turned on your browser’s enhanced (online) spell check, the browser may send what you type to its maker.')),
    h('h4', {}, 'Version history'),
    h('p', {}, 'A copy of everything is kept every hour you work, for 30 days, on this device.'),
    h('button', { class: 'btn', onclick: () => { document.querySelector('.modal-bg').remove(); openHistory(); } }, ...il('history', 'Open version history')),
    h('h4', {}, 'Backup'),
    h('p', {}, 'Your boards are stored in this browser only. Export a backup to move them to another browser or computer.'),
    h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
      h('button', { class: 'btn', onclick: exportData }, ...il('download', 'Export backup')),
      h('button', { class: 'btn', onclick: () => $('#importIn').click() }, ...il('upload', 'Import backup'))),
    store.desktop ? null : h('label', { style: 'display:flex;gap:10px;align-items:flex-start;cursor:pointer;margin-top:12px' }, // #124
      h('input', { type: 'checkbox', id: 'backupToggle', checked: nagOn(), style: '--mt:2px', onchange(e) { setBackupReminder(e.target.checked); toast(e.target.checked ? 'Backup reminder is on' : 'Backup reminder is off'); } }),
      h('span', {}, h('b', {}, 'Backup reminder'), ' — ask every 3 weeks if you want to download a backup. Never asks when your boards save to a file.')),
    h('p', { id: 'usage', style: 'font-size:var(--fs-s);margin-top:10px' }),
    storageSection());
  modal('Settings', body, [h('button', { class: 'btn pri', onclick: () => document.querySelector('.modal-bg').remove() }, 'Done')]);
  if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(e => { const u = $('#usage'); if (u) u.textContent = `Storage used: ${(e.usage / 1048576).toFixed(1)} MB of ${(e.quota / 1048576 / 1024).toFixed(1)} GB available.`; });
}
function openHowTo() {
  const K = t => h('kbd', {}, t);
  const body = h('div', { class: 'howto' },
    h('h4', {}, '1. Spaces and boards'),
    h('ol', {},
      h('li', {}, 'The tabs along the bottom (like sheets in Excel) are spaces — separate workspaces (for example Work, Study, Home). Press + for a new one, double-click a tab to rename it.'),
      h('li', {}, 'Click a tool on the left (Note, Link, To-do, Board, Image) or drag it onto the canvas. Double-click empty space for a quick note.'),
      h('li', {}, 'Click a card to select it (move, resize, connect). Double-click it, double-tap on a touch screen, or press Enter to type in it; Esc or a click outside stops typing. Right-click a card for Bring to front and Send to back.'),
      h('li', {}, 'Boards can hold boards. Click a board’s icon to open it; use the path at the top to go back. Drop a card on a board, a tab or the path to move it.')),
    h('h4', {}, '2. Mind maps'),
    h('ol', {},
      h('li', {}, 'Hover a card to see a ⊕ on each side. Click one to add a connected idea in that direction, or drag it onto another card to connect them.'),
      h('li', {}, 'While typing in a note or shape, press ', K('Tab'), ' for a connected idea. With a card selected, ', K('Enter'), ' adds a sibling.'),
      h('li', {}, 'Click a line to add a label, change the arrow, colour, dashes or make it straight.')),
    h('h4', {}, '3. Draw'),
    h('ol', {},
      h('li', {}, 'Shapes: rectangle ', K('R'), ', diamond ', K('D'), ', ellipse ', K('O'), ', text ', K('T'), '. Click a shape for colours, fill and the ✎ hand-drawn style.'),
      h('li', {}, 'Pen ', K('P'), ': draw freehand. ', K('Esc'), ' to stop.'),
      h('li', {}, 'A red number on ', h('b', {}, '⟳ Update'), ' (above Trash) means a new version is out — click it to see what’s new and update.'),
      h('li', {}, 'Select many cards by dragging on empty space: left → right (blue) picks cards fully inside the box, right → left (green) picks every card it touches. ', K('Shift'), ' + click adds or removes a card, ', K('Ctrl'), ' + ', K('A'), ' selects all.'),
      h('li', {}, 'Move selected cards with ', h('b', {}, 'Move to…'), ' — to another board, space or a slide.'),
      h('li', {}, 'Zoom with ', K('Ctrl'), ' + mouse wheel. Move around with the mouse wheel, middle-button drag, or ', K('Space'), ' + drag.')),
    h('h4', {}, '4. Present'),
    h('ol', {},
      h('li', {}, 'Add Frames ', K('F'), ' — each frame is a slide. Put anything inside: shapes, notes, pictures, links.'),
      h('li', {}, 'Press ▶ Present. Use ', K('←'), ' ', K('→'), ' or click to move, ', K('Esc'), ' to stop. ⎙ PDF (or ⇩ Export) saves the slides as a PDF.'),
      h('li', {}, h('b', {}, '▦ Slides'), ' (top bar) holds your decks: a strip of slides, text and pictures, speaker notes, transitions, ▶ Present. A slide that shows a card from a board says “Source changed” when the card is edited — ↻ Update from source, Detach, or ❄ Freeze deck. (In the Windows app, the board’s Slides panel in the ⋯ menu shows every slide like Keynote: click to go there, drag to reorder, ⧉ duplicate, ＋ New slide, ⇶ Tidy lines them up.) While presenting board slides (frames): G shows all slides, type a number + Enter to jump, B blanks the screen.'), h('li', {}, 'Press ', K('?'), ' (when you’re not typing) for every keyboard shortcut, by screen.'),
      h('li', {}, 'Select cards and press ', h('b', {}, ...il('group', 'Group')), ' (Ctrl+G) for a named, coloured group — Phase 1, Session 1, anything. Drag its title bar to move everything in it. ', h('b', {}, ...il('lock', 'Lock')), ' stops a card or group from moving or changing.'),
      h('li', {}, h('b', {}, '📄 Page view'), ' (⋯ menu) shows the board as a document you can write in — like Notion. Every block is still a card on the board.'),
      h('li', {}, K('Ctrl'), '+', K('K'), ' opens all commands and boards. ', K('Ctrl'), '+', K('F'), ' finds on this board. ', K('Ctrl'), '+', K('D'), ' duplicates.'),
      h('li', {}, 'Write #tags in notes (#idea, #later) and filter with #️⃣ Tags at the bottom. Notes understand Markdown: # heading, - list, [ ] task, **bold**.'),
      h('li', {}, 'Paste a list → a to-do list; paste a table from Excel → a grid of notes; paste a YouTube link → a video that plays in the card.'),
      h('li', {}, '🌳 Arrange (on a connected card) tidies a mind map. 🎨 changes the canvas — background colour, pattern and light or dark theme — 🗺 shows the minimap, 🕘 version history is in ⚙ Settings, and 📤 Share packs a board into a link.'),
      h('li', {}, 'Click a line and drag its round handle to bend it any way you like (double-click the handle to reset).'),
      h('li', {}, h('b', {}, ...il('download', 'Export')), ' (top right) saves the board as a PDF, picture or SVG — or as a Word, web page, Markdown or text document.'),
      h('li', {}, 'Short on ideas? Templates has a pitch deck, mind map, project plan and more.')),
    h('h4', {}, '5. Save from any website'),
    h('ol', {},
      h('li', {}, 'Open ⚙ Settings and drag the 📌 Ideaspace button to your bookmarks bar (', K('Ctrl+Shift+B'), ' shows the bar).'),
      h('li', {}, 'On any page, click 📌 Ideaspace, choose a board with ▾, and press “Save to …”. Select text first to save it as a note too.')),
    h('h4', {}, '6. Keep your work safe'),
    h('p', {}, 'Your boards stay on this device — nothing is uploaded. ', K('Ctrl+Z'), ' undoes, and ⚙ Settings → Export backup copies everything to another computer or browser.'));
  modal('How to use Ideaspace', body, [h('button', { class: 'btn pri', onclick: () => document.querySelector('.modal-bg').remove() }, 'Got it')]);
}
/* --- #107: the 1-minute tour — three coach marks that point at the real controls. Shown once (from the first
   start screen); ··· → How to use starts it again; its last step links to the full tips (openHowTo). --- */
const TOUR_KEY = 'ideaspace.tourDone';
let TOUR = null;
function tourSteps() {
  const note = () => { const n = children(cur).find(k => !k.trashed && k.type === 'note') || children(cur).find(k => !k.trashed && !['frame', 'draw', 'board'].includes(k.type));
    if (!n) return null; if (selected !== n.id) select(n.id); const el = canvas().querySelector(`.card[data-id="${CSS.escape(n.id)}"] .cnh.r`); return el; };
  return [
    { title: 'Add a note', text: 'Click the Note tool, then type. Cards can hold notes, links, to-dos and pictures.', at: () => $('#tools .tool[data-tool=note]') },
    { title: 'Drag this ⊕ to connect two cards', text: 'Drop it on another card to join them with a line, or click it to add a connected idea.', at: note },
    { title: 'Turn this board into slides', text: 'Frames on a board become slides. Open Slides to make a deck and present it.', at: () => $('#viewSwitch [data-tool-tab="slides"]') }];
}
function endTour(done) {
  if (!TOUR) return; const t = TOUR; TOUR = null;
  t.box.remove(); if (t.ring) t.ring.classList.remove('tourring'); document.removeEventListener('keydown', t.keys, true); removeEventListener('resize', t.place);
  if (done) try { localStorage.setItem(TOUR_KEY, '1'); } catch {}
}
async function startTour() {
  endTour(false); try { localStorage.setItem(TOUR_KEY, '1'); } catch {} // shown once, even if the page closes mid-tour
  if (typeof tool !== 'undefined' && tool !== 'board' && typeof setToolNow === 'function') await setToolNow('board');
  if (typeof closeStart === 'function') closeStart();
  const steps = tourSteps(), box = h('div', { class: 'coach', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'coachT' });
  TOUR = { box, i: 0, ring: null, place: () => {}, keys: e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); endTour(true); } } };
  document.addEventListener('keydown', TOUR.keys, true);
  document.body.append(box);
  const show = i => {
    if (!TOUR) return; const n = steps.length; TOUR.i = i;
    let target = steps[i].at(); if (!target || !target.getClientRects().length) { if (i + 1 < n) return show(i + 1); return endTour(true); }
    if (TOUR.ring) TOUR.ring.classList.remove('tourring'); TOUR.ring = target; target.classList.add('tourring');
    box.textContent = '';
    const last = i === n - 1, b = (cls, label, fn) => h('button', { type: 'button', class: 'btn ' + cls, onclick: fn }, label);
    box.append(h('span', { class: 'coarrow', 'aria-hidden': 'true' }),
      h('div', { class: 'cohead' }, h('b', { id: 'coachT' }, steps[i].title), h('span', { class: 'costep' }, `${i + 1} of ${n}`)),
      h('p', {}, steps[i].text),
      h('div', { class: 'codots', 'aria-hidden': 'true' }, ...steps.map((_, k) => h('i', { class: k === i ? 'on' : '' }))),
      h('div', { class: 'cobtns' },
        last ? b('linkbtn comore', 'More tips', () => { endTour(true); openHowTo(); }) : b('cskip', 'Skip', () => endTour(true)),
        i ? b('cback', 'Back', () => show(i - 1)) : null,
        b('pri cnext', last ? 'Done' : 'Next', () => last ? endTour(true) : show(i + 1))));
    const place = () => { const r = target.getBoundingClientRect(), w = box.offsetWidth, hh = box.offsetHeight, gap = 12;
      let side = 'below', x = r.left + r.width / 2 - w / 2, y = r.bottom + gap;
      if (y + hh > innerHeight - 8) { if (r.top - gap - hh >= 8) { side = 'above'; y = r.top - gap - hh; } else { side = 'right'; x = r.right + gap; y = r.top + r.height / 2 - hh / 2; } }
      x = Math.max(8, Math.min(innerWidth - w - 8, x)); y = Math.max(8, Math.min(innerHeight - hh - 8, y));
      box.style.left = Math.round(x) + 'px'; box.style.top = Math.round(y) + 'px'; box.dataset.side = side;
      const a = box.querySelector('.coarrow'); if (side === 'right') { a.style.left = '-6px'; a.style.top = Math.round(r.top + r.height / 2 - y - 6) + 'px'; }
      else { a.style.top = ''; a.style.left = Math.round(Math.max(12, Math.min(w - 24, r.left + r.width / 2 - x - 6))) + 'px'; }
      return r; };
    removeEventListener('resize', TOUR.place); TOUR.place = place; addEventListener('resize', place);
    const r = place(); if (typeof growFrom === 'function') growFrom(box, r);
    box.querySelector('.cnext').focus({ preventScroll: true });
  };
  show(0);
}
/* --- Tip the developer (UPI) --- */
let qrLib;
function loadQr() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  return qrLib = qrLib || new Promise((res, rej) => {
    const s = h('script', { src: 'vendor/qrcode/qrcode.js' });
    s.onload = () => res(window.qrcode); s.onerror = () => { qrLib = null; rej(); };
    document.head.append(s);
  });
}
function upiLink(amount) {
  return `upi://pay?pa=${encodeURIComponent(TIP.upi).replace("%40", "@")}&pn=${encodeURIComponent(TIP.name)}&am=${amount}&cu=INR&tn=${encodeURIComponent('Tip for Ideaspace')}`;
}
function copyText(text, btn) {
  const done = () => doneFlash(btn, 'Copied ✓'); // #80
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, () => fallback());
  else fallback();
  function fallback() { const t = h('textarea', { value: text, style: 'position:fixed;opacity:0' }); document.body.append(t); t.select(); try { document.execCommand('copy'); done(); } catch {} t.remove(); }
}
function tipPanel() {
  let amount = 50;
  const amts = h('div', { class: 'amts' });
  const agree = h('input', { type: 'checkbox', checked: true });
  const qrBox = h('div', { class: 'qrbox' });
  const qrCap = h('p', { class: 'qrcap' });
  const payBtn = h('a', { class: 'btn pri paybtn', target: '_blank' });
  const copyBtn = h('button', { class: 'btn', onclick: () => copyText(TIP.upi, copyBtn) }, 'Copy');
  const payArea = h('div', { class: 'payarea' }, qrBox, qrCap, payBtn,
    h('div', { class: 'upirow' }, h('span', {}, 'UPI ID: ', h('b', {}, TIP.upi)), copyBtn));
  const draw = () => {
    amts.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.a === amount));
    payArea.hidden = !agree.checked;
    qrCap.textContent = `Scan with GPay, PhonePe, Paytm or any UPI app to give ₹${amount}.`;
    payBtn.textContent = `Pay ₹${amount} with a UPI app`; payBtn.href = upiLink(amount);
    loadQr().then(q => { const qr = q(0, 'M'); qr.addData(upiLink(amount)); qr.make(); qrBox.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); })
      .catch(() => { qrBox.innerHTML = ''; qrBox.append(h('p', { class: 'qrcap' }, 'QR code needs an internet connection. You can still pay to the UPI ID below.')); });
  };
  TIP.amounts.forEach(a => amts.append(h('button', { dataset: { a }, onclick: () => { amount = a; draw(); } }, '₹' + a)));
  agree.addEventListener('change', draw);
  const body = h('div', { class: 'tip' },
    h('p', {}, 'A small tip to the developer. Everything in Ideaspace is free, and it stays exactly the same whether you donate or not.'),
    h('div', { class: 'lbl' }, 'CHOOSE AN AMOUNT ', h('span', {}, `₹${TIP.amounts[0]} to ₹${TIP.amounts[TIP.amounts.length - 1]}`)),
    amts,
    h('label', { class: 'agree' }, agree, h('span', {}, 'I’m giving this voluntarily, from my own bank account, to support the developer. I understand it doesn’t buy or unlock anything, and it’s not refundable.')),
    payArea,
    h('p', { class: 'muted' }, 'Thank you! 🙏'));
  return { body, draw };
}
function openTip() { openSupport('tip'); }

/* --- GitHub: all of the developer's projects --- */
const GH_USER = 'souldraft';
async function openRepos() {
  const list = h('div', { class: 'repos' }, h('p', { class: 'muted' }, 'Loading projects from GitHub…'));
  modal('My projects on GitHub', h('div', {},
    h('p', {}, 'Everything I build is free and open source. Pick one to open it on GitHub.'), list,
    h('a', { class: 'btn', href: LINKS.github, target: '_blank', rel: 'noopener', style: 'display:inline-flex;text-decoration:none;margin-top:6px' }, ...il('external', 'See my profile on GitHub'))));
  let repos;
  try { repos = JSON.parse(sessionStorage.getItem('ideaspace.repos') || 'null'); } catch {}
  if (!repos) {
    try {
      const r = await fetch(`https://api.github.com/users/${GH_USER}/repos?per_page=100&sort=updated`, { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) throw new Error(r.status);
      repos = (await r.json()).filter(x => !x.fork && !x.archived && x.name !== GH_USER && !/ is now /i.test(x.description || '')).map(x => ({ name: x.name, desc: x.description, url: x.html_url, home: x.homepage, lang: x.language, stars: x.stargazers_count, updated: x.pushed_at }));
      try { sessionStorage.setItem('ideaspace.repos', JSON.stringify(repos)); } catch {}
    } catch { list.replaceChildren(h('p', { class: 'warn' }, 'Couldn’t reach GitHub right now. Use the button below to see the projects there.')); return; }
  }
  const nice = n => n.replace(/[-_]+/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase());
  list.replaceChildren(...repos.filter(x => safeUrl(x.url)).map(x => h('a', { class: 'repo', href: safeUrl(x.url), target: '_blank', rel: 'noopener noreferrer' }, // addresses from GitHub are checked too
    h('b', {}, nice(x.name)), x.desc ? h('p', {}, x.desc) : null,
    h('div', { class: 'meta' }, x.lang ? h('span', {}, x.lang) : null, h('span', {}, '★ ' + x.stars), h('span', {}, 'updated ' + new Date(x.updated).toLocaleDateString())))));
}

/* --- Updates: a red number on the Update button when a newer Ideaspace is out --- */
const vnum = v => String(v).replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
const newer = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
let UPDATES = [];
const updPref = (k, def) => { try { const v = localStorage.getItem('ideaspace.' + k); return v == null ? def : v === '1'; } catch { return def; } };
async function checkUpdates(force) {
  if (!force && !updPref('checkUpdates', true)) return UPDATES;
  try {
    const r = await fetch(`https://api.github.com/repos/${GH_USER}/ideaspace/releases?per_page=30`, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error(r.status);
    UPDATES = (await r.json()).filter(x => !x.draft && !x.prerelease && /^v?\d+\.\d+\.\d+$/.test(x.tag_name) && newer(x.tag_name, APP_VERSION))
      .map(x => ({ tag: x.tag_name.replace(/^v/, ''), name: x.name || x.tag_name, date: x.published_at, notes: x.body || '', url: x.html_url }));
  } catch { if (force) throw new Error('offline'); return UPDATES; }
  const b = $('#updBadge'); if (b) { b.hidden = !UPDATES.length; b.textContent = UPDATES.length > 9 ? '9+' : String(UPDATES.length); }
  const t = $('#updateTool'); if (t) t.title = UPDATES.length ? `Update — ${UPDATES.length} new version${UPDATES.length > 1 ? 's' : ''} (newest ${UPDATES[0].tag})` : 'Updates — you have the newest version';
  if (UPDATES.length && !store.desktop && updPref('autoUpdate', true)) armAutoUpdate();
  return UPDATES;
}
let autoArmed = false;
function armAutoUpdate() { // installs quietly the next time the tab is in the background, so nothing interrupts your work
  if (autoArmed) return; autoArmed = true;
  document.addEventListener('visibilitychange', async () => { if (document.hidden && UPDATES.length) { try { await saveNow(); } catch {} installWebUpdate(true); } });
}
async function installWebUpdate(quiet) {
  try { await saveNow(); } catch {}
  try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch {}
  if (!quiet) toast('Updating Ideaspace…');
  setTimeout(() => location.reload(), quiet ? 0 : 400);
}
function mdLite(md) { // release notes: headings, bullets, **bold**, `code`, links
  const out = h('div'); let ul = null;
  const inline = t => { const span = h('span'); span.innerHTML = t.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])) /* quotes too, so a link can't break out of href (#11) */.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/&lt;kbd&gt;(.+?)&lt;\/kbd&gt;/g, '<kbd>$1</kbd>').replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>'); return span; };
  md.split(/\r?\n/).filter(line => !/^\s*\|/.test(line) && !/SHA-?256/i.test(line)).forEach(line => {
    const li = line.match(/^\s*[-*] (.*)/);
    if (li) { if (!ul) { ul = h('ul'); out.append(ul); } ul.append(h('li', {}, inline(li[1]))); return; }
    ul = null;
    if (/^#+ /.test(line)) out.append(h('p', {}, h('b', {}, inline(line.replace(/^#+ /, ''))))); else if (line.trim()) out.append(h('p', {}, inline(line)));
  });
  return out;
}
async function openUpdates() {
  const area = h('div', {}, h('p', { class: 'muted' }, 'Checking GitHub for a newer version…'));
  const auto = h('input', { type: 'checkbox', checked: updPref('autoUpdate', true) });
  auto.addEventListener('change', () => { try { localStorage.setItem('ideaspace.autoUpdate', auto.checked ? '1' : '0'); } catch {} });
  const chk = h('input', { type: 'checkbox', checked: updPref('checkUpdates', true) });
  chk.addEventListener('change', () => { try { localStorage.setItem('ideaspace.checkUpdates', chk.checked ? '1' : '0'); } catch {} });
  const close = modal('Updates', h('div', {}, area,
    h('label', { class: 'agree plain' }, chk, h('span', {}, 'Check for updates (asks GitHub for the list of versions — nothing about you or your boards is sent)')),
    store.desktop ? null : h('label', { class: 'agree plain' }, auto, h('span', {}, 'Install updates automatically when Ideaspace is in the background'))));
  let ups; try { ups = await checkUpdates(true); } catch { area.replaceChildren(h('p', { class: 'warn' }, 'Couldn’t reach GitHub. Check your internet connection and try again.')); return; }
  if (!ups.length) { area.replaceChildren(h('p', {}, '✅ You have the newest version — Ideaspace ' + APP_VERSION + '.'), h('p', { class: 'muted' }, 'When a new version comes out, a red number appears on the Update button.')); return; }
  const action = store.desktop
    ? h('div', {}, h('a', { class: 'btn pri', href: `https://github.com/${GH_USER}/ideaspace/releases/latest/download/Ideaspace.exe`, target: '_blank', rel: 'noopener', style: 'display:inline-flex;text-decoration:none' }, '⬇ Download Ideaspace ' + ups[0].tag),
        h('p', { class: 'muted' }, 'Open the downloaded Ideaspace.exe and choose Yes to update the installed copy — it closes the old one for you. Your boards stay where they are.'))
    : h('button', { class: 'btn pri', onclick: () => { close(); installWebUpdate(); } }, ...il('refresh', 'Update now to ' + ups[0].tag));
  area.replaceChildren(
    h('p', {}, `You have Ideaspace ${APP_VERSION}. ${ups.length === 1 ? 'A new version is' : ups.length + ' new versions are'} ready:`),
    ...ups.map(u => h('div', { class: 'rel' }, h('h4', {}, u.name), h('div', { class: 'when' }, new Date(u.date).toLocaleDateString()), mdLite(u.notes))),
    action);
}

/* --- Support form (opens a pre-filled GitHub issue, or an email if SUPPORT_EMAIL is set) --- */
function supportId() {
  let id; try { id = localStorage.getItem('saveme.supportId'); } catch {}
  if (!id) { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = n => Array.from({ length: n }, () => c[Math.floor(Math.random() * c.length)]).join(''); id = r(4) + '-' + r(4); try { localStorage.setItem('saveme.supportId', id); } catch {} }
  return id;
}
function appDetails() {
  const cards = Object.values(S.cards), boards = cards.filter(c => c.type === 'board').length;
  return [`Ideaspace ${APP_VERSION}`, `Browser: ${navigator.userAgent}`, `Screen: ${screen.width}x${screen.height}, window ${innerWidth}x${innerHeight}`, `Language: ${navigator.language}`, `Data: ${boards} boards, ${cards.length - boards} cards`, `Address: ${BASE}`].join('\n');
}
function openSupport(startTab) {
  const sid = supportId();
  const subj = h('select', { class: 'inp' }, ['Something isn’t working', 'Save to Ideaspace button problem', 'Lost or missing boards', 'Idea / feature request', 'Question', 'Other'].map(s => h('option', {}, s)));
  const email = h('input', { class: 'inp', type: 'email', placeholder: 'you@example.com' });
  const what = h('textarea', { class: 'inp', rows: 5, placeholder: '' });
  const details = h('input', { type: 'checkbox', checked: true });
  let shot = null;
  const shotName = h('span', { class: 'muted' }, 'No screenshot');
  const fileIn = h('input', { type: 'file', accept: 'image/*', hidden: true });
  fileIn.addEventListener('change', () => { shot = fileIn.files[0] || null; shotName.textContent = shot ? shot.name : 'No screenshot'; });
  const err = h('p', { class: 'warn', hidden: true });
  const send = h('button', { class: 'sendbtn' }, 'Send message');
  send.addEventListener('click', async () => {
    if (!what.value.trim()) { err.textContent = 'Please tell us what happened.'; err.hidden = false; what.focus(); return; }
    if (SUPPORT_EMAIL && !email.value.trim()) { err.textContent = 'Please enter your email so we can reply.'; err.hidden = false; email.focus(); return; }
    if (email.value && !email.checkValidity()) { err.textContent = 'That email address doesn’t look right.'; err.hidden = false; email.focus(); return; }
    err.hidden = true;
    const text = [what.value.trim(), '', email.value ? `Reply to: ${email.value}` : null, `Support ID: ${sid}`, details.checked ? '\n--- App details ---\n' + appDetails() : null].filter(v => v != null).join('\n');
    let copied = false;
    if (shot && navigator.clipboard && window.ClipboardItem) {
      try { const png = await toPngBlob(shot); await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]); copied = true; } catch {}
    }
    if (!SUPPORT_EMAIL) {
      openExternal(`${LINKS.support}/new?title=${encodeURIComponent(subj.value)}&body=${encodeURIComponent(text)}`);
      document.querySelector('.modal-bg').remove();
      return toast('Thanks! Press “Create” on the GitHub page that opened.');
    }
    const subject = '[Ideaspace] ' + subj.value + ' (' + sid + ')';
    location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
    const copyAddr = h('button', { class: 'btn', onclick: () => copyText(SUPPORT_EMAIL, copyAddr) }, 'Copy address');
    const copyMsg = h('button', { class: 'btn', onclick: () => copyText(`To: ${SUPPORT_EMAIL}\nSubject: ${subject}\n\n${text}`, copyMsg) }, 'Copy message');
    body.replaceChildren(
      h('div', { class: 'sv-done', style: 'padding:20px 0 6px' }, h('div', { class: 'ck' }, '✉'),
        h('h3', {}, 'Almost done — press Send in your email'),
        h('p', {}, 'Your email app should have opened with the message ready.'),
        shot ? h('p', {}, copied ? '📋 Your screenshot is copied — press Ctrl+V in the email to add it.' : '📎 Remember to attach your screenshot to the email.') : null,
        h('p', { class: 'muted', style: 'margin-top:16px' }, 'Nothing opened? Send it with Gmail, or copy it into any email app:'),
        h('div', { style: 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:8px' },
          h('a', { class: 'btn pri', style: 'display:inline-flex;align-items:center;text-decoration:none', target: '_blank', rel: 'noopener', href: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SUPPORT_EMAIL)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}` }, 'Open in Gmail'),
          copyAddr, copyMsg),
        h('p', { class: 'muted', style: 'margin-top:14px' }, 'Support: ' + SUPPORT_EMAIL)));
  });
  const body = h('div', { class: 'support' },
    h('p', {}, SUPPORT_EMAIL ? 'Tell us what happened. We reply to the email address you enter.' : 'Tell us what happened. Your message opens as a GitHub issue — press “Create” there to send it.'),
    h('div', { class: 'lbl' }, 'SUBJECT'), subj,
    h('div', { class: 'lbl' }, 'YOUR EMAIL ', h('span', {}, SUPPORT_EMAIL ? 'we reply here' : 'optional — note: GitHub issues are public')), email,
    h('div', { class: 'lbl' }, 'WHAT HAPPENED ', h('span', {}, 'what you did, what you expected, what you saw')), what,
    h('div', { class: 'lbl' }, 'SCREENSHOT ', h('span', {}, 'optional')),
    h('div', { class: 'shotrow' }, h('button', { class: 'btn', onclick: () => fileIn.click() }, ...il('image', 'Attach image…')), shotName, fileIn),
    h('label', { class: 'agree plain' }, details, h('span', {}, 'Include app details (version, browser, screen size)')),
    h('p', { class: 'muted' }, `Your support ID ${sid} is sent with the message. GitHub issues are public — please don’t include passwords or private details.`),
    err, send);
  const tip = tipPanel();
  const tabs = h('div', { class: 'stabs' });
  const holder = h('div');
  const show = which => {
    tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === which));
    holder.replaceChildren(which === 'tip' ? tip.body : body);
    if (which === 'tip') tip.draw(); else setTimeout(() => what.focus(), 50);
  };
  tabs.append(h('button', { dataset: { t: 'help' }, onclick: () => show('help') }, ...il('help', 'Get help')), h('button', { dataset: { t: 'tip' }, onclick: () => show('tip') }, ...il('heart', 'Tip the developer')));
  modal('Support', h('div', {}, tabs, holder));
  show(startTab === 'tip' ? 'tip' : 'help');
}
function toPngBlob(file) {
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); URL.revokeObjectURL(u); c.toBlob(b => b ? res(b) : rej(), 'image/png'); };
    img.onerror = rej; img.src = u;
  });
}
/** The everyday backup: every board and picture, plus maps, outlines, pages and decks (#127). If the documents can't be read, the
 *  boards are still saved and a message says what is missing. */
async function exportData() {
  let data = S, missing = false;
  try { data = await fullBackupData(); missing = !!data.incomplete; } catch (e) { console.error(e); missing = true; }
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  if (missing) toast('This backup has your boards, but some maps, outlines, pages or slides could not be read.');
  markExported('all');
  const a = h('a', { href: URL.createObjectURL(blob), download: `ideaspace-backup-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function importData(file) {
  try {
    const data = JSON.parse(await file.text());
    if (!data || typeof data.cards !== 'object' || Array.isArray(data.cards)) throw 0;
    const cards = {}; for (const c of Object.values(data.cards)) { const n = sanitizeCard(c, true); if (n) cards[n.id] = n; }
    const conns = {}; for (const k of Object.values(data.conns || {})) { const n = sanitizeConn(k); if (n) conns[n.id] = n; }
    data.cards = cards; data.conns = conns;
    if (Array.isArray(data.spaces)) data.spaces = data.spaces.filter(sp => sp && ID_RE.test(String(sp.id))).map(sp => ({ id: sp.id, name: String(sp.name || 'Space').slice(0, 80) }));
    if (Array.isArray(data.myTemplates)) data.myTemplates = data.myTemplates.filter(t => t && Array.isArray(t.cards)).map(t => Object.assign({}, t, { title: String(t.title || 'Template').slice(0, 120), cards: t.cards.map(c => sanitizeCard(c)).filter(Boolean), conns: (t.conns || []).map(sanitizeConn).filter(Boolean) }));
    if (!confirm('Replace everything in Ideaspace with this backup?')) return;
    const tools = data.tools; delete data.tools; delete data.backupKind; delete data.exportedAt; delete data.incomplete; // #121: maps, outlines, pages and decks travel beside the boards
    S = migrate(data); await saveNow();
    if (tools && typeof restoreTools === 'function') await restoreTools(tools);
    document.querySelectorAll('.modal-bg').forEach(m => m.remove()); if (typeof closeStart === 'function') closeStart(); route(); toast('Backup imported'); await afterBoardsReplaced();
    if (typeof markExported === 'function') markExported('all'); // #124: the file you just opened is a backup of all this
  } catch { toast('That file is not a Ideaspace backup'); }
}

function initApp() {
  const cv = canvas(), wrap = $('#wrap');
  cv.addEventListener('pointerdown', onCanvasPointerDown);
  document.addEventListener('pointerdown', checkpoint, true);
  cv.addEventListener('dblclick', e => { if (e.target === cv || e.target.classList.contains('hint')) { const p = canvasPos(e); addCard('note', p.x - 20, p.y - 20); } });
  // tools: click = add in the middle of the view, drag = drop where you want
  document.querySelectorAll('[data-tool]').forEach(t => {
    t.addEventListener('click', () => { const p = viewCenter(); addCard(t.dataset.tool, p.x, p.y, {}, { centre: true }); });
    t.addEventListener('dragstart', e => { e.dataTransfer.setData('text/x-saveme-tool', t.dataset.tool); e.dataTransfer.effectAllowed = 'copy'; });
  });
  wrap.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  wrap.addEventListener('drop', e => {
    e.preventDefault(); if (typeof dropZone === "function") dropZone(false);
    const p = canvasPos(e), dt = e.dataTransfer, tool = dt.getData('text/x-saveme-tool');
    if (tool) return addCard(tool, p.x - 40, p.y - 20);
    if (dt.files && dt.files.length) return (typeof addDroppedFiles === "function" ? addDroppedFiles : addImages)([...dt.files], p);
    addFromText(dt.getData('text/uri-list').split('\n').filter(l => l.trim() && !l.startsWith('#')).join('\n') || dt.getData('text/plain'), p);
  });
  if (typeof initDropZone === 'function') initDropZone(); // #82 (guarded: a half-updated offline copy must still start)
  $('#picTool') && $('#picTool').addEventListener('click', () => picLinkPop($('#picTool'))); // #113: the file picker opens (data-tool); a link box waits beside it
  $('#fileIn').addEventListener('change', () => { const p = $('.picpop'); p && p._close(); });
  document.addEventListener('paste', e => {
    if (document.body.classList.contains('toolmode')) return;
    if (document.querySelector('.modal-bg') || e.target.closest && e.target.closest('textarea, input')) return;
    const files = [...(e.clipboardData.files || [])];
    if (pasteTarget && pasteTarget.until > Date.now() && S.cards[pasteTarget.id]) { const id = pasteTarget.id; pasteTarget = null; e.preventDefault(); return pasteInto(id, { files: files.filter(f => f.type.startsWith('image/')), text: files.length ? '' : e.clipboardData.getData('text/plain') }); }
    pasteTarget = null;
    if (files.length) { e.preventDefault(); return addImages(files); }
    const t = e.clipboardData.getData('text/plain'); if (t) { e.preventDefault(); addFromText(t); }
  });
  document.addEventListener('keydown', e => {
    if (document.body.classList.contains('toolmode')) return; // another tool is open: board keys don't apply (it has its own)
    const mod0 = e.ctrlKey || e.metaKey, k0 = (e.key || '').toLowerCase();
    if (mod0 && k0 === 'k' && !document.querySelector('.modal-bg')) { e.preventDefault(); return openPalette(); }
    if (mod0 && k0 === 'f' && !document.querySelector('.modal-bg')) { e.preventDefault(); return openFind(); }
    const typing = isTypingTarget(e.target);
    if (e.key === 'Escape' && typing && e.target.closest('#canvas .card')) { e.target.blur(); return; } // Esc ends typing; the card stays selected
    if (e.key === 'Escape') { if (typing) e.target.blur(); setMsel([]); select(null); selectConn(null); setMode(null); $('#results').hidden = true; }
    if (typing || document.querySelector('.modal-bg')) return;
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (!(mod && ['z', 'y'].includes(k))) checkpoint();
    if (mod && k === 'z' && !e.shiftKey) { e.preventDefault(); return undo(); }
    if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); return redo(); }
    if (mod && (k === '=' || k === '+')) { e.preventDefault(); return setZoom(zoom * 1.2); }
    if (mod && k === '-') { e.preventDefault(); return setZoom(zoom / 1.2); }
    if (mod && k === '0') { e.preventDefault(); return setZoom(1); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && selConn) { e.preventDefault(); return deleteConn(selConn); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && msel.size) { e.preventDefault(); return trashMany([...msel]); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && selected) { e.preventDefault(); trashCard(selected); }
    if (e.key === 'Enter' && !mod && selected && !msel.size && S.cards[selected] && S.cards[selected].type !== 'board') { if (editCard(selected)) { e.preventDefault(); return; } }
    if (mod && k === 'g') { e.preventDefault(); return groupSelection(); }
    if (mod && k === 'd' && (msel.size || selected)) { e.preventDefault(); return duplicateCards(msel.size ? [...msel] : [selected]); }
    if (mod && k === 'a') { e.preventDefault(); return setMsel(children(cur).filter(c => c.type !== 'frame').map(c => c.id)); }
    if (e.key === 'Tab' && selected && S.cards[selected] && !['board', 'frame', 'draw'].includes(S.cards[selected].type)) { e.preventDefault(); return addChild(selected); }
    if (e.key === 'Enter' && selected && S.cards[selected]) { e.preventDefault(); return Object.values(S.conns).some(c => c.to === selected) ? addSibling(selected) : focusCard(selected); }
    if (mod || e.altKey) return;
    const keyTool = { n: 'note', r: 'rect', d: 'diamond', o: 'ellipse', t: 'text', f: 'frame', k: 'link', c: 'todo' }[k];
    if (keyTool) { e.preventDefault(); const p = viewCenter(); addCard(keyTool, p.x, p.y, {}, { centre: true }); }
    if (k === 'i' && $('#picTool')) { e.preventDefault(); $('#picTool').click(); } // #113: the Picture tool
    if (k === 's') { e.preventDefault(); $('#drawTool').click(); } // #125: every rail tool has a key
    if (k === 'm') { e.preventDefault(); $('#tplTool').click(); }
    if (k === 'p') { e.preventDefault(); setMode(mode === 'pen' ? null : 'pen'); }
    if (k === 'v') { e.preventDefault(); setMode(null); } // #84: V selects, as in the other tools (the Select tool's tooltip promised it)
  });
  $('#fileIn').addEventListener('change', e => { addImages([...e.target.files], pendingImagePos); e.target.value = ''; });
  window.addEventListener('focus', () => setTimeout(() => { if (!$('#fileIn').files.length) pendingImageFrom = null; }, 600));
  $('#importIn').addEventListener('change', e => { e.target.files[0] && importData(e.target.files[0]); e.target.value = ''; });
  $('#logo').onclick = () => openStart();
  $('#fileChip').onclick = e => openFileMenu(e.currentTarget);
  $('#boardFileIn').addEventListener('change', e => { e.target.files[0] && importBoardFileFallback(e.target.files[0]); e.target.value = ''; });
  $('#unsortedBtn').onclick = () => openBoard('unsorted');
  $('#settingsBtn').onclick = openSettings; $('#settingsMenu').onclick = openSettings; // #123: on small screens Settings is in the ··· menu
  $('#howBtn').onclick = () => startTour(); /* #107: How to use starts the tour (its last step links to the full tips) */ if ($('#keysBtn')) $('#keysBtn').onclick = () => openShortcuts(); if ($('#focusBtn')) $('#focusBtn').onclick = () => setFocusMode(true); $('#howTop').onclick = () => startTour(); $('#supportTop').onclick = openSupport;
  $('#collabBtn').onclick = () => typeof openCollab === 'function' ? openCollab() : null;
  $('#ghBtn').onclick = openRepos;
  $('#updateTool').onclick = openUpdates;
  setTimeout(checkUpdates, 4000); setInterval(checkUpdates, 6 * 3600e3);
  $('#supportBtn').onclick = openSupport;
  try { if (localStorage.getItem('ideaspace.seenStart') && !localStorage.getItem('saveme.seenHowTo')) { localStorage.setItem('saveme.seenHowTo', '1'); if (!localStorage.getItem(TOUR_KEY)) setTimeout(startTour, 400); } } catch {}
  $('#trashTool').onclick = openTrash;
  $('#penTool').onclick = () => setMode(mode === 'pen' ? null : 'pen');
  $('#tplTool').onclick = openTemplates;
  $('#presentBtn').onclick = () => presentBoard();
  document.querySelectorAll('#moreMenu [data-view]').forEach(b => { b.onclick = () => { $('#moreMenu').hidden = true; setView(b.dataset.view); }; });
  $('#tagBtn').onclick = e => openTags(e.currentTarget);
  $('#bgBtn').onclick = e => openBgPicker(e.currentTarget);
  $('#mmBtn').onclick = () => toggleMinimap(); $('#mmBtn').classList.toggle('on', mmOn);
  $('#cmdBtn').onclick = () => openPalette();
  setTimeout(() => snapshot(), 2000);
  if (SLIDES_TOOL) slidesOpen = false; // slides live in the Slides tool now
  document.body.classList.toggle('slidesopen', slidesOpen); $('#slidesBtn').classList.toggle('on', slidesOpen);
  $('#exportBtn').onclick = openExport;
  $('#undoBtn').onclick = undo; $('#redoBtn').onclick = redo;
  $('#zoomIn').onclick = () => glideZoomBy(1.2); $('#zoomOut').onclick = () => glideZoomBy(1 / 1.2); // #70
  $('#zoomPct').onclick = e => { if (e.detail < 2) zoomMenu(); }; $('#zoomPct').ondblclick = () => { zoomMenuClose(); glideZoom(1); }; // #52
  $('#zoomPct').addEventListener('keydown', e => { if (e.key === 'Enter' && e.currentTarget.matches(':focus-visible')) e.stopPropagation(); }); // reached with the keyboard: Enter opens the menu, also with a card selected
  $('#zoomFit').onclick = () => zoomFit();
  $('#growthBtn').onclick = openGrowth;
  wrap.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); wheelZoom(Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY); } }, { passive: false }); // trackpad pinch arrives as Ctrl+wheel
  // two-finger pinch on touch screens: zoom about the point between the fingers (one finger still scrolls)
  { const pts = new Map(); let base = null;
    const dist = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    wrap.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) base = { ...dist(), z: zoom }; }, { passive: true });
    wrap.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2 && base && base.d > 10) { const m = dist(); setZoom(base.z * m.d / base.d, m.x, m.y); } }, { passive: true });
    const end = e => { pts.delete(e.pointerId); if (pts.size < 2) base = null; };
    wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end); }
  // Install as an app (PWA)
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#installBtn').hidden = false; });
  window.addEventListener('appinstalled', () => { $('#installBtn').hidden = true; toast('Ideaspace is installed — find it in your apps.'); });
  $('#installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('#installBtn').hidden = true; };
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  $('#q').addEventListener('input', runSearch);
  $('#q').addEventListener('focus', runSearch);
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.search')) $('#results').hidden = true; });
  window.addEventListener('hashchange', route);
  window.addEventListener('resize', sizeCanvas);
  $('#wrap').addEventListener('scroll', panMoves, { passive: true });
  $('#wrap').addEventListener('scroll', queueSync, { passive: true }); // big boards: bring cards near the screen onto the page
  const typing = () => !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('.card'));
  const reload = async () => {
    if (typing()) return; // don't disrupt typing
    if (pressing) { if (!store.desktop) setTimeout(reload, 300); return; } // #150: nor a drag; the Windows app asks again by itself
    if (store.desktop && SAVE_STATE.failed) return void saveNow('retry'); // #151: your last change isn't in the file yet; saving puts both together, reading would lose it
    const chain = saveChain, peeked = store.desktop ? await store.peek() : null, got = peeked ? peeked.state : await store.load();
    // #147: you changed something while the boards were being read: your change stays, and the boards are read again later
    if (burst || saveTimer || saving || saveChain !== chain) { if (!store.desktop) setTimeout(reload, 700); return; }
    if (typing() || pressing) { if (!store.desktop) setTimeout(reload, 700); return; }
    if (peeked) store.accept(peeked); // #151: only now; otherwise the next save sees that the file is newer
    S = migrate(got || S); await startEngine(); routeKeep();
  };
  if (bc) bc.onmessage = m => { if (!onRemote(m)) reload(); };
  if (store.desktop) setInterval(async () => { // the browser's Save popup writes through Ideaspace.exe; pick those saves up
    if (burst || saveTimer || saving) return; // our own save is on its way
    const was = store.rev, chain = saveChain;
    try { const r = await fetch('/api/rev', { cache: 'no-store', headers: { 'X-SaveMe': '1' } }); const rev = +(await r.text());
      if (burst || saveTimer || saving || saveChain !== chain) return; // #147: we saved while asking, so the answer may be about our own save: ask again next time
      if (rev !== was) await reload(); } catch {}
  }, 2000);
  route();
}
