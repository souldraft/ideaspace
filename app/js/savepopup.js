// Ideaspace — the Save to Ideaspace popup (?save). Loaded as a classic script, in order, by index.html (all files share one global scope).
/* =====================================================================
   SAVE POPUP  (opened by the bookmark button: ?save=1&url=…&title=…&text=…)
   ===================================================================== */
function initSaveView() {
  document.body.innerHTML = ''; document.body.className = 'savemode'; document.title = 'Save to Ideaspace';
  const url = P.get('url') || '', title = P.get('title') || '', text = P.get('text') || '';
  let img = safeUrl(P.get('img')) || '', desc = clean(P.get('desc')).slice(0, 400);
  let target = isBoardId(S.lastSave) && (isRoot(S.lastSave) || alive(S.cards[S.lastSave])) ? S.lastSave : 'unsorted';
  const host = hostOf(url);
  const urlIn = h('input', { class: 'inp', value: url, placeholder: 'https://… (leave empty to save just a note)' });
  const titleIn = h('input', { class: 'inp sv-title', value: title, placeholder: 'Title' });
  const noteIn = h('textarea', { class: 'inp', value: text, placeholder: 'Add a note (optional)' });
  const btn = h('button', { class: 'savebtn' });
  const sel = h('select', { title: 'Choose board' });
  const fill = () => {
    sel.innerHTML = '';
    sel.append(h('option', { value: 'unsorted' }, '📥 Unsorted'));
    S.spaces.forEach(sp => { sel.append(h('option', { value: sp.id }, '🗂 ' + sp.name)); boardTree(null, sp.id).forEach(b => sel.append(h('option', { value: b.id }, ' '.repeat(b.depth) + (S.cards[b.id].icon || '') + ' ' + b.title))); });
    sel.append(h('option', { value: '__new' }, '＋ New board…'));
    sel.value = target; btn.textContent = 'Save to ' + boardTitle(target);
  };
  sel.addEventListener('change', async () => {
    if (sel.value === '__new') {
      const n = await ask('New board', 'Board name');
      if (n) { const b = makeCard('board', target === 'unsorted' ? firstSpace() : path(target)[0], { title: n }); target = b.id; await saveNow(); }
    } else target = sel.value;
    fill();
  });
  btn.addEventListener('click', async () => {
    const u = urlIn.value.trim(), t = titleIn.value.trim(), n = noteIn.value.trim();
    if (!u && !n && !t) { urlIn.focus(); return; }
    if (btn.disabled) return; btn.disabled = true; btn.textContent = 'Saving…';
    try {
    const fresh = await store.load(); if (fresh) { S = migrate(fresh); if (!isRoot(target) && !S.cards[target]) target = 'unsorted'; }
    if (u) {
      const full = /^https?:\/\//i.test(u) ? u : 'https://' + u;
      if (P.get('kind') === 'image' || /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(full)) makeCard('image', target, { src: full, text: t || n });
      else {
        // #177: saved at once. A link without a picture gets its preview when its board is open (autoPreviews); looking it up here took up to a minute
        makeCard('link', target, { url: full, title: t || hostOf(full), text: n, img: full === url ? img : '', desc: full === url ? desc : '' });
      }
    } else makeCard('note', target, { text: [t, n].filter(Boolean).join('\n\n') });
    S.lastSave = target; await saveNow(); if (SAVE_STATE.failed) throw new Error('not saved');
    } catch (e) { console.warn(e); btn.disabled = false; btn.textContent = 'Not saved. Try again'; return; }
    document.body.innerHTML = '';
    document.body.append(h('div', { class: 'sv' }, h('div', { class: 'sv-done' },
      h('div', { class: 'ck' }, '✓'), h('h2', {}, 'Saved to ' + boardTitle(target)),
      h('div', { style: 'display:flex;gap:8px;justify-content:center;margin-top:18px' },
        h('a', { class: 'btn pri', style: 'display:inline-flex;align-items:center;text-decoration:none', href: BASE + (target === firstSpace() ? '' : '#b=' + target), target: '_blank' }, 'Open board'),
        h('button', { class: 'btn', onclick: () => window.close() }, 'Close')))));
    setTimeout(() => window.close(), 1800);
  });
  fill();
  // #168: this window opens from the bookmark button and the old extension. Where the new extension works (Chrome, Edge,
  // Brave, Opera on a computer), one line says so; × hides it for good.
  const ua = navigator.userAgentData, TIP = 'ideaspace.hideExtensionTip';
  const tip = ua && !ua.mobile && ua.brands.some(b => b.brand === 'Chromium') && !localStorage.getItem(TIP)
    ? h('p', { class: 'sv-tip' }, h('span', {}, 'Clip without this window: ', h('a', { href: 'https://chromewebstore.google.com/detail/efgkogmmomnijpfcampomebmnlcokfdh', target: '_blank', rel: 'noopener' }, 'get the new extension')),
      h('button', { type: 'button', title: 'Don’t show this again', 'aria-label': 'Hide this tip for good', onclick() { localStorage.setItem(TIP, '1'); this.parentNode.remove(); (url ? btn : urlIn).focus(); } }, '×')) : null;
  document.body.append(h('div', { class: 'sv' },
    h('div', { class: 'sv-head' }, h('div', { class: 'logo' }, h('i', { innerHTML: '<svg width="30" height="30" viewBox="0 0 512 512" aria-hidden="true"><g fill="#fff"><rect x="76" y="100" width="160" height="128" rx="26"/><rect x="276" y="100" width="160" height="128" rx="26"/><rect x="76" y="284" width="160" height="128" rx="26"/></g><path d="M236 164h40M156 228v56" stroke="#fff" stroke-width="28"/><path d="M356 262Q356 348 442 348 356 348 356 434 356 348 270 348 356 348 356 262Z" fill="#FFE9A8"/></svg>' }), h('span', {}, 'Ideaspace')), h('a', { href: BASE, target: '_blank', style: 'color:var(--muted);font-size:13px' }, 'Open app ↗')),
    tip,
    h('div', { class: 'sv-card' },
      img ? h('img', { class: 'sv-img', src: img, alt: '', referrerPolicy: 'no-referrer', onerror() { this.remove(); img = ''; } }) : null,
      host ? h('div', { class: 'lk-top' }, h('img', { src: favicon(url), alt: '', referrerPolicy: 'no-referrer', onerror() { this.style.visibility = 'hidden'; } }), h('span', {}, url)) : null,
      urlIn, titleIn, desc ? h('div', { class: 'sv-desc' }, desc) : null, noteIn),
    h('div', { class: 'sv-row' }, btn, h('label', { class: 'sv-sel', title: 'Choose another board' }, lic('caret'), sel)),
    h('p', { style: 'color:var(--muted);font-size:var(--fs-s);text-align:center;margin-top:12px' }, 'Tap ▾ to pick a board')));
  (url ? btn : urlIn).focus();
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) btn.click(); });
}
