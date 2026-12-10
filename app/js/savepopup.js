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
    const fresh = await store.load(); if (fresh) { S = migrate(fresh); if (!isRoot(target) && !S.cards[target]) target = 'unsorted'; }
    if (u) {
      const full = /^https?:\/\//i.test(u) ? u : 'https://' + u;
      if (P.get('kind') === 'image' || /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(full)) makeCard('image', target, { src: full, text: t || n });
      else {
        if (!img) { const p = await getPreview(full); if (p) { img = safeUrl(p.img) || ''; desc = desc || clean(p.desc).slice(0, 400); } }
        makeCard('link', target, { url: full, title: t || hostOf(full), text: n, img: full === url ? img : '', desc: full === url ? desc : '' });
      }
    } else makeCard('note', target, { text: [t, n].filter(Boolean).join('\n\n') });
    S.lastSave = target; await saveNow();
    document.body.innerHTML = '';
    document.body.append(h('div', { class: 'sv' }, h('div', { class: 'sv-done' },
      h('div', { class: 'ck' }, '✓'), h('h2', {}, 'Saved to ' + boardTitle(target)),
      h('div', { style: 'display:flex;gap:8px;justify-content:center;margin-top:18px' },
        h('a', { class: 'btn pri', style: 'display:inline-flex;align-items:center;text-decoration:none', href: BASE + (target === firstSpace() ? '' : '#b=' + target), target: '_blank' }, 'Open board'),
        h('button', { class: 'btn', onclick: () => window.close() }, 'Close')))));
    setTimeout(() => window.close(), 1800);
  });
  fill();
  document.body.append(h('div', { class: 'sv' },
    h('div', { class: 'sv-head' }, h('div', { class: 'logo' }, h('i', { innerHTML: '<svg width="20" height="19" viewBox="56 80 400 374"><g fill="#fff"><rect x="76" y="100" width="160" height="128" rx="26"/><rect x="276" y="100" width="160" height="128" rx="26"/><rect x="76" y="284" width="160" height="128" rx="26"/></g><g stroke="#fff" stroke-width="28" stroke-linecap="round"><line x1="236" y1="164" x2="276" y2="164"/><line x1="156" y1="228" x2="156" y2="284"/></g><path d="M356 262 Q356 348 442 348 Q356 348 356 434 Q356 348 270 348 Q356 348 356 262 Z" fill="#FFE9A8"/></svg>' }), h('span', {}, 'Ideaspace')), h('a', { href: BASE, target: '_blank', style: 'color:var(--muted);font-size:13px' }, 'Open app ↗')),
    h('div', { class: 'sv-card' },
      img ? h('img', { class: 'sv-img', src: img, alt: '', referrerPolicy: 'no-referrer', onerror() { this.remove(); img = ''; } }) : null,
      host ? h('div', { class: 'lk-top' }, h('img', { src: favicon(url), alt: '', referrerPolicy: 'no-referrer', onerror() { this.style.visibility = 'hidden'; } }), h('span', {}, url)) : null,
      urlIn, titleIn, desc ? h('div', { class: 'sv-desc' }, desc) : null, noteIn),
    h('div', { class: 'sv-row' }, btn, h('label', { class: 'sv-sel', title: 'Choose another board' }, '▾', sel)),
    h('p', { style: 'color:var(--muted);font-size:12.5px;text-align:center;margin-top:12px' }, 'Tap ▾ to pick a board')));
  (url ? btn : urlIn).focus();
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) btn.click(); });
}
