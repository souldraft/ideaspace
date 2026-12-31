// The clip panel: small, docked at the top right of the page, in its own closed Shadow DOM so the page's styles can't
// touch it (and it can't touch the page). The same code draws the button's popup where a page can't show a panel.
// Everything from a page or from Ideaspace is written as text, never as HTML.
globalThis.ideaspacePanel = globalThis.ideaspacePanel || (() => {
  const POPUP = location.protocol === 'chrome-extension:';
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CSS_TEXT = `
    :host{color-scheme:light dark}
    *{box-sizing:border-box}
    .p{--bg:#F6EFE4;--card:#fff;--ink:#14110F;--muted:#6A6157;--line:#E3D8C6;--field:#8C8276;--soft:#EFE5D5;--ember:#F15A24;--ember2:#D9481A;--ring:#B93A0E;--bad:#A82E24;--ok:#24704A;--live:#D92B4B;
      width:300px;max-height:70vh;display:flex;flex-direction:column;position:relative;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.12);
      font:400 13px/18px "Ideaspace Inter",Inter,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;letter-spacing:normal;text-align:left;-webkit-font-smoothing:antialiased}
    .popup .p{border:0;border-radius:0;box-shadow:none;max-height:560px;min-height:330px}
    @media (prefers-color-scheme:dark){.p{--bg:#2A231C;--card:#382F26;--ink:#F3ECDF;--muted:#BDB4A6;--line:#4A3F34;--field:#8F8474;--soft:#43382D;--ring:#FF9A70;--bad:#FFA79D;--ok:#8FD9B0;--live:#FF6B85;box-shadow:0 8px 24px rgba(0,0,0,.4)}}
    button,input,textarea{font:inherit;color:inherit;letter-spacing:inherit;margin:0}
    button{cursor:pointer;border:0;background:none;padding:0}
    :focus{outline:none} :focus-visible{outline:2px solid var(--ring);outline-offset:2px}
    svg{display:block;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .hd{display:flex;align-items:center;gap:8px;padding:10px 10px 8px 12px;flex:none}
    .hd img{width:20px;height:20px;border-radius:5px;display:block} .hd b{font-weight:600;font-size:14px;flex:1}
    .ib{width:28px;height:28px;border-radius:8px;display:grid;place-items:center;color:var(--muted)} .ib:hover{background:var(--soft);color:var(--ink)}
    .link{color:var(--muted);font-size:13px;text-decoration:underline;text-underline-offset:2px;border-radius:4px;padding:2px} .link:hover{color:var(--ink)}
    .list{overflow:auto;overscroll-behavior:contain;padding:2px 12px 12px;display:flex;flex-direction:column;gap:8px;flex:1 1 auto;min-height:0;scrollbar-width:thin}
    .card{background:var(--card);border:1px solid var(--line);border-radius:12px;position:relative;flex:none;overflow:hidden}
    .strip{height:96px;width:100%;display:block;object-fit:cover;background:var(--soft)}
    .in{padding:10px 12px}
    .x{position:absolute;top:6px;right:6px;width:24px;height:24px;border-radius:999px;display:grid;place-items:center;background:var(--card);color:var(--muted);border:1px solid var(--line)} .x:hover{color:var(--ink);background:var(--soft)}
    .site{display:flex;align-items:center;gap:6px;color:var(--muted);min-width:0;padding-right:20px;min-height:18px} .strip+.in .site{padding-right:0}
    .site img,.site i{width:16px;height:16px;border-radius:4px;flex:none} .site i{display:grid;place-items:center;font:600 10px/1 inherit;font-style:normal;background:var(--soft);color:var(--ink)}
    .site span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    textarea{display:block;width:100%;resize:none;border:1px solid transparent;background:transparent;border-radius:8px}
    .title{font-weight:600;font-size:15px;line-height:20px;margin:4px -7px 0;width:calc(100% + 14px);padding:3px 6px;height:28px;overflow:hidden} .title:hover{background:var(--soft)} .title:focus{background:var(--card);border-color:var(--field);outline:none;overflow:auto}
    .desc,.quote{color:var(--muted);margin:3px 0 0;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}
    .quote{color:var(--ink);-webkit-line-clamp:4;border-left:3px solid #C9A25F;padding-left:8px;margin-top:6px}
    .by{color:var(--muted);font-size:12px;line-height:16px;margin:4px 0 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .was{color:var(--muted);font-size:12px;line-height:16px;margin:6px 0 0;overflow-wrap:anywhere} .was .link{font-size:12px;color:var(--ink);padding:0}
    .add{color:var(--muted);margin:6px -4px 0;padding:3px 4px;border-radius:6px} .add:hover{color:var(--ink);background:var(--soft)}
    .note{margin-top:8px;padding:6px 8px;border-color:var(--field);min-height:52px;max-height:120px;line-height:18px;background:var(--card)}
    ::placeholder{color:var(--muted);opacity:1}
    .empty{text-align:center;color:var(--muted);padding:18px 8px}
    .ft{flex:none;padding:10px 12px 12px;border-top:1px solid var(--line);position:relative}
    .say{display:flex;gap:8px;align-items:flex-start;color:var(--bad);margin:0 0 8px} .say span{flex:1} .say .link{color:inherit;font-weight:600;padding:0} .say.tip{color:var(--muted)}
    .go{display:flex;height:36px;border-radius:12px;background:var(--ember);color:#14110F;overflow:clip;overflow-clip-margin:4px;transition:background .12s,transform .08s}
    .go button{height:36px;font-weight:600;font-size:14px;transition:background .12s} .go button:not(:disabled):hover{background:var(--ember2)}
    .go:has(.save:active:not(:disabled)){transform:scale(.98)}
    .save{flex:1;min-width:0;padding:0 12px;border-radius:12px 0 0 12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} .more{width:36px;display:grid;place-items:center;border-left:1px solid rgba(20,17,15,.28);border-radius:0 12px 12px 0}
    .go.off{background:var(--soft);color:var(--muted)} .save:disabled{cursor:default}
    .done{display:flex;align-items:center;gap:8px;height:36px;border-radius:12px;padding:0 12px;background:var(--card);border:1px solid var(--line);font-weight:600;font-size:14px;color:var(--ok)}
    .done span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} .done .link{color:var(--ink);font-weight:600}
    .pick{position:absolute;right:12px;bottom:calc(100% - 6px);width:260px;background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.18);display:flex;flex-direction:column;z-index:2;overflow:hidden}
    .pick input{width:100%;height:32px;border:1px solid var(--field);border-radius:8px;background:var(--card);padding:0 10px} .pick .q{padding:8px;flex:none}
    .opts{overflow:auto;overscroll-behavior:contain;padding:0 6px 6px;scrollbar-width:thin;min-height:0}
    .gr{font-weight:600;font-size:12px;line-height:16px;color:var(--muted);padding:8px 6px 4px}
    .o{display:flex;align-items:center;gap:8px;height:32px;padding:0 6px;border-radius:8px;cursor:pointer;width:100%} .o.at,.o:hover{background:var(--soft)} .o.at{box-shadow:inset 0 0 0 1.5px var(--ring)} .o[aria-disabled=true]{cursor:default;opacity:.75}
    .o .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} .o small{font-size:12px;color:var(--muted);max-width:84px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .tile{width:22px;height:22px;border-radius:6px;flex:none;display:grid;place-items:center;font-size:13px;line-height:1;background:var(--soft);color:var(--ink);box-shadow:inset 0 0 0 1px rgba(20,17,15,.1)}
    .dot{width:8px;height:8px;border-radius:50%;background:var(--live);flex:none}
    .new{border-top:1px solid var(--line);padding:6px;flex:none} .new .o{color:var(--ink)} .new form{display:flex;gap:6px;padding:2px} .new form button{height:32px;padding:0 10px;border-radius:8px;background:var(--ink);color:var(--card);font-weight:600;flex:none}
    .none{color:var(--muted);padding:8px 6px}
    .co{display:flex;align-items:center;gap:5px;height:28px;padding:0 9px;border-radius:999px;border:1px solid var(--line);background:var(--card);font-weight:600;font-size:12px;white-space:nowrap;transition:background .12s,transform .08s} .co:hover{background:var(--soft)} .co:active{transform:scale(.96)} .co.sm{width:28px;padding:0;justify-content:center}
    .co .dot{animation:pulse 2s ease-in-out 3} @keyframes pulse{50%{opacity:.35}}
    .fs{display:flex} .f{width:18px;height:18px;border-radius:50%;display:grid;place-items:center;font:600 10px/1 inherit;color:#fff;border:1.5px solid var(--card);margin-left:-5px} .f:first-child{margin-left:0} .f.more-f{background:var(--muted);color:var(--card)}
    .menu{position:absolute;right:10px;top:42px;width:220px;z-index:3;background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.18);padding:6px} .menu p{margin:4px 6px 6px;color:var(--muted);overflow-wrap:anywhere}
    .picks{flex:none;display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:34px;border:1px dashed var(--field);border-radius:10px;font-weight:600;transition:background .12s,border-color .12s} .picks:hover{background:var(--soft);border-style:solid}
    .tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;flex:none} .tl{position:relative;height:72px} .tl>button:first-child{width:100%;height:100%;border-radius:8px;overflow:hidden;background:var(--soft);border:1px solid var(--line)} .tl img{width:100%;height:100%;object-fit:cover;display:block} .tl .x{top:3px;right:3px}
    .marks{flex:none;align-self:center}
    .strip.whole{height:auto;max-height:180px;object-fit:contain}
    .hd.picking{padding:10px} .hd.picking b{font-size:13px;line-height:17px} .ok{height:30px;padding:0 14px;border-radius:9px;background:var(--ember);color:#14110F;font-weight:600} .ok:hover{background:var(--ember2)}
    .pile{display:flex;padding-left:10px} .pile img{width:30px;height:30px;border-radius:7px;object-fit:cover;border:2px solid var(--card);background:var(--soft);margin-left:-12px;box-shadow:0 1px 3px rgba(0,0,0,.2)} .pile img:nth-child(odd){transform:rotate(-5deg)} .pile img:nth-child(even){transform:rotate(4deg)}
    .ring{--ember:#F15A24;position:fixed;pointer-events:none;border:3px solid var(--ember);border-radius:8px;box-shadow:0 0 0 2px #fff,0 6px 22px rgba(0,0,0,.28);transition:left .1s,top .1s,width .1s,height .1s} .ring span{position:absolute;top:8px;right:8px;width:30px;height:30px;border-radius:50%;background:var(--ember);color:#14110F;display:grid;place-items:center;box-shadow:0 0 0 2px #fff} .ring.on span{background:#24704A;color:#fff}
    .fly{position:fixed;pointer-events:none;object-fit:cover;border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.3)}
    .save{display:flex;align-items:center;justify-content:center;gap:8px} .save .lab{overflow:hidden;text-overflow:ellipsis;white-space:nowrap} .save .tile{width:20px;height:20px;font-size:12px;background:#FBF7EF;color:#14110F} .go.off .tile{opacity:.6}
    .quiet :focus-visible{outline:none}
    @media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
  `;
  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'value') n.value = v; else n.setAttribute(k === 'cls' ? 'class' : k, v === true ? '' : v); }
    n.append(...kids.flat().filter(x => x != null && x !== false)); return n;
  };
  const PATHS = { close: 'M6 6l12 12M18 6L6 18', down: 'M6 9l6 6 6-6', tick: 'M5 12.5l4.5 4.5L19 7.5', plus: 'M12 5v14M5 12h14', inbox: 'M4 13h4l2 3h4l2-3h4M4 13v6h16v-6l-3-8H7z', space: 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4z',
    people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.5 19c.4-3 2.6-5 5.500-5s5.100 2 5.500 5M16 5.300a3 3 0 0 1 0 5.400M17.500 14.300c1.700.7 2.800 2.400 3 4.700', picture: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.500 9h.01', link: 'M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1', go: 'M7 17L17 7M9 7h8v8' };
  const icon = (name, size = 16) => { const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PATHS[name]); s.append(p); return s; };
  const ask = async (what, args) => { // the extension was updated or removed while this page was open: say so
    let r; try { r = await chrome.runtime.sendMessage(Object.assign({ to: 'background', do: what }, args)); } catch { throw new Error('The extension was updated. Reload this page, then try again.'); }
    if (!r || r.error) throw new Error(r ? r.error : 'Something went wrong. Try again.'); return r.ok;
  };

  let host = null, root, box, st = null, touched = false, busy = false, listOpen = false, done = null, problem = null, closing = null, seq = 0;
  let sess = null, menuOpen = false, picking = false, spread = new Set(); // the live session, its little menu, choosing pictures, tiles opened as cards
  const isOpen = () => !!host && !closing;

  /* ---------- the frame around everything ---------- */
  function build() {
    host = document.createElement('ideaspace-clipper');
    root = host.attachShadow({ mode: 'closed' });
    const sheet = new CSSStyleSheet(); sheet.replaceSync(CSS_TEXT); root.adoptedStyleSheets = [sheet];
    box = el('div', { cls: 'p', role: 'dialog', 'aria-label': 'Save to Ideaspace' });
    if (POPUP) { root.append(el('div', { cls: 'popup' }, box)); document.body.append(host); }
    else {
      // The page's own rules can match the element that holds the panel, so its few styles are fixed here.
      const css = { all: 'initial', position: 'fixed', inset: '12px 12px auto auto', width: 'auto', height: 'auto', margin: '0', padding: '0', border: '0', background: 'none', overflow: 'visible', display: 'block', visibility: 'visible', opacity: '1', 'z-index': '2147483647' };
      for (const [k, v] of Object.entries(css)) host.style.setProperty(k, v, 'important');
      root.append(box); document.documentElement.append(host);
      try { host.popover = 'manual'; host.showPopover(); } catch { /* older browser: the highest z-index is enough almost everywhere */ }
      addEventListener('pointerdown', outside, true); addEventListener('keydown', keys, true); document.addEventListener('visibilitychange', back);
    }
    // Typing here must not start the page's own shortcuts (YouTube, GitHub).
    for (const t of ['keydown', 'keyup', 'keypress', 'input', 'paste', 'copy', 'cut']) root.addEventListener(t, e => { if (t === 'keydown') inside(e); e.stopPropagation(); });
    font();
  }
  async function font() {
    if ([...document.fonts].some(f => /Ideaspace Inter/.test(f.family))) return;
    try { const b = Uint8Array.from(atob(await ask('font')), c => c.charCodeAt(0)); document.fonts.add(await new FontFace('Ideaspace Inter', b.buffer, { weight: '100 900' }).load()); } catch { /* the system font is fine */ }
  }
  const outside = e => { if (isOpen() && !picking && e.target !== host) close(); };
  const back = () => { if (!document.hidden && isOpen() && !busy && !done) refresh(); }; // clips may have been added or saved in another tab
  // Esc works wherever the focus is; the page doesn't get it.
  const keys = e => {
    if (!isOpen()) return; box.classList.remove('quiet');
    if (picking && pickKeys(e)) return;
    if (e.key !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation();
    if (picking) stopPicking(); else if (menuOpen) showMenu(false); else if (listOpen) showList(false); else close('dismiss');
  };
  function inside(e) {
    box.classList.remove('quiet');
    if (POPUP && e.key === 'Escape' && (listOpen || menuOpen)) { e.preventDefault(); return menuOpen ? showMenu(false) : showList(false); }
    if (e.key === 'Enter' && !e.isComposing && !e.defaultPrevented) {
      const t = e.composedPath()[0]; if (t.closest('.pick') || t.closest('button')) return; // a button does its own thing
      if (t.matches('.note') && !(e.ctrlKey || e.metaKey)) return; // a new line in the note
      e.preventDefault(); save();
    }
  }

  /* ---------- opening and closing ---------- */
  let opened = 0; // clipping again while a save is on its way
  async function open() {
    opened++;
    if (closing) { closing.cancel(); finish(); }
    const fresh = !host; if (fresh) { build(); touched = false; listOpen = false; sess = null; box.classList.add('quiet'); } endPicking(); menuOpen = false;
    done = null; problem = null; clearTimeout(doneTimer);
    try { st = await ask(POPUP ? 'popup' : 'state'); } catch (e) { st = { clips: [], pick: { id: 'unsorted', title: 'Unsorted' }, recent: [] }; problem = { text: e.message }; }
    if (!host) return;
    draw(); if (fresh && !POPUP && !calm()) box.animate([{ transform: 'translateX(calc(100% + 12px))' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
    focusFirst(); loadBoards(); loadSession();
  }
  const focusFirst = () => { const c = st.clips[0], t = c && c.kind === 'note' ? box.querySelector('.note') : box.querySelector('.save:not(:disabled)'); (t || box.querySelector('.hd .ib')).focus({ preventScroll: true }); };
  function finish() { if (!host) return; endPicking(); spread.clear(); host.remove(); host = null; closing = null; removeEventListener('pointerdown', outside, true); removeEventListener('keydown', keys, true); document.removeEventListener('visibilitychange', back); }
  function close(why) {
    if (!isOpen()) return; clearTimeout(doneTimer); flush(); endPicking();
    if (why === 'dismiss' && !done) ask('dismissed', { touched }).catch(() => {});
    if (POPUP) return window.close();
    if (calm() || document.hidden) return finish(); // a hidden tab doesn't play animations
    const a = closing = box.animate([{ transform: 'none' }, { transform: 'translateX(calc(100% + 12px))' }], { duration: 120, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = () => { if (closing === a) finish(); };
  }

  /* ---------- data ---------- */
  async function refresh() { try { flush(); const s = await ask('state'); if (isOpen() && !busy && !done) { st = Object.assign(s, { saved: st.saved }); draw(); } } catch { /* shown when you save */ } }
  async function loadBoards() {
    const n = ++seq;
    try { const s = await ask('boards'); if (n !== seq || !isOpen()) return; st.boards = s.boards; st.live = s.live; st.saved = s.saved; box.querySelectorAll('.was[data-id]').forEach(was); settle(); if (problem && problem.from === 'boards') problem = null; }
    catch (e) { if (n !== seq || !isOpen()) return; problem = { text: e.message, again: () => { problem = null; drawFoot(); loadBoards(); }, from: 'boards' }; }
    if (!busy && !done) { drawFoot(); if (listOpen) drawList(); }
  }
  /** The board you used last may be renamed or gone. */
  function settle() { if (!st.boards) return; const b = find(st.pick.id); st.pick = b ? { id: b.id, title: b.title, icon: b.icon, color: b.color } : { id: 'unsorted', title: 'Unsorted' }; }
  const shared = () => st.live && st.live.boards || [];
  const theirs = id => !!(st.live && st.live.role === 'guest' && shared().some(b => b.id === id)); // a board you don't own
  const find = id => shared().find(b => b.id === id) || (st.boards || []).find(b => b.id === id);
  const ready = () => st.clips.filter(c => c.url || c.title || c.note).length;
  let editT, edits = new Map();
  function edited(c, k, v) { touched = true; c[k] = v; edits.set(c.id, Object.assign(edits.get(c.id) || {}, { [k]: v })); clearTimeout(editT); editT = setTimeout(flush, 250); drawFoot(); }
  function flush() { clearTimeout(editT); const all = [...edits].map(([id, e]) => ask('edit', Object.assign({ id }, e)).catch(() => {})); edits.clear(); return Promise.all(all); }

  /* ---------- drawing ---------- */
  function draw() {
    if (picking) return drawPicking();
    const n = st.clips.length, pics = st.clips.filter(c => c.kind === 'image' && !spread.has(c.id)), small = pics.length > 1 ? pics : []; menuOpen = false;
    const head = el('div', { cls: 'hd' }, el('img', { src: LOGO, alt: '' }), el('b', {}, n > 1 ? `${n} clips` : 'Ideaspace'),
      n > 1 ? el('button', { cls: 'link', type: 'button', onclick: async () => { edits.clear(); st = Object.assign(st, await ask('clear').catch(() => ({}))); draw(); } }, 'Remove all') : null,
      collabButton(n > 1),
      el('button', { cls: 'ib', type: 'button', 'aria-label': 'Close', title: 'Close (Esc)', onclick: () => close('dismiss') }, icon('close')));
    const list = el('div', { cls: 'list' }, POPUP ? null : el('button', { cls: 'picks', type: 'button', onclick: startPicking }, icon('picture'), 'Pick pictures from this page'),
      small.length ? el('div', { cls: 'tiles', role: 'group', 'aria-label': `${small.length} pictures` }, small.map(tile)) : null, n ? st.clips.filter(c => !small.includes(c)).map(card) : el('p', { cls: 'empty' }, 'Nothing to save. Press the Ideaspace button on a page to clip it.'),
      el('button', { cls: 'link marks', type: 'button', title: 'Choose from your browser’s bookmarks', onclick: () => { ask('bookmarks').catch(() => {}); close(); } }, 'Add bookmarks to a board…'));
    box.replaceChildren(head, list, el('div', { cls: 'ft' }, el('div', { cls: 'base' }))); drawFoot();
    box.querySelectorAll('.title').forEach(fit);
  }
  const fit = t => { t.style.height = 'auto'; t.style.height = Math.min(48, t.scrollHeight + 2) + 'px'; }; // two lines at most
  const day = d => { const t = new Date(d + 'T12:00:00'); return isNaN(t) ? '' : t.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); };
  const drop = async c => { await flush(); try { st = Object.assign(st, await ask('remove', { id: c.id })); } catch { return; } if (!st.clips.length) return close(); draw(); const s = box.querySelector('.save:not(:disabled)'); if (s) s.focus({ preventScroll: true }); };
  /** Several pictures are small tiles; a click opens one as a card, to write a title or a note. */
  const tile = c => el('div', { cls: 'tl' }, el('button', { type: 'button', title: c.title, 'aria-label': `Edit ${c.title || 'picture'}`, onclick: () => { spread.add(c.id); draw(); const t = box.querySelector(`[data-id="${c.id}"] .title`); if (t) t.focus(); } }, el('img', { src: c.img, alt: '', referrerpolicy: 'no-referrer' })),
    el('button', { cls: 'x', type: 'button', 'aria-label': 'Remove this picture', title: 'Remove', onclick: () => drop(c) }, icon('close', 14)));
  /** “Already on …”: you can still save the page again. */
  function was(line) {
    const w = (st.saved || {})[line.dataset.id]; line.hidden = !w; if (!w) return line.replaceChildren();
    line.replaceChildren('Already on ', el('button', { cls: 'link', type: 'button', title: 'Open that board', onclick: () => { ask('openBoard', { id: w.board }).catch(() => {}); close(); } }, w.title));
  }
  function card(c) {
    const had = el('p', { cls: 'was', role: 'status', 'data-id': c.id }); was(had);
    const pic = c.kind === 'page' || c.kind === 'image' ? c.img : '';
    const letter = () => el('i', { 'aria-hidden': 'true' }, (c.site || 'Note')[0].toUpperCase());
    const title = el('textarea', { cls: 'title', rows: 1, maxlength: 300, value: c.title, placeholder: c.kind === 'note' ? 'Title' : c.url && c.kind === 'page' ? c.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 80) : 'Title', 'aria-label': 'Title', oninput: e => { const t = e.target; if (/\n/.test(t.value)) t.value = t.value.replace(/\s*\n\s*/g, ' '); fit(t); edited(c, 'title', t.value); } });
    const note = () => el('textarea', { cls: 'note', maxlength: 50000, value: c.note, placeholder: 'Write a note', 'aria-label': 'Note', oninput: e => edited(c, 'note', e.target.value) });
    const add = el('button', { cls: 'add', type: 'button', onclick: () => { const t = note(); add.replaceWith(t); t.focus(); } }, '+ Add a note');
    const by = [c.author, c.published ? day(c.published) : ''].filter(Boolean).join(' · ');
    return el('article', { cls: 'card', 'data-id': c.id, 'aria-label': c.title || c.site || 'Note' },
      pic ? el('img', { cls: 'strip' + (c.kind === 'image' ? ' whole' : ''), src: pic, alt: '', referrerpolicy: 'no-referrer', onerror: e => e.target.remove(), onload: e => { if (e.target.naturalWidth < 40) e.target.remove(); } }) : null,
      el('div', { cls: 'in' },
        el('div', { cls: 'site' }, c.icon ? el('img', { src: c.icon, alt: '', referrerpolicy: 'no-referrer', onerror: e => e.target.replaceWith(letter()) }) : letter(), el('span', {}, c.site || 'A note')),
        title, c.quote ? el('p', { cls: 'quote' }, c.quote) : c.desc ? el('p', { cls: 'desc' }, c.desc) : null, by ? el('p', { cls: 'by', title: by }, by) : null, had,
        c.long ? el('p', { cls: 'was' }, 'Very long: only the first 200,000 letters are kept.') : null,
        c.note || c.kind === 'note' ? note() : add),
      el('button', { cls: 'x', type: 'button', 'aria-label': 'Remove this clip', title: 'Remove', onclick: () => drop(c) }, icon('close', 14)));
  }
  function drawFoot() {
    const ft = box.querySelector('.ft'); if (!ft) return;
    const had = root.activeElement && root.activeElement.closest('.ft') && !root.activeElement.closest('.pick') ? root.activeElement.className : '';
    const n = ready(), to = theirs(st.pick.id), say = problem ? el('p', { cls: 'say', role: 'alert' }, el('span', {}, problem.text), problem.again ? el('button', { cls: 'link', type: 'button', onclick: problem.again }, 'Retry') : null)
      : st.full ? el('p', { cls: 'say tip', role: 'status' }, 'Ten clips are waiting, the most the tray holds. Save them to add more.') : null;
    const many = n > 1 ? ` ${n}` : '', label = busy ? (to ? 'Sending…' : 'Saving…') : to ? `Suggest${many} to ${st.pick.title}` : `Save${many} to ${st.pick.title}`;
    const main = done
      ? el('div', { cls: 'done', role: 'status' }, icon('tick', 18), el('span', { title: done.text }, done.text), done.id ? el('button', { cls: 'link', type: 'button', onclick: () => { ask('openBoard', { id: done.id }).catch(() => {}); close(); } }, 'Open') : null, done.undo ? el('button', { cls: 'link undo', type: 'button', disabled: busy, title: 'Take these cards back off the board and choose again', onclick: undo }, 'Undo') : null)
      : el('div', { cls: 'go' + (n && !busy ? '' : ' off') }, el('button', { cls: 'save', type: 'button', disabled: !n || busy, title: label, onclick: save }, busy ? null : face(st.pick), el('span', { cls: 'lab' }, label)),
        el('button', { cls: 'more', type: 'button', disabled: busy, 'aria-label': 'Choose a board', title: 'Choose a board', 'aria-haspopup': 'listbox', 'aria-expanded': String(listOpen), onclick: () => showList(!listOpen) }, icon('down')));
    ft.querySelector('.base').replaceChildren(...[say, main].filter(Boolean)); // the list beside it stays as it is, so its search box keeps the focus
    if (had) { const f = ft.querySelector('.' + had.split(' ')[0] + ':not(:disabled)') || ft.querySelector('button:not(:disabled)'); if (f) f.focus({ preventScroll: true }); }
  }

  const safe = v => /^#[0-9a-f]{3,8}$/i.test(v || '') ? v : '';
  /** The chosen board's own icon and colour, so you see where a clip goes. */
  const face = b => el('span', { cls: 'tile', 'aria-hidden': 'true', style: safe(b.color) ? `background:${b.color}` : null }, b.id === 'unsorted' ? icon('inbox', 13) : b.icon || icon('space', 13));

  /* ---------- Collaborate: a door to the live session, which itself runs in an Ideaspace tab ---------- */
  async function loadSession() { let s = null; try { s = await ask('session'); } catch { /* no button state, no harm */ } if (!isOpen() || JSON.stringify(s) === JSON.stringify(sess)) return; sess = s; const b = box.querySelector('.co'); if (b && !menuOpen) { const had = root.activeElement === b, n = collabButton(b.classList.contains('sm')); b.replaceWith(n); if (had) n.focus(); } }
  function collabButton(small) {
    if (!sess) return el('button', { cls: 'co' + (small ? ' sm' : ''), type: 'button', 'aria-label': 'Collaborate', title: 'Work together, live: opens Ideaspace', onclick: collaborate }, icon('people', 15), small ? null : 'Collaborate');
    const who = sess.people.slice().sort((a, b) => a.me - b.me), names = who.map(p => p.me ? 'you' : p.name).join(', ');
    return el('button', { cls: 'co live' + (small ? ' sm' : ''), type: 'button', 'aria-label': `Live session: ${names}`, title: `Live: ${names}`, 'aria-expanded': String(menuOpen), onclick: () => showMenu(!menuOpen) }, el('span', { cls: 'dot' }),
      small ? null : 'Live', small ? null : el('span', { cls: 'fs', 'aria-hidden': 'true' }, who.slice(0, 2).map(p => el('span', { cls: 'f', style: `background:${safe(p.color) || '#3D63C9'}` }, (p.name.trim()[0] || '?').toUpperCase())), who.length > 2 ? el('span', { cls: 'f more-f' }, '+' + (who.length - 2)) : null));
  }
  async function collaborate() { try { await flush(); await ask('collaborate'); if (isOpen()) close(); } catch (e) { problem = { text: e.message }; if (isOpen()) drawFoot(); } }
  function showMenu(on) {
    const was = box.querySelector('.menu'), b = box.querySelector('.co'); if (was) was.remove(); menuOpen = on && !!sess; if (b) b.setAttribute('aria-expanded', String(menuOpen));
    if (!menuOpen) { if (b) b.focus({ preventScroll: true }); return; }
    const others = sess.people.filter(p => !p.me).map(p => p.name), copy = el('span', { cls: 't', style: 'text-align:left' }, 'Copy invite link');
    const m = el('div', { cls: 'menu', role: 'group', 'aria-label': 'Live session' }, el('p', {}, others.length ? `Live with ${others.join(', ')}` : 'Live. Nobody has joined yet.'),
      sess.role === 'host' ? el('button', { cls: 'o', type: 'button', onclick: async () => { try { await toClipboard(await ask('invite')); copy.textContent = 'Copied. Tell them the PIN too.'; } catch (e) { copy.textContent = 'Couldn’t copy. Use Go to session.'; } } }, icon('link'), copy) : null,
      el('button', { cls: 'o', type: 'button', onclick: collaborate }, icon('go'), el('span', { cls: 't', style: 'text-align:left' }, 'Go to session')));
    box.append(m); m.querySelector('button').focus({ preventScroll: true });
  }
  async function toClipboard(text) {
    try { return await navigator.clipboard.writeText(text); } catch { /* the page doesn't allow it (http): the older way */ }
    const t = el('textarea', { style: 'position:absolute;opacity:0;height:1px' }); t.value = text; box.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) throw new Error('copy');
  }

  /* ---------- picking pictures on the page: point, click, and they fly into the panel ---------- */
  let ring = null, hit = null, byKey = false, mouse = null;
  const BLOCK = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'dragstart'];
  function sourceOf(e) {
    let u = e.tagName === 'IMG' ? e.currentSrc || e.src : e.tagName === 'VIDEO' ? e.poster : '';
    if (!u) { const m = /url\("([^"]+)"\)/.exec(getComputedStyle(e).backgroundImage); if (m) u = m[1]; }
    try { u = new URL(u, document.baseURI).href; } catch { return ''; } return u && /^https?:/.test(u) && u !== location.href ? u : '';
  }
  function pictureOf(e) {
    if (e === host) return null; const r = e.getBoundingClientRect(); if (r.width < 60 || r.height < 60) return null;
    if (e.tagName !== 'IMG' && r.width * r.height > innerWidth * innerHeight * .9) return null; // the page's own background
    const src = sourceOf(e); return src ? { e, src, title: String(e.alt || e.getAttribute('aria-label') || '').trim().slice(0, 300) } : null;
  }
  function pictureAt(x, y) {
    let all = document.elementsFromPoint(x, y); if (all[0] === host) return null;
    for (let i = 0; i < 4 && all[0] && all[0].shadowRoot; i++) { const deeper = all[0].shadowRoot.elementsFromPoint(x, y); if (deeper[0] === all[0]) break; all = [...deeper, ...all.slice(1)]; }
    for (const e of all.slice(0, 10)) { const p = pictureOf(e); if (p) return p; } return null;
  }
  const allPictures = () => [...document.querySelectorAll('body *')].slice(0, 5000).map(pictureOf).filter(Boolean);
  const picked = src => st.clips.find(c => c.kind === 'image' && c.img === src);
  function mark2(p) {
    hit = p; if (!p) { if (ring) ring.remove(); ring = null; return; }
    const r = p.e.getBoundingClientRect(), on = !!picked(p.src);
    if (!ring) { ring = el('div', { cls: 'ring' }); root.append(ring); }
    ring.className = 'ring' + (on ? ' on' : ''); ring.style.cssText = `left:${r.left - 3}px;top:${r.top - 3}px;width:${r.width + 6}px;height:${r.height + 6}px`;
    ring.replaceChildren(el('span', {}, icon(on ? 'tick' : 'plus', 18)));
  }
  const move = e => { byKey = false; mouse = [e.clientX, e.clientY]; mark2(e.target === host ? null : pictureAt(...mouse)); };
  const scrolled = () => { if (byKey) mark2(hit); else if (mouse) mark2(pictureAt(...mouse)); };
  const block = e => { // while you pick, a click must not follow a link or press a button of the page
    if (e.target === host) return; e.preventDefault(); e.stopImmediatePropagation();
    if (e.type === 'click' && e.button === 0) { const p = pictureAt(e.clientX, e.clientY); if (p) toggle(p); }
  };
  function pickKeys(e) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], mine = () => { e.preventDefault(); e.stopImmediatePropagation(); return true; };
    if (step) { const all = allPictures(), i = hit ? all.findIndex(p => p.e === hit.e) : -1; if (all.length) { const p = all[i < 0 ? (step > 0 ? 0 : all.length - 1) : (i + step + all.length) % all.length]; byKey = true; p.e.scrollIntoView({ block: 'center' }); mark2(p); } return mine(); }
    if (e.key === 'Enter' && byKey && hit) { toggle(hit); return mine(); }
    return false;
  }
  function startPicking() {
    flush(); picking = true; byKey = false; mouse = null; if (listOpen) showList(false); draw();
    for (const t of BLOCK) addEventListener(t, block, true); addEventListener('pointermove', move, true); addEventListener('scroll', scrolled, { capture: true, passive: true });
    box.querySelector('.ok').focus({ preventScroll: true });
  }
  function endPicking() {
    if (!picking) return; picking = false; mark2(null);
    for (const t of BLOCK) removeEventListener(t, block, true); removeEventListener('pointermove', move, true); removeEventListener('scroll', scrolled, true);
  }
  function stopPicking() { endPicking(); draw(); focusFirst(); }
  function drawPicking() {
    const pics = st.clips.filter(c => c.kind === 'image'), n = pics.length;
    const text = st.full ? 'The tray is full: ten clips.' : n ? `${n} picture${n > 1 ? 's' : ''} picked` : allPictures().length ? 'Click the pictures you want' : 'No pictures found on this page';
    box.replaceChildren(el('div', { cls: 'hd picking' }, n ? el('span', { cls: 'pile', 'aria-hidden': 'true' }, pics.slice(0, 3).map(c => el('img', { src: c.img, alt: '', referrerpolicy: 'no-referrer' }))) : el('img', { src: LOGO, alt: '' }),
      el('b', { role: 'status' }, text), el('button', { cls: 'ok', type: 'button', onclick: stopPicking }, 'Done')));
  }
  let turn = Promise.resolve(); // quick clicks: one after another, so each sees what the last one did
  const toggle = p => { turn = turn.then(() => pickOne(p)); };
  async function pickOne(p) {
    if (!picking) return;
    const was = picked(p.src);
    try {
      if (was) st = Object.assign(st, await ask('remove', { id: was.id }));
      else { touched = true; const page = globalThis.ideaspaceRead(), from = p.e.getBoundingClientRect(); const s = await ask('picture', { page, img: p.src, title: p.title }); if (!isOpen()) return; Object.assign(st, { clips: s.clips, full: s.full }); if (picking && picked(p.src)) fly(p.src, from); }
    } catch (e) { problem = { text: e.message }; return stopPicking(); }
    if (!isOpen()) return; if (!picking) return draw(); // Done was pressed before the answer came
    const f = root.activeElement; draw(); if (f) box.querySelector('.ok').focus({ preventScroll: true }); if (hit) mark2(hit);
  }
  function fly(src, r) {
    if (calm()) return; const to = box.getBoundingClientRect(), i = el('img', { cls: 'fly', src, alt: '', referrerpolicy: 'no-referrer', style: `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px` }); root.append(i);
    const k = 34 / Math.max(r.width, r.height), x = to.left + 28 - (r.left + r.width / 2), y = to.top + 25 - (r.top + r.height / 2);
    i.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${x * .55}px,${y * .55 - 30}px) scale(${(1 + k) / 2.6}) rotate(4deg)`, opacity: .95, offset: .55 }, { transform: `translate(${x}px,${y}px) scale(${k})`, opacity: .5 }], { duration: 420, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = () => { i.remove(); if (isOpen()) box.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' }); };
  }

  /* ---------- the board list, above the button ---------- */
  let query = '', at = 0, rows = [], naming = false;
  function showList(on) {
    listOpen = on; const ft = box.querySelector('.ft'), was = ft.querySelector('.pick'); if (was) was.remove();
    if (!on) { drawFoot(); const m = ft.querySelector('.more'); if (m) m.focus({ preventScroll: true }); return; }
    query = ''; at = -1; naming = false; const top = POPUP ? 0 : 12;
    const input = el('input', { type: 'text', placeholder: 'Search boards', 'aria-label': 'Search boards', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'opts', autocomplete: 'off', spellcheck: 'false', oninput: e => { query = e.target.value; at = query ? 0 : -1; drawList(); }, onkeydown: listKeys });
    ft.append(el('div', { cls: 'pick', style: `max-height:${Math.max(200, Math.min(380, Math.round(ft.getBoundingClientRect().top - top)))}px` }, el('div', { cls: 'q' }, input), el('div', { cls: 'opts', role: 'listbox', id: 'opts', 'aria-label': 'Boards' }), el('div', { cls: 'new' })));
    drawFoot(); drawList(); input.focus({ preventScroll: true });
  }
  function listKeys(e) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && rows.length) { e.preventDefault(); at = (at + step + rows.length) % rows.length; mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (rows[at]) choose(rows[at].b); }
  }
  function mark() { rows.forEach((r, i) => r.el.classList.toggle('at', i === at)); const r = rows[at], i = box.querySelector('.q input'); if (r) { r.el.scrollIntoView({ block: 'nearest' }); i.setAttribute('aria-activedescendant', r.el.id); } else i.removeAttribute('aria-activedescendant'); }
  function drawList() {
    const box2 = box.querySelector('.opts'), foot = box.querySelector('.new'); if (!box2) return;
    rows = []; const out = [], want = query.trim().toLowerCase(), hit = b => !want || b.title.toLowerCase().includes(want);
    const row = (b, o = {}) => {
      const off = o.live && st.live.viewer, on = b.id === st.pick.id && !o.recent;
      const tile = el('span', { cls: 'tile', 'aria-hidden': 'true', style: safe(b.color) ? `background:${b.color};color:#14110F` : null }, b.kind === 'unsorted' ? icon('inbox', 14) : b.kind === 'space' ? icon('space', 14) : b.icon || icon('space', 14));
      const r = el('div', { cls: 'o', role: 'option', id: 'o' + out.length, 'aria-selected': String(b.id === st.pick.id), 'aria-disabled': off ? 'true' : null, title: off ? 'You are a viewer here: you can look, not add.' : b.title, style: b.depth && !want && !o.recent ? `padding-left:${6 + Math.min(b.depth, 4) * 12}px` : null, onpointerdown: e => e.preventDefault(), onclick: () => choose(b) },
        o.live ? el('span', { cls: 'dot', role: 'img', 'aria-label': 'Live now' }) : null, tile, el('span', { cls: 't' }, b.title), o.live ? el('small', {}, off ? 'view only' : st.live.role === 'host' ? 'you' : st.live.host) : null, on ? icon('tick') : null);
      out.push(r); if (!off) rows.push({ b, el: r });
    };
    const head = t => out.push(el('div', { cls: 'gr', role: 'presentation' }, t));
    if (!st.boards) out.push(el('div', { cls: 'none' }, problem ? 'Your boards can’t be shown right now.' : 'Getting your boards…'));
    else {
      const live = shared().filter(hit), taken = new Set(shared().map(b => b.id)), own = st.boards.filter(b => !taken.has(b.id));
      if (live.length) { head('Shared now'); live.forEach(b => row(b, { live: true })); }
      const recent = want ? [] : st.recent.map(id => own.find(b => b.id === id)).filter(Boolean).slice(0, 3);
      if (recent.length) { head('Recent'); recent.forEach(b => row(b, { recent: true })); }
      const all = own.filter(hit); if (all.length && (live.length || recent.length)) head('All boards'); all.forEach(b => row(b));
      if (!live.length && !all.length) out.push(el('div', { cls: 'none' }, 'No board with that name.'));
    }
    box2.replaceChildren(...out);
    if (!naming) foot.replaceChildren(el('button', { cls: 'o', type: 'button', disabled: !st.boards, onclick: () => name(foot) }, el('span', { cls: 'tile', 'aria-hidden': 'true' }, icon('plus', 14)), el('span', { cls: 't', style: 'text-align:left' }, 'New board')));
    mark();
  }
  function name(foot) {
    naming = true; const input = el('input', { type: 'text', maxlength: 200, value: query.trim(), placeholder: 'Board name', 'aria-label': 'Name of the new board' }), go = el('button', { type: 'submit' }, 'Create');
    foot.replaceChildren(el('form', { onsubmit: async e => {
      e.preventDefault(); const title = input.value.trim(); if (!title || go.disabled) return input.focus();
      go.disabled = true; touched = true;
      try { const s = await ask('create', { title, near: theirs(st.pick.id) ? 'unsorted' : st.pick.id }); Object.assign(st, { boards: s.boards, pick: { id: s.made, title } }); problem = null; showList(false); box.querySelector('.save').focus(); }
      catch (err) { problem = { text: err.message }; go.disabled = false; drawFoot(); input.focus(); }
    } }, input, go)); input.focus({ preventScroll: true });
  }
  function choose(b) { if (st.live && st.live.viewer && shared().includes(b)) return; st.pick = { id: b.id, title: b.title, icon: b.icon, color: b.color }; if (!theirs(b.id)) ask('pick', st.pick).catch(() => {}); if (problem && problem.from !== 'boards') problem = null; showList(false); const s = box.querySelector('.save:not(:disabled)'); if (s) s.focus({ preventScroll: true }); }

  /* ---------- saving ---------- */
  let doneTimer;
  async function save() {
    if (busy || done || !ready()) return;
    clearTimeout(doneTimer); busy = true; problem = null; if (listOpen) showList(false); drawFoot(); await flush();
    const to = st.pick, suggest = theirs(to.id), when = opened;
    try {
      const r = await ask('save', { board: to.id, suggest }); busy = false; if (!isOpen()) return;
      if (when !== opened) return void await refresh(); // you clipped something new meanwhile: show what still waits, and stay open
      done = suggest ? { text: `Sent to ${r.host || 'the owner'}` } : { text: `Saved to ${r.title}`, id: to.id, undo: true }; putAway();
      const o = box.querySelector('.done .link'); if (o) o.focus({ preventScroll: true });
      const leave = () => { doneTimer = setTimeout(() => { const d = box && box.querySelector('.done'); if (d && d.matches(':hover')) leave(); else close(); }, 4000); }; leave(); // long enough to reach Undo
    } catch (e) { busy = false; if (!isOpen()) return; problem = { text: e.message, again: save }; drawFoot(); }
  }

  /** Saved: the cards shrink into the board's button, the panel becomes one line, and the tick draws itself. */
  function putAway() {
    const list = box.querySelector('.list'), h = list.offsetHeight; st.clips = []; spread.clear(); st.full = false;
    if (calm()) { list.remove(); return drawFoot(); }
    list.style.cssText = 'overflow:hidden;flex:none;padding:0;pointer-events:none'; list.inert = true;
    list.animate([{ height: h + 'px', opacity: 1, transform: 'none' }, { height: '0px', opacity: 0, transform: 'translateY(30px) scale(.35)' }], { duration: 260, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).onfinish = () => list.remove();
    drawFoot(); const p = box.querySelector('.done svg path'); if (!p) return; const len = p.getTotalLength(); p.style.strokeDasharray = len; p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 280, delay: 160, fill: 'backwards', easing: 'ease-out' });
  }
  /** Saved to the wrong board: the clips come back, with the board list open. */
  async function undo() {
    if (busy || !done) return; clearTimeout(doneTimer); busy = true; problem = null; drawFoot();
    try { const s = await ask('undo'); busy = false; if (!isOpen()) return; done = null; touched = true; st = s; draw(); showList(true); }
    catch (e) { busy = false; if (!isOpen()) return; problem = { text: e.message }; drawFoot(); }
  }

  const LOGO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="116" fill="#F15A24"/><g fill="#fff"><rect x="76" y="100" width="160" height="128" rx="26"/><rect x="276" y="100" width="160" height="128" rx="26"/><rect x="76" y="284" width="160" height="128" rx="26"/></g><g stroke="#fff" stroke-width="28" stroke-linecap="round"><path d="M236 164h40M156 228v56"/></g><path d="M356 262Q356 348 442 348 356 348 356 434 356 348 270 348 356 348 356 262Z" fill="#FFE9A8"/></svg>');
  const api = { open, close: () => close('dismiss'), isOpen };
  if (globalThis.__clipperTest) globalThis.__clipperTest(() => root); // tests only: the shadow tree is closed
  return api;
})();
