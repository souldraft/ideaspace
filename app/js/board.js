// Ideaspace — the board: render, zoom, spaces, lines, selection, actions, dragging. Loaded as a classic script, in order, by index.html (all files share one global scope).
/* =====================================================================
   BOARD APP
   ===================================================================== */
let cur = 'home', curSpace = 'home', selected = null, selConn = null, zoom = 1, mode = null;
const canvas = () => $('#canvas');
/* #132: a scroll can't go below 0, so a board whose cards sit in the top left corner had no room there to be centred. Fit
   and Zoom to selection may give the view that room (CAM_PAD, in screen pixels, never more than they need); cards keep
   their places. So the view is read with camXY and set with camTo (0,0 = the board's own corner), not from the raw scroll. */
let CAM_PAD = { x: 0, y: 0 };
const camXY = (w = $('#wrap')) => ({ x: w.scrollLeft - CAM_PAD.x, y: w.scrollTop - CAM_PAD.y });
function camPad(x = 0, y = 0) {
  x = Math.max(0, Math.ceil(x)); y = Math.max(0, Math.ceil(y)); if (x === CAM_PAD.x && y === CAM_PAD.y) return;
  CAM_PAD = { x, y }; const z = $('#sizer'), cv = canvas(); z.style.marginLeft = x ? x + 'px' : ''; z.style.marginTop = y ? y + 'px' : '';
  if (!cv) return;
  cv.style.setProperty('--cam-x', x * 5 + 'px'); cv.style.setProperty('--cam-y', y * 5 + 'px'); // in board units, enough at the smallest zoom (0.2)
  cv.classList.toggle('campad', !!(x || y)); // that room is the board too: its texture, and a click there is a click on the canvas
}
function camTo(x, y, w = $('#wrap')) { w.scrollLeft = x + CAM_PAD.x; w.scrollTop = y + CAM_PAD.y; }
/** Like camTo, but with the room it takes to really get there. */
function camToRoom(x, y) { camPad(-x, -y); camTo(x, y); }

function route(keepView) {
  const sh = location.hash.match(/^#share=([\w-]+)/);
  if (sh) { history.replaceState(null, '', location.pathname + location.search); setTimeout(() => receiveShare(sh[1]), 300); }
  const cm = location.hash.match(/[&#]c=([\w-]+)/);
  if (cm && keepView !== true && S.cards[cm[1]]) setTimeout(() => { goToRect(rectOf(cm[1]), 260, 1); select(cm[1]); }, 60);
  const m = location.hash.match(/b=([\w-]+)/);
  let id = m ? m[1] : firstSpace();
  if (!isRoot(id) && !(S.cards[id] && S.cards[id].type === 'board' && alive(S.cards[id]))) id = firstSpace();
  const changed = id !== cur, prev = cur, w = $('#wrap');
  if (changed && camGlide) camGlide.stop(null);
  if (changed) stopWheelZoom();
  // #73: going into a board inside this one zooms out of its card; going back up zooms down into the card again, and
  // the board you return to is where you left it (scroll is remembered per board for this visit)
  let pp = []; try { if (prev && (isRoot(prev) || (S.cards[prev] && alive(S.cards[prev])))) pp = path(prev); } catch (e) { pp = []; }
  const pi = path(id);
  const down = changed && pp.length && pi.indexOf(prev) >= 0, up = changed && pp.length && pp.indexOf(id) >= 0;
  const via = down ? pi[pi.indexOf(prev) + 1] : up ? pp[pp.indexOf(id) + 1] : null; // the board card between the two
  const from = down ? cardScreenRect(via) : null;
  if (changed && prev) { BOARD_VIEWS.set(prev, { ...camXY(w), pad: CAM_PAD }); }
  cur = id; if (id !== 'unsorted') curSpace = path(id)[0];
  selected = null; selConn = null; render();
  if (!keepView || changed) { const v = up && BOARD_VIEWS.get(id); if (v) { camPad(v.pad.x, v.pad.y); camTo(v.x, v.y); queueSync(); } else { camPad(); w.scrollTo(0, 0); } }
  if (changed) { boardZoom(down ? 'in' : up ? 'out' : null, from, via); noteRecent(cur); if (started) checkBackupNag(); }
}
/** #150: the boards changed from outside (another tab, the Save popup): draw them again, and keep the card you had chosen. */
function routeKeep() { const was = selected; route(true); if (was && S.cards[was] && S.cards[was].board === cur && alive(S.cards[was])) select(was); }
const BOARD_VIEWS = new Map(); // board id → its scroll when you went into a board inside it
function cardScreenRect(id) {
  const cv = canvas(), el = id && cv && cv.querySelector(`.card[data-id="${id}"]`); if (!el) return null; // #91: no board on screen (an error page): no rect
  const r = el.getBoundingClientRect(), W = $('#wrap').getBoundingClientRect();
  return r.width > 4 && r.right > W.left && r.left < W.right && r.bottom > W.top && r.top < W.bottom ? r : null; // only a card you can see
}
/* #73: opening a board grows its card to fill the work area (--dur-5); Back shrinks the work area into the card again.
   Built from plain transforms on #wrap and on the card (no view transition: during one, Chrome sends clicks to the
   page root, the reason #67 dropped it; see decision 004). Reduced motion, or a card that isn't on screen: a plain
   crossfade in --dur-3. Nothing waits for it, so clicks and keys work at once. */
function boardZoom(kind, rect, via) {
  const w = $('#wrap'); if (!w || !w.animate) return;
  const fade = () => w.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur(3), easing: 'ease-out' });
  if (typeof motionOK !== 'function' || !motionOK() || !kind) return kind ? fade() : null;
  const W = w.getBoundingClientRect(), ease = getComputedStyle(document.documentElement).getPropertyValue('--ease-in-out').trim() || 'ease-in-out';
  if (kind === 'in') {
    if (!rect) return fade();
    const sx = rect.width / W.width, sy = rect.height / W.height;
    w.animate([{ transformOrigin: '0 0', transform: `translate(${rect.left - W.left}px, ${rect.top - W.top}px) scale(${sx}, ${sy})`, opacity: 0, offset: 0 },
      { opacity: 1, offset: .35 }, { transformOrigin: '0 0', transform: 'none', opacity: 1, offset: 1 }], { duration: dur(5), easing: ease });
    return;
  }
  const r = cardScreenRect(via), el = r && canvas().querySelector(`.card[data-id="${via}"]`); if (!el) return fade();
  const sx = W.width / r.width, sy = W.height / r.height;
  el.animate([{ transformOrigin: '0 0', transform: `translate(${(W.left - r.left) / zoom}px, ${(W.top - r.top) / zoom}px) scale(${sx}, ${sy})`, opacity: .15, zIndex: 9999 },
    { transformOrigin: '0 0', transform: 'none', opacity: 1, zIndex: 9999 }], { duration: dur(5), easing: ease });
  canvas().animate([{ opacity: .35 }, { opacity: 1 }], { duration: dur(5), easing: 'ease-out' });
}
function openBoard(id) {
  if (typeof closeBoards === 'function') closeBoards(); // #187
  const want = id === firstSpace() ? '' : 'b=' + id;
  if (location.hash.replace(/^#/, '') === want) route(); else location.hash = want;
}

function render() {
  setTimeout(autoPreviews, 300);
  renderCrumbs(); renderSpaces();
  const cv = canvas(); cv.innerHTML = ''; cv.style.setProperty('--iz', String(1 / zoom));
  const kids = children(cur).sort((a, b) => (a.z || 0) - (b.z || 0));
  virt = kids.length >= VIRT_MIN; virtKids = virt ? new Set(kids.map(c => c.id)) : null; lastSync = null;
  const vr = virt ? viewRect() : null, want = c => !virt || meets(modelRect(c), vr) || keepOnPage(c.id);
  kids.filter(c => c.type === 'frame').sort((a, b) => (a.kind === 'group') - (b.kind === 'group')).forEach(c => cv.append(cardEl(c))); // frames sit underneath everything (always on the page)
  cv.append(sv('svg', { class: 'links' }));
  kids.filter(c => c.type !== 'frame').forEach(c => { maxZ = Math.max(maxZ, c.z || 0); if (want(c)) cv.append(cardEl(c)); });
  if (!kids.length) cv.append(h('div', { class: 'hint' }, // #65: a small drawing, one sentence, one action
    emptyArt(cur === 'unsorted' ? 'search' : 'board'),
    h('h2', {}, cur === 'unsorted' ? 'Nothing unsorted' : 'This board is empty'),
    h('p', {}, cur === 'unsorted' ? 'Things you save with the browser extension or the 📌 Ideaspace button, without choosing a board, land here.' : 'Double-click anywhere for a note, or drag a tool from the left.'),
    cur === 'unsorted' ? null : h('button', { class: 'btn pri hintadd', type: 'button', onclick: () => { const nb = document.querySelector('#tools .tool[aria-label="Note"]'); if (nb) nb.click(); } }, 'Add your first card')));
  growAll(cv);
  applyCanvasBg(); sizeCanvas(); updUndo(); applyMsel(); refreshSlides(); applyTagFilter(); renderStyle();
  renderFileChip();
  { const n = children('unsorted').length, u = $('#unsortedBtn'); $('#unsortedN').textContent = n; const t = `Unsorted: ${n} ${n === 1 ? 'thing' : 'things'} you saved without choosing a board`; u.title = t; u.setAttribute('aria-label', t); } // #57: the status pill's right part
  boardTitleBar();
  if (typeof drawBoards === 'function' && boardsOn) drawBoards(); // #187: an undo, a deleted board
}
function boardTitleBar() { document.title = (cur === curSpace && S.spaces.length < 2 ? '' : boardTitle(cur) + ' · ') + 'Ideaspace'; }
/* #161: coming back from Map, Outline, Page or Slides, a board nothing changed on is still on the page: it is not built again.
   What a board shows comes from S, so S is compared as text (pictures by their length and end). */
let boardWas = null;
function boardNow() {
  const w = $('#wrap'), pic = (k, v) => typeof v === 'string' && v.length > 2000 && v.startsWith('data:') ? v.length + v.slice(-80) : v;
  return JSON.stringify([cur, zoom, w.clientWidth, w.clientHeight, new Date().toDateString(), document.body.className.includes('dark'), S, typeof BACKLINKS === 'undefined' ? 0 : [...BACKLINKS]], pic);
}
function leaveBoard() { boardWas = null; if (Object.keys(S.cards).length < 3000) { const cv = canvas(); boardWas = { S, first: cv.firstElementChild, now: boardNow() }; } }
function backToBoard() {
  const was = boardWas; boardWas = null;
  if (!was || was.S !== S || !was.first || was.first !== canvas().firstElementChild || was.now !== boardNow()) return render();
  setTimeout(autoPreviews, 300); renderCrumbs(); renderSpaces(); updUndo(); refreshSlides(); renderStyle(); renderFileChip(); queueOverlays(); boardTitleBar();
}
let crumbPath = [];
function renderCrumbs() {
  const nav = $('#crumbs'); nav.innerHTML = '';
  const was = crumbPath; crumbPath = path(cur);
  const grew = crumbPath.length > was.length && was.every((id, i) => crumbPath[i] === id); // #73: a new last crumb slides in from the right
  path(cur).forEach((id, i, arr) => {
    if (i) nav.append(h('span', { class: 'sep' }, '›'));
    const last = i === arr.length - 1;
    nav.append(h('span', { class: 'crumb' + (last ? ' cur' : ''), dataset: { id }, onclick: () => !last && openBoard(id) }, boardTitle(id)));
  });
  nav.hidden = path(cur).length < 2; // at the top of a space the tab already shows its name
  if (grew && was.length && typeof motionOK === 'function' && motionOK()) { const last = nav.querySelector('.crumb.cur'), sep = last && last.previousElementSibling;
    [sep, last].forEach(e => e && e.animate && e.animate([{ opacity: 0, transform: 'translateX(14px)' }, { opacity: 1, transform: 'none' }], { duration: dur(3), easing: 'cubic-bezier(.2,.8,.2,1)' })); }
}
function sizeCanvas(zoomOnly) { // zoomOnly: the lines are inside the zoomed layer, so they don't need drawing again
  const wrap = $('#wrap'), cv = canvas();
  let mx = 0, my = 0;
  boardRects().forEach(({ r }) => { mx = Math.max(mx, r.x + r.w); my = Math.max(my, r.y + r.h); });
  // #23: always a full view of empty room past the last card, so Space + drag and middle-drag can move the board
  // even when it holds only a few cards (it used to stop 400 px past them, often less than the window).
  const vw = wrap.clientWidth / zoom, vh = wrap.clientHeight / zoom;
  const w = Math.max(vw, mx + Math.max(400, vw)), hh = Math.max(vh, my + Math.max(400, vh));
  cv.style.width = w + 'px'; cv.style.height = hh + 'px';
  cv.style.transform = zoom === 1 ? '' : `scale(${zoom})`;
  // card controls (bar, "+", handles) live in the zoomed canvas but undo the zoom, so they keep their pixel size
  if (!izHold) { setIz(cv); cv.classList.toggle('zlow', zoom < 0.4); }
  queueOverlays();
  const sz = $('#sizer'); sz.style.width = w * zoom + 'px'; sz.style.height = hh * zoom + 'px';
  const zl = $('#zlabel'); if (zl) zl.textContent = Math.round(zoom * 100) + '%';
  if (!zoomOnly) drawConns();
  cancelAnimationFrame(mmRaf); mmRaf = requestAnimationFrame(drawMinimap);
}
/* #126, #161: --iz (1 / zoom) keeps a card's own controls the same size. Everything on the canvas inherits it, so changing it
   there restyles every card (190 ms with 100 cards). So it is set there only when the board is drawn; after that each
   thing that shows it carries its own: selected, pointed-at and dropped-on cards, a line's toolbar and its bends. */
/* While the view moves, #canvas is one cached picture. Soft shadows are the slow part of drawing it (a frame of 50–130 ms on
   500 cards, 17–33 without), so on a board with many cards on the page they rest until it stops. */
const CAM_FLAT = 50;
function camMoves(cv) { cv.style.willChange = 'transform'; cv.classList.toggle('cammove', cv.childElementCount > CAM_FLAT); }
function camRest(cv) { cv.style.willChange = ''; cv.classList.remove('cammove'); }
/* #128: while the board scrolls it is one finished picture that slides; without this Chrome paints every card again in
   every frame. Only while it moves: at rest the text is drawn sharp at its own size. Its own class, so it never undoes a zoom's. */
let panRest = 0;
function panMoves() { const cv = canvas(); if (!panRest) cv.classList.add('panmove'); clearTimeout(panRest); panRest = setTimeout(() => { panRest = 0; cv.classList.remove('panmove'); }, 250); }
let izHold = false; // a glide is only finding out where it ends
function izOn(el) { const v = String(1 / zoom); if (el && el.style.getPropertyValue('--iz') !== v) el.style.setProperty('--iz', v); return el; }
function setIz(cv) {
  if (!cv.style.getPropertyValue('--iz')) cv.style.setProperty('--iz', String(1 / zoom));
  cv.querySelectorAll('.card.sel,.card.msel,.card:hover,.card.drop,.ctb.free,.cbend').forEach(izOn);
}
document.addEventListener('pointerover', e => { const el = e.target.closest && e.target.closest('#canvas .card'); if (el) izOn(el); }, { capture: true, passive: true });
/* --- zoom --- */
const ZOOM_MAX = 3;
/*
 * Controls that follow a card on screen. The bar, "+", grip and handles are children of the card (so they move with it
 * on every frame of a drag, pan or zoom) and are counter-scaled by --iz in CSS (so they stay the same size). Once per
 * animation frame this only reads the selected card's rectangle and writes: the bar's side (above / below), its
 * sideways nudge so it is never clipped, the style panel's place, and popovers anchored on the board (re-placed, or
 * closed when their card has left the view).
 */
let ovRaf = 0;
function queueOverlays() { if (!ovRaf) ovRaf = requestAnimationFrame(syncOverlays); }
function syncOverlays() {
  ovRaf = 0; if (typeof syncCardRail === 'function') syncCardRail(); // #172
  const wrap = $('#wrap'); if (!wrap) return;
  const view = wrap.getBoundingClientRect(), cv = canvas();
  const el = selected && cv && cv.querySelector(`.card[data-id="${CSS.escape(selected)}"]`), tb = el && el.querySelector(':scope > .ctb');
  const out = r => r.bottom < view.top || r.top > view.bottom || r.right < view.left || r.left > view.right;
  if (el && tb) {
    const r = el.getBoundingClientRect(), bh = tb.offsetHeight, bw = tb.offsetWidth, gap = 8;
    let dx = 0; if (r.left < view.left + gap) dx = view.left + gap - r.left; if (r.left + dx + bw > view.right - gap) dx = Math.max(view.left + gap - r.left, view.right - gap - bw - r.left);
    // #110: above the card if that's in view and covers no other card; else below; else the side that covers less
    // (with a solid bar). Never over the selected card itself. The bar is part of the card, so it pans with it.
    const upGap = el.classList.contains('frame') ? 42 : 16, x1 = r.left + dx, x2 = x1 + bw;
    const sides = [{ below: false, top: r.top - upGap - bh, bottom: r.top - upGap }, { below: true, top: r.bottom + 10, bottom: r.bottom + 10 + bh }];
    const others = [...cv.querySelectorAll(':scope > .card:not(.frame)')].filter(o => o !== el).concat($('#minimap') || []).map(o => o.getBoundingClientRect()).filter(o => o.width && !out(o)); // #50: nor under the minimap
    for (const sd of sides) { sd.inView = sd.top >= view.top + 4 && sd.bottom <= view.bottom - 4;
      sd.cover = others.reduce((a, o) => a + Math.max(0, Math.min(x2, o.right) - Math.max(x1, o.left)) * Math.max(0, Math.min(sd.bottom, o.bottom) - Math.max(sd.top, o.top)), 0); }
    // neither side fits (a big card at high zoom): the side with more room, slid inward so the bar stays on screen
    const roomUp = r.top - view.top, roomDown = view.bottom - r.bottom;
    const pick = sides.find(sd => sd.inView && !sd.cover) || sides.filter(sd => sd.inView).sort((a, b) => a.cover - b.cover)[0] || sides[roomUp >= roomDown ? 0 : 1];
    const below = pick.below;
    let dy = 0; if (!pick.inView) dy = pick.below ? Math.min(0, view.bottom - 4 - pick.bottom) : Math.max(0, view.top + 4 - pick.top);
    tb.style.setProperty('--ctby', (dy / zoom).toFixed(1) + 'px');
    el.classList.toggle('ctb-cover', pick.cover > 0);
    el.classList.toggle('ctb-below', below);
    tb.style.setProperty('--ctbx', (dx / zoom).toFixed(1) + 'px');
  }
  const sp = $('#stylePanel');
  if (sp && el) { const r = el.getBoundingClientRect(); sp.classList.toggle('offview', out(r)); if (typeof placeStylePanel === 'function') placeStylePanel(); }
  for (const pop of document.querySelectorAll('.pop')) {
    const a = pop._anchor; if (!a || !cv || !cv.contains(a) || pop.classList.contains('sheetpop')) continue; // #103: a sheet stays put
    if (!a.isConnected) { pop.remove(); continue; }
    const host = a.closest('.card') || a; if (out(host.getBoundingClientRect())) { pop.remove(); continue; } // its card has left the view
    const r = a.getBoundingClientRect();
    if (typeof placePop === 'function') placePop(pop, r, pop._side || 'below', { alignRight: true });
  }
}
let camGlide = null; // #70: the glide now playing, if any
function setZoom(z, cx, cy) {
  if (camGlide) camGlide.stop(null); // a direct zoom wins over a glide still playing (#70)
  stopWheelZoom();
  const w = $('#wrap'), r = w.getBoundingClientRect();
  if (cx == null) { cx = r.left + w.clientWidth / 2; cy = r.top + w.clientHeight / 2; }
  const at = camXY(w), px = (at.x + cx - r.left) / zoom, py = (at.y + cy - r.top) / zoom;
  zoom = Math.min(ZOOM_MAX, Math.max(0.2, Math.round(z * 100) / 100));
  sizeCanvas(true);
  camTo(px * zoom - (cx - r.left), py * zoom - (cy - r.top), w);
  queueSync();
}
/* #126: Ctrl+wheel and trackpad pinch ease to the new zoom (140 ms) around the pointer instead of stepping. Every tick
   aims from where the last one was heading; the point under the pointer stays under it. While it moves, only #canvas's
   transform changes (one cached picture of the board, like the glide); the real size and scroll are set once, when it
   rests, or at once when you press the mouse or a key. Reduced motion: no easing. */
let wheelZ = null;
function stopWheelZoom() { // the real zoom and scroll take the view as it is now
  const g = wheelZ; if (!g) return; wheelZ = null; cancelAnimationFrame(g.raf); clearTimeout(g.rest);
  ['pointerdown', 'keydown'].forEach(k => removeEventListener(k, stopWheelZoom, true));
  if (g.a) g.a.cancel(); camRest(g.cv); if (g.cv !== canvas() || !g.cv.isConnected) return;
  sizeCanvas(true); camTo(g.x, g.y, g.w); queueSync();
}
function wheelZoom(k, cx, cy) {
  const to = Math.min(ZOOM_MAX, Math.max(0.2, (wheelZ ? wheelZ.to : zoom) * k));
  if (typeof motionOK !== 'function' || !motionOK()) return setZoom(to, cx, cy);
  if (camGlide) camGlide.stop(true);
  const w = $('#wrap');
  if (!wheelZ) {
    let mx = 0, my = 0; boardRects().forEach(({ r }) => { mx = Math.max(mx, r.x + r.w); my = Math.max(my, r.y + r.h); });
    const { x, y } = camXY(w), cv = canvas(); camMoves(cv);
    wheelZ = { w, cv, mx, my, x, y, x0: x, y0: y, cw: w.clientWidth, ch: w.clientHeight, box: w.getBoundingClientRect(), raf: 0 };
    ['pointerdown', 'keydown'].forEach(k => addEventListener(k, stopWheelZoom, { capture: true, passive: true }));
  }
  const g = wheelZ, dx = cx - g.box.left, dy = cy - g.box.top, from = zoom, t0 = performance.now(), px = (g.x + dx) / zoom, py = (g.y + dy) / zoom;
  const keep = (v, size, view, z, pad) => Math.max(-pad, Math.min(v, Math.max(0, size * z + Math.max(400 * z, view) - view))); // where the scroll can go (the room sizeCanvas gives)
  const z1 = Math.round(to * 100) / 100, x0 = g.x, y0 = g.y, x1 = keep(px * z1 - dx, g.mx, g.cw, z1, CAM_PAD.x), y1 = keep(py * z1 - dy, g.my, g.ch, z1, CAM_PAD.y);
  const at = (x, y, z) => ({ transform: `translate(${g.x0 - x}px, ${g.y0 - y}px) scale(${z})` }), old = g.a;
  g.to = to; cancelAnimationFrame(g.raf); clearTimeout(g.rest);
  g.a = g.cv.animate([at(x0, y0, from), at(x1, y1, z1)], { duration: 140, easing: 'cubic-bezier(.33,1,.68,1)', fill: 'forwards' }); if (old) old.cancel(); // the browser moves the picture by itself
  const step = now => { // follows along, for whatever reads the zoom meanwhile
    if (wheelZ !== g) return;
    const t = Math.min(1, Math.max(0, (now - t0) / 140)), e = 1 - Math.pow(1 - t, 3);
    zoom = from + (z1 - from) * e; g.x = x0 + (x1 - x0) * e; g.y = y0 + (y1 - y0) * e;
    if (t === 1) { zoom = z1; g.x = x1; g.y = y1; g.rest = setTimeout(stopWheelZoom, 200); } // the costly real resize waits until the wheel has rested
    const zl = $('#zlabel'); if (zl) zl.textContent = Math.round(zoom * 100) + '%';
    if (selected) { setIz(g.cv); queueSync(); }
    if (t < 1) g.raf = requestAnimationFrame(step);
  };
  g.raf = requestAnimationFrame(step);
}
/* #70: the camera glides (--dur-5, --ease-in-out) for the zoom buttons, Fit, search hits, the minimap click and
   "show this card". change() is run once to learn where the view ends, then the old view is put back; #canvas gets one
   transform that plays from the old view to the new one, and only at the end are the real zoom and scroll set (one
   redraw, the same as the old jump). Any wheel, pointerdown or key stops it where it is: the real zoom and scroll take
   that in-between view; with land (#90: a new card you may already be typing in) a key jumps to the end instead. Reduced motion: no glide. Zoom and pan are never shared in a live session (#52), so this is local. */
function glideView(change, land) {
  const w = $('#wrap'), cv = canvas();
  if (camGlide) camGlide.stop(true);
  stopWheelZoom();
  if (!cv || typeof motionOK !== 'function' || !motionOK() || !cv.animate) return change();
  const z0 = zoom, { x: x0, y: y0 } = camXY(w), pad0 = CAM_PAD, qs = window.queueSync;
  window.queueSync = () => {}; izHold = true; try { change(); } finally { window.queueSync = qs; izHold = false; }
  const z1 = zoom, { x: x1, y: y1 } = camXY(w), pad1 = CAM_PAD;
  const setView = (z, x, y, pad) => { zoom = z; camPad(pad.x, pad.y); sizeCanvas(true); camTo(x, y, w); };
  if (Math.abs(z1 - z0) < 0.001 && Math.abs(x1 - x0) < 1 && Math.abs(y1 - y0) < 1) return queueSync();
  izHold = true; try { setView(z0, x0, y0, pad0); } finally { izHold = false; } // back to the start; the glide shows the way, the real change comes at the end
  camMoves(cv); // the glide scales one cached picture of the board
  const a = cv.animate([{ transform: `translate(0px, 0px) scale(${z0})` }, { transform: `translate(${x0 - x1}px, ${y0 - y1}px) scale(${z1})` }],
    { duration: dur(5), easing: getComputedStyle(document.documentElement).getPropertyValue('--ease-in-out').trim() || 'ease-in-out' });
  const g = camGlide = { a, z1, stop(keep) {
    if (camGlide !== g) return; camGlide = null; ['wheel', 'pointerdown', 'keydown'].forEach(k => removeEventListener(k, cancel, true));
    if (keep === null) { a.cancel(); camRest(cv); return; } // dropped: something else sets the view
    if (keep) { const m = new DOMMatrixReadOnly(getComputedStyle(cv).transform); a.cancel(); camRest(cv); const x = x0 - m.e, y = y0 - m.f; setView(Math.round(m.a * 1e4) / 1e4, x, y, { x: Math.max(pad0.x, pad1.x, -x), y: Math.max(pad0.y, pad1.y, -y) }); } // stay where the glide is now (#158: Firefox reads 0.84 back as 0.83999997)
    else { a.cancel(); camRest(cv); setView(z1, x1, y1, pad1); if (z1 !== z0) sizeCanvas(); }
    queueSync();
  } };
  const cancel = e => { if (e && e.type === 'pointerdown' && e.target.closest && e.target.closest('#zoomIn, #zoomOut, #zoomPct, #zoomFit')) return; g.stop(!(land && e.type === 'keydown')); }; // quick repeated zoom clicks add up
  ['wheel', 'pointerdown', 'keydown'].forEach(k => addEventListener(k, cancel, { capture: true, passive: true }));
  a.finished.then(() => g.stop(false), () => {});
}
const glideZoom = z => glideView(() => setZoom(z));
const glideZoomBy = k => { const base = camGlide ? camGlide.z1 : zoom; glideView(() => setZoom(base * k)); }; // from where a running glide is heading
function zoomFit() { return glideView(zoomFitNow); }
function zoomFitNow() {
  const b = contentBounds(), w = $('#wrap'); if (!b) return setZoom(1);
  zoom = Math.min(1.2, Math.max(0.2, Math.min(w.clientWidth / (b.w + 80), (w.clientHeight - 60) / (b.h + 120))));
  sizeCanvas();
  camToRoom((b.x + b.w / 2) * zoom - w.clientWidth / 2, (b.y + b.h / 2) * zoom - w.clientHeight / 2 + 20);
}
/* #52: the view glides until the selected cards fill the part of the board that no bar covers (200% at most). */
const zoomSelIds = () => (msel.size ? [...msel] : selected ? [selected] : []).filter(id => S.cards[id] && alive(S.cards[id]));
function zoomSelection() { const ids = zoomSelIds(); if (!ids.length) return toast('Select a card first.'); return glideView(() => zoomSelectionNow(ids)); }
function zoomSelectionNow(ids) {
  const b = rectOfIds(ids), w = $('#wrap'), v = w.getBoundingClientRect(); if (!b) return;
  const box = s => { const e = $(s), r = e && e.getBoundingClientRect(); return r && r.width && getComputedStyle(e).visibility !== 'hidden' ? r : null; };
  const rail = box('#tools'), tabs = box('.tbcenter'), pill = box('#zoompill'), map = box('#minimap');
  const l = v.left + (rail && rail.height > rail.width ? Math.max(0, rail.right - v.left) : 0) + 24, t = Math.max(v.top, tabs ? tabs.bottom : 0) + 64; // room above for the card's bar
  const r = v.left + w.clientWidth - 24, d = (pill ? Math.min(pill.top, v.bottom) : v.bottom) - 24;
  const fit = (r, d) => { // that part of the screen, and where the cards land in it
    const z = Math.max(0.2, Math.floor(Math.min(2, (r - l) / b.w, (d - t) / b.h) * 100) / 100); return { z, x: (l + r - b.w * z) / 2, y: (t + d - b.h * z) / 2 }; };
  let to = fit(r, d);
  if (map && to.x + b.w * to.z > map.left - 16 && to.y + b.h * to.z > map.top - 16) { const a = fit(map.left - 24, d), c = fit(r, map.top - 24); to = a.z >= c.z ? a : c; } // beside the minimap, or above it
  zoom = to.z; sizeCanvas();
  camToRoom(b.x * zoom - (to.x - v.left), b.y * zoom - (to.y - v.top));
}
/* #52: the percentage opens this menu. */
let ZOOM_POP = null, ZOOM_HINT = null;
function zoomMenuClose(focus) {
  if (!ZOOM_POP) return; const p = ZOOM_POP; ZOOM_POP = null; p.remove();
  const b = $('#zoomPct'); b.setAttribute('aria-expanded', 'false'); if (focus) b.focus({ preventScroll: true });
}
function zoomMenu() {
  if (ZOOM_POP && ZOOM_POP.isConnected && !ZOOM_POP.classList.contains('closing')) return zoomMenuClose();
  zoomHintClose();
  const btn = $('#zoomPct'), t0 = performance.now(), none = !zoomSelIds().length, small = matchMedia('(max-width: 720px)').matches; // small: no minimap there
  const item = (label, key, fn, props) => h('button', Object.assign({ type: 'button', class: 'mitem', role: 'menuitem', onclick: () => { zoomMenuClose(true); fn(); } }, props), h('span', {}, label), key ? h('kbd', {}, key) : null);
  const pop = ZOOM_POP = popover(btn, h('div', { class: 'menu zoommenu', role: 'menu', 'aria-label': 'Zoom' },
    item('50%', '', () => glideZoom(.5)), item('100%', 'Z R', () => glideZoom(1)), item('150%', '', () => glideZoom(1.5)), item('200%', '', () => glideZoom(2)), h('hr'),
    item('Fit everything', 'Z E', zoomFit), item('Zoom to selection', 'Z S', zoomSelection, none ? { 'aria-disabled': 'true', title: 'Select a card first' } : {}),
    small ? null : h('hr'), small ? null : item('Show minimap', '', () => toggleMinimap(), { role: 'menuitemcheckbox', class: 'mitem' + (mmOn ? ' on' : ''), 'aria-checked': String(mmOn) })));
  btn.setAttribute('aria-expanded', 'true');
  const close = pop.remove; pop.remove = () => { if (ZOOM_POP === pop) { ZOOM_POP = null; btn.setAttribute('aria-expanded', 'false'); } close(); }; // also closed by a click outside
  pop.addEventListener('click', e => { // a double tap on a phone: the sheet has just opened over the percentage
    const r = btn.getBoundingClientRect(); if (!e.detail || performance.now() - t0 > 350 || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    e.stopPropagation(); zoomMenuClose(true); glideZoom(1);
  }, true);
  const list = [...pop.querySelectorAll('button:not([aria-disabled])')];
  pop.addEventListener('keydown', e => {
    const i = list.indexOf(document.activeElement), to = { ArrowDown: (i + 1) % list.length, ArrowUp: (i - 1 + list.length) % list.length, Home: 0, End: list.length - 1 }[e.key];
    if (to != null) { e.preventDefault(); e.stopPropagation(); list[to].focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); zoomMenuClose(true); }
    else if (e.key === 'Tab') { e.stopPropagation(); zoomMenuClose(true); } // on to the next button; not "add a connected idea"
    else if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); // the button's own click; not "type in the selected card"
  });
  list[0].focus({ preventScroll: true });
}
/* #52: Z, then E, S, R or 1. The hint by the zoom pill is also the time you have for the second key; any other key
   closes it and does what it always does. S and R alone stay the Draw menu and a rectangle. */
const ZOOM_KEYS = { e: () => zoomFit(), s: () => zoomSelection(), r: () => glideZoom(1), 1: () => glideZoom(1) };
function zoomHintClose() { if (!ZOOM_HINT) return; clearTimeout(ZOOM_HINT.t); ZOOM_HINT.el.remove(); ZOOM_HINT = null; }
function zoomHint() {
  zoomMenuClose(); zoomHintClose();
  const part = (off, label, ...keys) => h('span', { class: off ? 'off' : null }, ...keys.map(k => h('kbd', {}, k)), label);
  const el = h('div', { class: 'zoomhint', role: 'status' }, part(false, 'Everything', 'E'), part(!zoomSelIds().length, 'Selection', 'S'), part(false, '100%', 'R', '1'));
  document.body.append(el); const r = $('#zoompill').getBoundingClientRect(); // also in focus mode, where the pill is only faded out
  el.style.left = Math.round(Math.max(8, Math.min(r.left, innerWidth - el.offsetWidth - 8))) + 'px'; el.style.top = Math.round(r.top - el.offsetHeight - 8) + 'px';
  if (typeof enter === 'function') enter(el, { from: 'up', dur: 2 }); fadeOnClose(el);
  ZOOM_HINT = { el, t: setTimeout(zoomHintClose, 1500) };
}
window.addEventListener('keydown', e => {
  if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return;
  const k = (e.key || '').toLowerCase(), mod = e.ctrlKey || e.metaKey || e.altKey;
  if (ZOOM_HINT) {
    if (e.repeat && k === 'z') return;
    zoomHintClose(); const run = !mod && !isTypingTarget(e.target) && ZOOM_KEYS[k];
    if (run || e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (run) run(); return; }
  }
  if (k !== 'z' || mod || e.repeat || e.isComposing || pressing || !S || isTypingTarget(e.target) || document.body.classList.contains('toolmode')) return;
  if ([...document.querySelectorAll('.modal-bg, .pop:not(.closing), .picpop, .coach, #present, #dkpresent, #startScreen, #viewer')].some(x => x !== ZOOM_POP)) return;
  zoomHint();
}, true);
window.addEventListener('pointerdown', () => zoomHintClose(), true);
function contentBounds(rects) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  (rects || boardRects()).forEach(({ r }) => { x1 = Math.min(x1, r.x); y1 = Math.min(y1, r.y); x2 = Math.max(x2, r.x + r.w); y2 = Math.max(y2, r.y + r.h); });
  return x1 === Infinity ? null : { x: x1 - 40, y: y1 - 40, w: x2 - x1 + 80, h: y2 - y1 + 80 };
}

/* --- spaces (tabs) --- */
function renderSpaces() {
  const bar = $('#spaces'); if (!bar) return; bar.innerHTML = '';
  S.spaces.forEach(sp => {
    const t = h('button', { class: 'stab' + (sp.id === curSpace && cur !== 'unsorted' ? ' on' : ''), dataset: { id: sp.id }, onclick: () => openBoard(sp.id), ondblclick: () => renameSpace(sp) }, sp.name);
    if (S.spaces.length > 1) t.append(h('span', { class: 'sx', title: 'Delete space', onclick: e => { e.stopPropagation(); deleteSpace(sp); } }, '×'));
    bar.append(t);
  });
  bar.append(h('span', { class: 'ssep' }), h('button', { class: 'sadd', title: 'New space', onclick: addSpace }, '+'));
}
function addSpace() {
  const sp = { id: 's' + uid(), name: 'Space ' + (S.spaces.length + 1) };
  S.spaces.push(sp); save(); openBoard(sp.id);
  toast('New space added. Double-click its tab to rename it.');
}
async function renameSpace(sp) { const n = await ask('Rename space', 'Name', sp.name); if (n) { sp.name = n.slice(0, 40); save(); render(); } }
function deleteSpace(sp) {
  if (S.spaces.length < 2) return;
  const kids = children(sp.id);
  if (!confirm(`Delete the space “${sp.name}”?` + (kids.length ? ` Its ${kids.length} board(s) and card(s) go to the Trash, where you can restore them.` : ''))) return;
  const wasHere = curSpace === sp.id, now = Date.now();
  kids.forEach(c => c.trashed = now);
  S.spaces = S.spaces.filter(x => x !== sp);
  save(); if (wasHere) openBoard(firstSpace()); else render();
}

/* --- connectors (mind-map lines and arrows between cards) --- */
let drawQueued = false;
function queueDraw() { if (drawQueued) return; drawQueued = true; requestAnimationFrame(() => { drawQueued = false; drawConns(); }); }
function rectOf(id) {
  const el = canvas().querySelector(`.card[data-id="${id}"]`);
  if (el) { const r = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }; if (virt) SIZES.set(id, r.h); return r; }
  return virt && virtKids.has(id) && S.cards[id] ? modelRect(S.cards[id]) : null; // a card of this board that isn't on the page right now
}

/* --- Big boards (VIRT_MIN cards or more): only cards near the screen are on the page ---------------------------
   Frames, the selected card(s) and the card being edited always are. Cards are added and removed as you scroll
   or zoom (syncVisible); sizes of cards not on the page come from the card (x, y, w, h) or the last measurement.
   Smaller boards are rendered whole, exactly as before. */
const VIRT_MIN = 300, VIRT_MARGIN = 700;
const EST_H = { note: 110, todo: 120, link: 250, image: 220, board: 190, shape: 120, draw: 100, frame: 300 };
let virt = false, virtKids = null, pressing = false, syncQueued = false;
const SIZES = new Map(); // card id -> last measured height (cards whose height follows their content)
const modelRect = c => ({ x: c.x || 0, y: c.y || 0, w: c.w || 240, h: c.h || SIZES.get(c.id) || EST_H[c.type] || 120 });
const meets = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
function viewRect(margin = VIRT_MARGIN) { const w = $('#wrap'), at = camXY(w); return { x: at.x / zoom - margin, y: at.y / zoom - margin, w: w.clientWidth / zoom + 2 * margin, h: w.clientHeight / zoom + 2 * margin }; }
const editedCard = () => { const a = document.activeElement, el = a && a.closest && a.closest('.card'); return el ? el.dataset.id : null; };
function keepOnPage(id, edited = editedCard()) { return id === selected || (typeof msel !== 'undefined' && msel.has(id)) || id === edited; }
/** Rectangles of every card on this board (from the page where it is there, else from the card). */
function boardRects() {
  if (!virt) return [...canvas().querySelectorAll('.card')].map(el => ({ id: el.dataset.id, el, r: { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } }));
  const els = new Map([...canvas().querySelectorAll('.card')].map(el => [el.dataset.id, el]));
  return [...virtKids].filter(id => S.cards[id]).map(id => { const el = els.get(id); return { id, el, r: el ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : modelRect(S.cards[id]) }; });
}
/** Make sure a card of this board is on the page (before selecting, focusing or highlighting it). */
function ensureCardEl(id) {
  const cv = canvas(); let el = cv.querySelector(`.card[data-id="${id}"]`);
  if (el || !virt || !virtKids.has(id) || !S.cards[id]) return el;
  el = cardEl(S.cards[id]); cv.append(el); growAll(el); applyMsel(); applyTagFilter();
  return el;
}
let lastSync = null; // scroll position and zoom of the last sync: small scrolls stay inside the margin, no work needed
function queueSync() {
  if (!virt || syncQueued) return;
  const c = camXY(), at = { x: c.x / zoom, y: c.y / zoom, z: zoom };
  if (lastSync && lastSync.z === at.z && Math.abs(at.x - lastSync.x) < VIRT_MARGIN / 3 && Math.abs(at.y - lastSync.y) < VIRT_MARGIN / 3) return;
  syncQueued = true; requestAnimationFrame(() => { syncQueued = false; syncVisible(SYNC_BATCH); });
}
const SYNC_BATCH = 40; // #126: cards made per frame when many come into view at once (Fit on a big board), nearest the middle first
function syncVisible(most = Infinity) {
  if (!virt || pressing) return;
  { const c = camXY(); lastSync = { x: c.x / zoom, y: c.y / zoom, z: zoom }; }
  const cv = canvas(), vr = viewRect(), have = new Map([...cv.querySelectorAll(':scope > .card')].map(el => [el.dataset.id, el]));
  const add = [], drop = [], edited = editedCard(); // #128: asked once, not for each of 5,000 cards
  for (const id of virtKids) {
    const c = S.cards[id]; if (!c || c.type === 'frame') continue;
    const on = meets(modelRect(c), vr) || keepOnPage(id, edited), el = have.get(id);
    if (on && !el) add.push(c); else if (!on && el) drop.push(el);
  }
  if (!add.length && !drop.length) return;
  if (add.length > most) { // the rest follow in the next frames, so the page never freezes
    const mx = vr.x + vr.w / 2, my = vr.y + vr.h / 2, far = c => { const q = modelRect(c); return (q.x + q.w / 2 - mx) ** 2 + (q.y + q.h / 2 - my) ** 2; };
    add.sort((a, b) => far(a) - far(b)).length = most; lastSync = null; queueSync();
  }
  drop.forEach(el => { if (!S.cards[el.dataset.id] || !S.cards[el.dataset.id].h) SIZES.set(el.dataset.id, el.offsetHeight); }); // read all first…
  drop.forEach(el => el.remove());                                                                                                 // …then write
  const frag = document.createDocumentFragment(), made = add.map(c => { maxZ = Math.max(maxZ, c.z || 0); const el = cardEl(c); frag.append(el); return el; });
  cv.append(frag); made.forEach(el => growAll(el));
  if (made.length) { applyMsel(); applyTagFilter(); }
  queueDraw();
}
addEventListener('pointerdown', () => { pressing = true; }, true);
addEventListener('pointerup', () => { pressing = false; queueSync(); }, true);
// #150: redraws from outside wait for the pointer, so it must never stay “pressed” (a system list can swallow the release)
addEventListener('pointermove', e => { if (pressing && !e.buttons) { pressing = false; queueSync(); } }, true);
const listOpen = () => { try { return !!document.querySelector('select:open'); } catch { return false; } }; // older browsers can't tell
const atQuote = u => /:~:text=/.test(u || ''); // #155: a clipped quote's address. Browsers go to the text only in a tab, not in the viewer
const PICS_SEEN = new Set(), picKey = s => (s.length > 300 ? s.length + s.slice(40, 100) + s.slice(-100) : s), picSeen = src => { PICS_SEEN.add(picKey(src)); if (PICS_SEEN.size > 2000) PICS_SEEN.delete(PICS_SEEN.values().next().value); }; // #150: a picture fades in the first time only
const picFade = src => (PICS_SEEN.has(picKey(src)) ? 'fadein ld' : 'fadein'), picNow = src => (PICS_SEEN.has(picKey(src)) ? 'sync' : 'auto');
addEventListener('pointercancel', () => { pressing = false; queueSync(); }, true);
function edgeToward(r, t) { // the point on a card's edge facing t
  const c = { x: r.x + r.w / 2, y: r.y + r.h / 2 }, dx = t.x - c.x, dy = t.y - c.y;
  if (Math.abs(dx) / r.w >= Math.abs(dy) / r.h) { const sg = Math.sign(dx) || 1; return { x: c.x + sg * (r.w / 2 + 3), y: c.y }; }
  const sg = Math.sign(dy) || 1; return { x: c.x, y: c.y + sg * (r.h / 2 + 3) };
}
const unit = v => { const L = Math.hypot(v.x, v.y) || 1; return { x: v.x / L, y: v.y / L }; };
function bendPoint(a, b, k) { return { x: (a.x + a.w / 2 + b.x + b.w / 2) / 2 + k.bend.dx, y: (a.y + a.h / 2 + b.y + b.h / 2) / 2 + k.bend.dy }; }
function connGeom(a, b, k) {
  if (k.bend) { // a line the user bent: it passes through the handle
    const B = bendPoint(a, b, k), p1 = edgeToward(a, B); let p2 = edgeToward(b, B);
    if (k.straight) { const d2 = unit({ x: p2.x - B.x, y: p2.y - B.y }); p2 = { x: p2.x - d2.x * 2, y: p2.y - d2.y * 2 };
      return { ds: `M${p1.x},${p1.y} L${B.x},${B.y} L${p2.x},${p2.y}`, p1, p2, d1: unit({ x: p1.x - B.x, y: p1.y - B.y }), d2, mid: B }; }
    const C = { x: 2 * B.x - (p1.x + p2.x) / 2, y: 2 * B.y - (p1.y + p2.y) / 2 };
    return { ds: `M${p1.x},${p1.y} Q${C.x},${C.y} ${p2.x},${p2.y}`, p1, p2, d1: unit({ x: p1.x - C.x, y: p1.y - C.y }), d2: unit({ x: p2.x - C.x, y: p2.y - C.y }), mid: B };
  }
  const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const dx = bc.x - ac.x, dy = bc.y - ac.y;
  const horiz = Math.abs(dx) / (a.w + b.w) >= Math.abs(dy) / (a.h + b.h);
  let p1, p2, u;
  if (horiz) { const sg = Math.sign(dx) || 1; p1 = { x: sg > 0 ? a.x + a.w : a.x, y: ac.y }; p2 = { x: sg > 0 ? b.x : b.x + b.w, y: bc.y }; u = { x: sg, y: 0 }; }
  else { const sg = Math.sign(dy) || 1; p1 = { x: ac.x, y: sg > 0 ? a.y + a.h : a.y }; p2 = { x: bc.x, y: sg > 0 ? b.y : b.y + b.h }; u = { x: 0, y: sg }; }
  p1 = { x: p1.x + u.x * 3, y: p1.y + u.y * 3 }; p2 = { x: p2.x - u.x * 5, y: p2.y - u.y * 5 };
  if (k.elbow && !k.straight) { // right-angled line with rounded corners
    const m = horiz ? (p1.x + p2.x) / 2 : (p1.y + p2.y) / 2, r = Math.min(12, Math.abs(horiz ? p2.y - p1.y : p2.x - p1.x) / 2, Math.abs(horiz ? m - p1.x : m - p1.y));
    let ds;
    if (horiz) { const sy = Math.sign(p2.y - p1.y) || 1, sx = Math.sign(p2.x - p1.x) || 1; ds = r < 1 ? `M${p1.x},${p1.y} L${m},${p1.y} L${m},${p2.y} L${p2.x},${p2.y}` : `M${p1.x},${p1.y} L${m - sx * r},${p1.y} Q${m},${p1.y} ${m},${p1.y + sy * r} L${m},${p2.y - sy * r} Q${m},${p2.y} ${m + sx * r},${p2.y} L${p2.x},${p2.y}`; }
    else { const sx = Math.sign(p2.x - p1.x) || 1, sy = Math.sign(p2.y - p1.y) || 1; ds = r < 1 ? `M${p1.x},${p1.y} L${p1.x},${m} L${p2.x},${m} L${p2.x},${p2.y}` : `M${p1.x},${p1.y} L${p1.x},${m - sy * r} Q${p1.x},${m} ${p1.x + sx * r},${m} L${p2.x - sx * r},${m} Q${p2.x},${m} ${p2.x},${m + sy * r} L${p2.x},${p2.y}`; }
    return { ds, p1, p2, d1: { x: -u.x, y: -u.y }, d2: u, mid: horiz ? { x: m, y: (p1.y + p2.y) / 2 } : { x: (p1.x + p2.x) / 2, y: m } };
  }
  if (k.straight) {
    const L = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1, d = { x: (p2.x - p1.x) / L, y: (p2.y - p1.y) / L };
    return { ds: `M${p1.x},${p1.y} L${p2.x},${p2.y}`, p1, p2, d1: { x: -d.x, y: -d.y }, d2: d, mid: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 } };
  }
  const dist = horiz ? Math.abs(p2.x - p1.x) : Math.abs(p2.y - p1.y), kk = Math.max(36, dist * 0.5);
  const c1 = { x: p1.x + u.x * kk, y: p1.y + u.y * kk }, c2 = { x: p2.x - u.x * kk, y: p2.y - u.y * kk };
  return { ds: `M${p1.x},${p1.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${p2.x},${p2.y}`, p1, p2, d1: { x: -u.x, y: -u.y }, d2: u,
    mid: { x: (p1.x + 3 * c1.x + 3 * c2.x + p2.x) / 8, y: (p1.y + 3 * c1.y + 3 * c2.y + p2.y) / 8 } };
}
function arrowHead(p, d, L = 12) {
  const a = Math.atan2(-d.y, -d.x), s = 0.45;
  return `M${p.x + L * Math.cos(a + s)},${p.y + L * Math.sin(a + s)} L${p.x},${p.y} L${p.x + L * Math.cos(a - s)},${p.y + L * Math.sin(a - s)}`;
}
/* #72: a line you just made draws itself from its start to its end in --dur-3: a mask path grows along it
   (stroke-dashoffset from its getTotalLength() to 0), so solid, dashed and the skin's dotted lines all keep their
   own look while they appear. Its arrow fades in as the line arrives. drawConns() rebuilds every line often (while
   dragging, after saving), so the start time is kept and a redraw picks the animation up where it was. */
const NEW_CONNS = new Map(); // id → performance.now() when made
function drawIn(k, ln, heads, svg) {
  const t0 = NEW_CONNS.get(k.id); if (t0 == null) return;
  const D = dur(3), el = performance.now() - t0;
  if (el >= D || typeof motionOK !== 'function' || !motionOK()) { NEW_CONNS.delete(k.id); return; }
  const len = ln.getTotalLength ? ln.getTotalLength() : 0; if (!len) return;
  const ease = getComputedStyle(document.documentElement).getPropertyValue('--ease-out').trim() || 'ease-out';
  const defs = svg.querySelector('defs') || svg.insertBefore(sv('defs'), svg.firstChild), mid = 'drawin-' + k.id;
  const m = sv('mask', { id: mid, maskUnits: 'userSpaceOnUse', x: -100000, y: -100000, width: 200000, height: 200000 });
  const mp = sv('path', { d: ln.getAttribute('d'), class: 'drawmask', fill: 'none', stroke: '#fff', 'stroke-width': 14, 'stroke-linecap': 'butt' });
  m.append(mp); defs.append(m); ln.setAttribute('mask', `url(#${mid})`);
  const a = mp.animate([{ strokeDasharray: `${len} ${len}`, strokeDashoffset: len }, { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 }], { duration: D, easing: ease, fill: 'forwards' });
  a.currentTime = el;
  heads.forEach(e => { const b = e.animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: .6 }, { opacity: 1, offset: 1 }], { duration: D }); b.currentTime = el; });
  a.finished.then(() => { if (NEW_CONNS.get(k.id) === t0) NEW_CONNS.delete(k.id); ln.removeAttribute('mask'); m.remove(); }, () => {});
}
function drawConns() {
  const cv = canvas(), svg = cv.querySelector('.links'); if (!svg) return;
  svg.innerHTML = ''; cv.querySelectorAll('.clabel, .ctb.free, .cbend').forEach(e => e.remove());
  const vr = virt ? viewRect(200) : null, els = new Map([...cv.querySelectorAll('.card')].map(el => [el.dataset.id, el]));
  const rect = id => { const el = els.get(id); if (el) { const r = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }; if (virt) SIZES.set(id, r.h); return r; } return virt && virtKids.has(id) && S.cards[id] ? modelRect(S.cards[id]) : null; };
  for (const k of Object.values(S.conns || {})) {
    const a = rect(k.from), b = rect(k.to); if (!a || !b) continue;
    if (vr && !meets({ x: Math.min(a.x, b.x) - 200, y: Math.min(a.y, b.y) - 200, w: Math.abs(a.x - b.x) + Math.max(a.w, b.w) + 400, h: Math.abs(a.y - b.y) + Math.max(a.h, b.h) + 400 }, vr)) continue; // can't cross the screen
    const g = connGeom(a, b, k), col = k.color || LINE_COLORS[0];
    const wide = k.width === 4, thin = k.width === 1; // #47
    const line = { stroke: col, 'stroke-width': wide ? 4 : thin ? 1 : 2, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    const grp = sv('g', { class: 'conn' + (wide ? ' wide' : thin ? ' thin' : '') + (selConn === k.id ? ' sel' : ''), 'data-id': k.id });
    const lnEl = sv('path', Object.assign({ d: g.ds, class: 'ln', 'stroke-dasharray': k.dash ? (wide ? '12 11' : '8 7') : '' }, line)), heads = [];
    if (selConn === k.id) grp.append(sv('path', { d: g.ds, class: 'halo' })); // #72: a soft ember halo under a selected line
    grp.append(sv('path', { d: g.ds, class: 'hit' }), lnEl);
    if (k.head !== 'none') heads.push(sv('path', Object.assign({ d: arrowHead(g.p2, g.d2, wide ? 17 : 12) }, line)));
    if (k.head === 'both') heads.push(sv('path', Object.assign({ d: arrowHead(g.p1, g.d1, wide ? 17 : 12) }, line)));
    heads.forEach(e => grp.append(e));
    svg.append(grp);
    if (NEW_CONNS.size) drawIn(k, lnEl, heads, svg);
    if (k.label) cv.append(h('div', { class: 'clabel', dataset: { id: k.id }, style: `left:${g.mid.x}px;top:${g.mid.y}px` }, k.label));
    if (selConn === k.id) { cv.append(connToolbar(k, g.mid)); cv.append(bendHandle(k, a, b, g.mid)); }
  }
}
function bendHandle(k, a, b, mid) { // drag to bend the line any way you like; double-click to straighten it again
  const el = h('div', { class: 'cbend', title: 'Drag to bend the line · double-click to reset', style: `left:${mid.x}px;top:${mid.y}px;--iz:${1 / zoom}` });
  el.addEventListener('dblclick', e => { e.stopPropagation(); delete k.bend; save(); drawConns(); });
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0) return; e.stopPropagation(); e.preventDefault();
    const m0 = { x: (a.x + a.w / 2 + b.x + b.w / 2) / 2, y: (a.y + a.h / 2 + b.y + b.h / 2) / 2 };
    const mv = ev => { const p = canvasPos(ev); k.bend = { dx: Math.round(p.x - m0.x), dy: Math.round(p.y - m0.y) }; drawConns(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); save(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
  return el;
}
function addConn(from, to, o = {}) {
  if (!from || !to || from === to) return null;
  if (Object.values(S.conns).some(k => (k.from === from && k.to === to) || (k.from === to && k.to === from))) return null;
  const id = uid(); S.conns[id] = Object.assign({ id, from, to, head: 'end', color: LINE_COLORS[0] }, o); NEW_CONNS.set(id, performance.now()); return id;
}
function deleteConn(id) { delete S.conns[id]; selConn = null; save(); drawConns(); }
function selectConn(id) { if (id && selected) select(null); selConn = id || null; drawConns(); }
async function editConnLabel(k) { const t = await ask('Label for this line', 'e.g. leads to, depends on, handover', k.label || ''); if (t != null) { k.label = t.slice(0, 80); save(); drawConns(); } }
/* #93: shared bits for the slim bars (connector, multi-select): a popover from a bar button, a ··· menu item */
let BAR_POP = null;
function barPop(anchor, body) { if (BAR_POP) BAR_POP.remove(); BAR_POP = popover(anchor, body); const f = BAR_POP.querySelector('button.on, button, select'); f && f.focus({ preventScroll: true }); return BAR_POP; }
function barClose() { if (BAR_POP) { BAR_POP.remove(); BAR_POP = null; } }
const barItem = (icon, label, fn, cls = '') => h('button', { type: 'button', class: 'mitem ' + cls, role: 'menuitem', onclick: () => { barClose(); fn(); } }, il(icon, label));
const barCaret = () => h('span', { class: 'tbcaret', 'aria-hidden': 'true' }, lic('caret'));
const lwIcon = w => { const s = sv('svg', { class: 'lic', viewBox: '0 0 24 24', width: 16, height: 16, 'aria-hidden': 'true' }); s.append(sv('path', { d: 'M4 12h16', fill: 'none', stroke: 'currentColor', 'stroke-width': w * 1.2, 'stroke-linecap': 'round', style: `stroke-width:${w * 1.2}` })); return s; };
/** #47: put a new note in the middle of a line: the line becomes two with the same look; its label stays on the first. */
function insertOnLine(k, mid) {
  if (!S.conns[k.id] || !S.cards[k.from] || !S.cards[k.to]) return; checkpoint();
  const n = makeCard('note', cur, Object.assign({ w: 220, color: 'white', text: '' }, freeNear(cur, Math.max(0, mid.x - 110), Math.max(0, mid.y - 55), 220, 110)));
  const look = lineLook(k); addConn(k.from, n.id, k.label ? Object.assign({ label: k.label }, look) : look); addConn(n.id, k.to, look);
  delete S.conns[k.id]; selConn = null; save(); selected = n.id; render(); focusCard(n.id); showNew(n.id);
}
function connToolbar(k, mid) {
  /* #93, #47: [Label] | [arrow ▾] [line ▾] [colour ▾] | [+ note on the line] [···: Use this look, Swap, Remove bend, Delete last] */
  const set = (key, val) => { k[key] = val; save(); drawConns(); };
  const HEADS = [['end', lic('arrowR'), 'Arrow'], ['both', lic('wide'), 'Arrows both ways'], ['none', lic('lineSolid'), 'Plain line (mind map)']], h0 = HEADS.find(x => x[0] === (k.head || 'end')) || HEADS[0];
  const SHAPES = [['curved', lic('curve'), 'Curved'], ['straight', lic('lineStraight'), 'Straight'], ['elbow', lic('elbow'), 'Elbow (right angles)']], shNow = k.straight ? 'straight' : k.elbow ? 'elbow' : 'curved', s0 = SHAPES.find(x => x[0] === shNow);
  const WIDTHS = [[1, lwIcon(1), 'Thin'], [0, lwIcon(2), 'Normal thickness'], [4, lwIcon(4), 'Thick']]; // #47
  const opt = (on, txt, title, fn) => h('button', { type: 'button', class: on ? 'on' : '', title, 'aria-label': title, 'aria-pressed': String(on), onclick: () => { barClose(); fn(); } }, txt && txt.nodeType ? txt.cloneNode(true) : txt);
  const row = (...els) => h('div', { class: 'dotrow' }, ...els);
  const headB = h('button', { type: 'button', title: 'Arrow: ' + h0[2], 'aria-label': 'Arrow: ' + h0[2], 'aria-haspopup': 'true', onclick: () => barPop(headB, h('div', { class: 'menu ctbpop', role: 'group', 'aria-label': 'Arrow' }, row(...HEADS.map(([v, t, n]) => opt((k.head || 'end') === v, t, n, () => set('head', v)))))) }, h0[1].cloneNode(true), barCaret());
  const lineB = h('button', { type: 'button', title: 'Line: ' + s0[2] + (k.dash ? ', dashed' : ''), 'aria-label': 'Line style', 'aria-haspopup': 'true', onclick: () => barPop(lineB, h('div', { class: 'menu ctbpop', role: 'group', 'aria-label': 'Line style' },
    row(...SHAPES.map(([v, t, n]) => opt(shNow === v, t, n, () => { if (v === 'curved') { k.elbow = false; set('straight', false); } else if (v === 'straight') { k.elbow = false; set('straight', true); } else { k.straight = false; delete k.bend; set('elbow', true); } }))),
    row(opt(!k.dash, lic('lineSolid'), 'Solid', () => set('dash', false)), opt(!!k.dash, lic('lineDash'), 'Dashed', () => set('dash', true))),
    row(...WIDTHS.map(([v, t, n]) => opt((k.width || 0) === v, t, n, () => { if (v) set('width', v); else { delete k.width; save(); drawConns(); } }))))) }, s0[1].cloneNode(true), k.dash ? lic('lineDash') : '', barCaret());
  const col = k.color || LINE_COLORS[0];
  const colB = h('button', { type: 'button', class: 'tbcol', title: 'Colour', 'aria-label': 'Colour', 'aria-haspopup': 'true', onclick: () => barPop(colB, h('div', { class: 'menu ctbpop', role: 'group', 'aria-label': 'Colour' }, row(...LINE_COLORS.map(c2 => h('button', { type: 'button', class: 'dot' + (col === c2 ? ' on' : ''), style: `background-color:${c2}`, title: 'Colour', 'aria-label': 'Colour ' + c2, 'aria-pressed': String(col === c2), onclick: () => { barClose(); set('color', c2); } }))))) }, h('span', { class: 'cdot', style: `background:${col}` }));
  const more = h('button', { type: 'button', class: 'tbmore', title: 'More', 'aria-label': 'More actions', 'aria-haspopup': 'menu', onclick: () => barPop(more, h('div', { class: 'menu ctbmenu', role: 'menu', 'aria-label': 'More actions' },
    barItem('check', 'Use this look for new lines', () => { const was = myLineLook(); setLineLook(k); toast('New lines will look like this one.', 'Undo', () => setLineLook(was)); }),
    myLineLook() ? barItem('close', 'Use the normal look for new lines', () => { setLineLook(null); toast('New lines are back to the normal look.'); }) : null,
    barItem('refresh', 'Swap direction', () => { [k.from, k.to] = [k.to, k.from]; save(); drawConns(); }),
    k.bend ? barItem('refresh', 'Remove the bend', () => { delete k.bend; save(); drawConns(); }) : null,
    h('hr'), barItem('trash', 'Delete line', () => deleteConn(k.id), 'danger'))) }, lic('more'));
  const tb = h('div', { class: 'ctb free', style: `left:${mid.x}px;top:${mid.y - 16}px;--iz:${1 / zoom}` },
    h('button', { type: 'button', title: 'Add a label', onclick: () => editConnLabel(k) }, k.label ? il('edit', 'Label') : '+ Label'),
    h('span', { class: 'tsep', 'aria-hidden': 'true' }), headB, lineB, colB,
    h('span', { class: 'tsep', 'aria-hidden': 'true' }), h('button', { type: 'button', class: 'tbins', title: 'Add a note on this line', 'aria-label': 'Add a note on this line', onclick: () => insertOnLine(k, mid) }, lic('plus')), more);
  tb.addEventListener('pointerdown', e => e.stopPropagation());
  return tb;
}

// Heading + sub-heading above a card's content. Notes keep the heading in c.title; links and pictures in c.heading
// (a link's c.title is its page title). The sub-heading is c.sub for all three. Both wrap onto more lines as you type.
function headFields(c, body) {
  const key = c.type === 'note' ? 'title' : 'heading';
  const field = (cls, k, ph, label) => {
    const t = h('textarea', { class: cls, rows: 1, placeholder: ph, maxLength: 300, 'aria-label': label }); // spellcheck follows Settings → Spellcheck (set on <body>)
    t.value = c[k] || '';
    t.addEventListener('input', () => { const v = t.value.replace(/\n/g, ' '); if (v !== t.value) t.value = v; c[k] = v; grow(t); save(); queueDraw(); });
    return t;
  };
  const hd = field('nhead', key, 'Heading', 'Heading'), sb = field('nsub', 'sub', 'Sub-heading', 'Sub-heading');
  [hd, sb].forEach(t => t.addEventListener('focus', () => grow(t)));
  const to = (t, end) => { t.focus({ preventScroll: true }); const n = end ? t.value.length : 0; t.setSelectionRange(n, n); };
  const subShown = () => !!(c.sub || (c[key] || '').trim());
  const atEnd = t => t.selectionStart === t.value.length && t.selectionEnd === t.value.length;
  const atStart = t => t.selectionStart === 0 && t.selectionEnd === 0;
  hd.addEventListener('keydown', e => {
    if (e.key === 'Enter' || (e.key === 'ArrowDown' && atEnd(hd))) { e.preventDefault(); if (subShown()) to(sb); else if (body) to(body); else hd.blur(); }
    else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); hd.blur(); addChild(c.id); }
  });
  sb.addEventListener('keydown', e => {
    if (e.key === 'Enter' || (e.key === 'ArrowDown' && atEnd(sb))) { e.preventDefault(); if (body) to(body); else sb.blur(); }
    else if ((e.key === 'ArrowUp' && atStart(sb)) || (e.key === 'Backspace' && !sb.value)) { e.preventDefault(); to(hd, true); }
    else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); sb.blur(); addChild(c.id); }
  });
  if (body) body.addEventListener('keydown', e => {
    if (!atStart(body)) return;
    if (e.key === 'ArrowUp' || (e.key === 'Backspace' && !body.value)) { e.preventDefault(); to(subShown() ? sb : hd, true); }
  });
  return [hd, sb];
}
// The Add menu: from a card's "+" (adds next to it, joined by a line, or inside a slide / group), or from the canvas
// (right-click on empty space, or "/"), where it adds at that spot. Search at the top; Enter adds the first match.
const ADD_ICON = {
  paste: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/>', note: '<path d="M5 6h14M5 11h14M5 16h9"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  video: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',
  todo: '<rect x="3" y="4" width="6" height="6" rx="1.5"/><path d="M12 7h9M12 17h9"/><rect x="3" y="14" width="6" height="6" rx="1.5"/>',
  board: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="4"/><rect x="3" y="13" width="8" height="8" rx="4"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
  heading: '<path d="M6 4v16M18 4v16M6 12h12"/>', sub: '<path d="M5 8h14M5 13h9"/>',
};
const INSERT_KINDS = [ // [kind, label, description, group, shortcut]
  ['paste', 'Paste', 'A link, picture, list or text you copied', 'Capture', 'Ctrl V'],
  ['note', 'Note', 'Text, lists, Markdown', 'Capture', ''], ['link', 'Link', 'Any web page, with a preview', 'Capture', ''],
  ['image', 'Image', 'A picture from this device', 'Capture', ''], ['video', 'Video', 'A YouTube or other video link', 'Capture', ''],
  ['todo', 'To-do list', 'Tick things off', 'Structure', ''], ['board', 'Board', 'A board inside this board', 'Structure', ''],
  ['heading', 'Heading', 'A title on this card', 'On this card', ''], ['sub', 'Sub-heading', 'A smaller line under the heading', 'On this card', ''],
];
function addMenuIcon(k) { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '18'); s.setAttribute('height', '18'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = ADD_ICON[k] || ''; return s; } // fixed icon markup from this file, never user data
/* #39: the pinned kinds, shown as chips at the top of the Add menu. Kept on this device like the other preferences;
   a missing or damaged value means the three it starts with, and a kind this version doesn't know is skipped. */
const ADD_PINS_KEY = 'ideaspace.addPins', ADD_PINS_START = ['note', 'link', 'todo'];
let addPinsNow = null; // this visit's pins, for a browser that refuses to store them
function addPins() {
  let v = addPinsNow; try { const t = localStorage.getItem(ADD_PINS_KEY); if (t != null) v = JSON.parse(t); } catch {}
  return Array.isArray(v) ? [...new Set(v)].filter(k => INSERT_KINDS.some(x => x[0] === k)) : [...ADD_PINS_START];
}
function setAddPins(list) { addPinsNow = list; try { localStorage.setItem(ADD_PINS_KEY, JSON.stringify(list)); } catch {} }
/** target: a card id, or { x, y } on the canvas. anchor: an element, or { clientX, clientY }. */
function openAddMenu(target, anchor) {
  const c = typeof target === 'string' ? S.cards[target] : null; if (typeof target === 'string' && !c) return;
  const before = document.activeElement; let spot = null;
  if (anchor && !(anchor instanceof Element)) { const a = h('div', { style: `position:fixed;left:${anchor.clientX}px;top:${anchor.clientY}px;width:1px;height:1px` }); document.body.append(a); setTimeout(() => a.remove(), 0); anchor = a; spot = a.getBoundingClientRect(); }
  const headed = c && ['note', 'link', 'image'].includes(c.type), inside = c && c.type === 'frame';
  const kinds = INSERT_KINDS.filter(([k]) => headed || (k !== 'heading' && k !== 'sub'));
  const nameOf = k => kinds.find(x => x[0] === k)[1], chipKinds = () => pins.filter(k => kinds.some(x => x[0] === k)); // Heading isn't offered where the card has none
  let pins = addPins(), done = false;
  const run = k => { if (done) return; done = true; pop.remove(); if (c) insertFrom(c.id, k); else addAtPoint(target, k); };
  // a row: the item itself, and beside it (not inside it) its pin
  const row = ([k, label, sub]) => h('div', { class: 'fmrow', dataset: { row: k } },
    h('button', { type: 'button', class: 'fmi', dataset: { kind: k }, onclick: () => run(k) }, h('span', { class: 'fmic' }, addMenuIcon(k)), h('span', { class: 'fmt' }, h('b', {}, label), h('span', {}, sub)), h('kbd', {})),
    h('button', { type: 'button', class: 'fmpin', 'aria-label': 'Pin ' + label, onclick: () => togglePin(k) }, lic('pin')));
  const search = h('input', { class: 'fmsearch', type: 'search', placeholder: 'Search to add…', 'aria-label': 'Search what to add', autocomplete: 'off' });
  const chips = h('div', { class: 'fmchips', role: 'group', 'aria-label': 'Pinned' }), list = h('div', { class: 'fmlist', role: 'group', 'aria-label': 'What to add' });
  const hint = h('p', { class: 'fmhint', hidden: true }, 'Choose the pin beside an item to keep it up here.', h('span', { class: 'fmhkey' }, ' On the keyboard, press P on it.'));
  const say = h('span', { class: 'fmsay', role: 'status' });
  const drawChips = () => chips.replaceChildren(
    ...chipKinds().map((k, i) => h('button', { type: 'button', class: 'fmchip', dataset: { chip: k }, title: `Add: ${nameOf(k)} (${i + 1})`, 'aria-keyshortcuts': String(i + 1), onclick: () => run(k) }, addMenuIcon(k), h('span', {}, k === 'todo' ? 'To-do' : nameOf(k)), h('kbd', { 'aria-hidden': 'true' }, String(i + 1)))),
    h('button', { type: 'button', class: 'fmchip fmadd', title: 'Pin an item here', 'aria-label': 'Pin an item here', 'aria-pressed': String(!hint.hidden), onclick: () => pinning(hint.hidden) }, lic('plus'), h('span', {}, 'Pin')));
  const syncRows = () => { const on = chipKinds(); list.querySelectorAll('.fmrow').forEach(r => {
    const k = r.dataset.row, i = on.indexOf(k), pin = r.querySelector('.fmpin'), key = i >= 0 ? String(i + 1) : INSERT_KINDS.find(x => x[0] === k)[4], kbd = r.querySelector('kbd');
    pin.setAttribute('aria-pressed', String(i >= 0)); pin.title = (i >= 0 ? 'Unpin ' : 'Pin ') + nameOf(k) + ' (P)'; kbd.textContent = key; kbd.hidden = !key; }); };
  const pinning = on => { hint.hidden = !on; menu.classList.toggle('pinning', on); const b = chips.querySelector('.fmadd'); b.setAttribute('aria-pressed', String(on)); stayInside(); };
  const togglePin = k => {
    const on = !pins.includes(k), r = list.querySelector(`.fmrow[data-row="${k}"]`), y = r && r.getBoundingClientRect().top, from = document.activeElement.closest('.fmchip'), at = from ? [...chips.children].indexOf(from) : -1;
    pins = on ? [...pins, k] : pins.filter(x => x !== k); setAddPins(pins); drawChips(); syncRows(); say.textContent = nameOf(k) + (on ? ' pinned' : ' unpinned');
    if (at >= 0) chips.children[Math.min(at, chips.children.length - 1)].focus();
    if (r) list.scrollTop += r.getBoundingClientRect().top - y; // a new line of chips doesn't push the row away from the pointer
    stayInside();
  };
  const fill = () => {
    const q = search.value.trim().toLowerCase(); list.replaceChildren(); chips.hidden = !!q; // the matches come right under the search
    const shown = kinds.filter(([k, l, d]) => !q || (l + ' ' + d + ' ' + k).toLowerCase().includes(q));
    if (q) { const byName = kd => (kd[1].toLowerCase().includes(q) ? 0 : 1); shown.sort((a, b) => byName(a) - byName(b)); } // "link" + Enter adds a link, not Paste, which only mentions one
    let group = null;
    for (const kd of shown) { if (!q && kd[3] !== group) { group = kd[3]; list.append(h('div', { class: 'fmg' }, group)); } list.append(row(kd)); }
    if (!shown.length) list.append(h('div', { class: 'fmnone' }, 'Nothing matches.'));
    syncRows();
  };
  drawChips(); fill();
  const where = inside ? (c.kind === 'group' ? 'Add to this group' : 'Add to this slide') : 'Add';
  const menu = h('div', { class: 'fmenu imenu addmenu', role: 'dialog', 'aria-label': where, tabindex: -1 },
    h('div', { class: 'fmh' }, h('b', {}, where), h('p', {}, inside ? 'Goes inside, so it moves and shows with it.' : c ? 'Goes next to this card, joined by a line.' : 'Goes where you opened this menu.')), search, chips, hint, list, say);
  const pop = popover(anchor, menu);
  const stayInside = () => { if (pop.classList.contains('sheetpop')) return; const y = parseFloat(pop.style.top) || 0; pop.style.top = Math.max(8, Math.min(y, innerHeight - 8 - pop.offsetHeight)) + 'px'; };
  if (spot) { const again = () => { if (!pop.isConnected) return removeEventListener('resize', again); if (!pop.classList.contains('sheetpop')) placePop(pop, spot, pop._side, { alignRight: spot.left > innerWidth / 2 }); }; addEventListener('resize', again); } // from a card, the board keeps it in place
  search.addEventListener('input', fill);
  (matchMedia('(hover: none) and (pointer: coarse)').matches ? menu : search).focus({ preventScroll: true }); // on a phone the on-screen keyboard would cover the sheet: tap the search to type
  pop.addEventListener('keydown', e => {
    if (e.isComposing) return;
    const el = document.activeElement, rows = [...list.querySelectorAll('.fmi')], tops = chips.hidden ? [] : [...chips.children];
    const holder = el.closest('.fmrow'), n = holder ? rows.indexOf(holder.querySelector('.fmi')) : -1, t = tops.indexOf(el), bare = !e.ctrlKey && !e.metaKey && !e.altKey;
    const to = x => { e.preventDefault(); if (x) x.focus(); };
    if (e.key === 'Escape') { e.preventDefault(); pop.remove(); const back = [anchor, before].find(x => x && x.isConnected && x !== document.body && x.tabIndex >= 0); if (back) back.focus({ preventScroll: true }); else if (el.blur) el.blur(); return; }
    if (bare) e.stopPropagation(); // a letter, Tab or Delete here is for this menu, not for the board under it
    if (e.key === 'ArrowDown') to(n < 0 ? rows[0] : rows[(n + 1) % rows.length]);
    else if (e.key === 'ArrowUp') to(n > 0 ? rows[n - 1] : n === 0 ? tops[0] || search : t >= 0 ? search : rows[rows.length - 1]);
    else if (e.key === 'ArrowRight' && el !== search) { if (t >= 0) to(tops[(t + 1) % tops.length]); else if (holder) to(holder.querySelector('.fmpin')); }
    else if (e.key === 'ArrowLeft' && el !== search) { if (t >= 0) to(tops[(t - 1 + tops.length) % tops.length]); else if (holder) to(holder.querySelector('.fmi')); }
    else if (e.key === 'Enter' && el === search) { e.preventDefault(); if (rows[0]) run(rows[0].dataset.kind); }
    else if (bare && /^[1-9]$/.test(e.key) && !search.value && chipKinds()[e.key - 1]) { e.preventDefault(); if (!e.repeat) run(chipKinds()[e.key - 1]); }
    else if (bare && e.key.toLowerCase() === 'p' && el !== search && (holder || el.dataset.chip)) { e.preventDefault(); if (!e.repeat) togglePin(holder ? holder.dataset.row : el.dataset.chip); }
    else if (bare && e.key.length === 1 && e.key !== ' ' && el !== search) search.focus(); // any other letter searches, wherever you are in the menu
  });
  return pop;
}
const openInsertMenu = (id, anchor) => openAddMenu(id, anchor); // older name, kept for callers and tests
/** Add menu opened on the canvas: put the new card at that spot. */
function addAtPoint(pt, kind) {
  const x = Math.max(0, Math.round(pt.x)), y = Math.max(0, Math.round(pt.y));
  checkpoint();
  if (kind === 'paste') return pasteAt({ x, y });
  if (kind === 'video') {
    return askUrl('Add a video', 'Paste a YouTube or video address (https://…)').then(u => {
      if (!u) return;
      const n = makeCard('link', cur, Object.assign({ w: 360, url: u, title: readableTitle(u) }, freeNear(cur, x, y, 360, 260))); save(); selected = n.id; render(); showNew(n.id); if (!n.img) fillPreview(n);
    });
  }
  addCard(kind, x, y, kind === 'board' ? { title: '' } : {});
}
async function pasteAt(spot) {
  const cb = navigator.clipboard;
  try {
    if (cb && cb.read) {
      for (const it of await cb.read()) { const img = it.types.find(t => t.startsWith('image/')); if (img) { const b = await it.getType(img); return addImages([new File([b], 'pasted.' + (img.split('/')[1] || 'png'), { type: img })], spot); } }
    }
    const t = cb && cb.readText ? await cb.readText() : null;
    if (t && t.trim()) return addFromText(t, spot);
    return toast('Nothing to paste. Copy a link, a picture or some text first.');
  } catch { toast('Your browser didn’t allow reading the clipboard. Press Ctrl+V on the board instead.'); }
}
function insertSpot(id) { // where a new card goes: inside a slide/group, otherwise below the card
  const c = S.cards[id], r = rectOf(id) || { x: c.x, y: c.y, w: c.w, h: c.h || 100 };
  if (c.type === 'frame') {
    const inside = children(cur).filter(k => k.id !== id && k.type !== 'frame').map(k => rectOf(k.id)).filter(k => k && k.x >= r.x && k.y >= r.y && k.x < r.x + r.w && k.y < r.y + r.h);
    const y = inside.length ? Math.max(...inside.map(k => k.y + k.h)) + 24 : r.y + 56;
    return { x: r.x + 32, y: Math.min(y, r.y + Math.max(56, r.h - 120)), inside: true };
  }
  const right = Object.values(S.conns).filter(k => k.from === id).map(k => rectOf(k.to)).filter(k => k && k.x >= r.x + r.w);
  return { x: r.x + r.w + 90, y: right.length ? Math.max(...right.map(k => k.y + k.h)) + 24 : r.y, inside: false }; // to the right, under any ideas already there
}
// ＋ → Paste: whatever is on the clipboard becomes the right card (link, picture, list, table or note), next to this card
let pasteTarget = null; // set when the browser won't let us read the clipboard: the next Ctrl+V lands here instead
async function pasteInto(id, data) { // data: { files: [File], text: string }
  const spot = insertSpot(id), before = new Set(Object.keys(S.cards));
  if (data.files && data.files.length) { pendingImageFrom = spot.inside ? null : id; await addImages(data.files, spot); return true; }
  const text = (data.text || '').trim(); if (!text) return false;
  addFromText(text, spot);
  await new Promise(r => setTimeout(r, 0));
  const added = Object.keys(S.cards).filter(k => !before.has(k)).map(k => S.cards[k]);
  if (!spot.inside && added.length && added.length <= 12 && !added.some(c => c.type === 'frame')) {
    added.forEach(n => addConn(id, n.id, connStyleFrom(id))); save(); render();
  }
  if (added.length === 0 && /^https?:/i.test(text)) return true; // a link card can still be on its way (address check)
  return added.length > 0;
}
async function pasteFrom(id) {
  const cb = navigator.clipboard;
  try {
    if (cb && cb.read) {
      const items = await cb.read();
      for (const it of items) {
        const img = it.types.find(t => t.startsWith('image/'));
        if (img) { const b = await it.getType(img); return pasteInto(id, { files: [new File([b], 'pasted.' + (img.split('/')[1] || 'png'), { type: img })] }); }
      }
      for (const it of items) if (it.types.includes('text/plain')) { const t = await (await it.getType('text/plain')).text(); if (await pasteInto(id, { text: t })) return; }
      return toast('Nothing to paste. Copy a link, a picture or some text first.');
    }
    if (cb && cb.readText) { const t = await cb.readText(); if (await pasteInto(id, { text: t })) return; return toast('Nothing to paste. Copy a link, a picture or some text first.'); }
    throw new Error('no clipboard');
  } catch {
    pasteTarget = { id, until: Date.now() + 20000 };
    toast('Your browser didn’t allow reading the clipboard. Press Ctrl+V now and it lands next to this card.');
  }
}
function insertFrom(id, kind) {
  const c = S.cards[id]; if (!c) return;
  if (kind === 'heading' || kind === 'sub') {
    select(id); const el = canvas().querySelector(`.card[data-id="${id}"]`); if (!el) return;
    const t = el.querySelector(kind === 'sub' ? '.nsub' : '.nhead');
    if (kind === 'sub' && !(c.sub || (c[c.type === 'note' ? 'title' : 'heading'] || '').trim())) el.classList.add('wantsub');
    if (kind === 'heading') el.classList.add('wanthead'); // a link or picture shows its empty heading line only when you ask for it
    if (t) { t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length); }
    return;
  }
  if (kind === 'paste') return pasteFrom(id);
  const spot = insertSpot(id);
  if (!spot.inside) Object.assign(spot, freeNear(cur, spot.x, spot.y, { board: 180, link: 300, video: 360, image: 280 }[kind] || 240, 120, null, false)); // never on top of another card
  const done = n => { if (!spot.inside) addConn(id, n.id, connStyleFrom(id)); save(); selected = n.id; render(); focusCard(n.id); showNew(n.id); };
  if (kind === 'image') { pendingImagePos = { x: spot.x, y: spot.y }; pendingImageFrom = spot.inside ? null : id; $('#fileIn').click(); return; }
  if (kind === 'link' || kind === 'video') {
    askUrl(kind === 'video' ? 'Add a video' : 'Add a link', kind === 'video' ? 'Paste a YouTube or video address (https://…)' : 'Paste a web address (https://…)').then(u => {
      if (!u) return;
      const n = makeCard('link', cur, { x: spot.x, y: spot.y, w: kind === 'video' ? 360 : 300, url: u, title: readableTitle(u) });
      done(n); if (!n.img) fillPreview(n);
    });
    return;
  }
  const props = { x: Math.round(spot.x), y: Math.round(spot.y) };
  if (kind === 'note') Object.assign(props, { w: 240, text: '' }), setTimeout(() => { if (noteEmpty(S.cards[selected])) freshNotes.add(selected); }, 0);
  if (kind === 'todo') Object.assign(props, { w: 240 });
  if (kind === 'board') Object.assign(props, { title: '' });
  done(makeCard(kind, cur, props));
}
/* #62: a board card previews its first four cards (top-to-bottom, then left-to-right) in a 2×2 grid on a soft tint
   of the board's colour, with the emoji as a small badge. Built only when the card is built, and cardEl only runs for
   cards in view (big boards are virtualised). Each preview is cached by board id plus a short signature of what it
   shows, so scrolling back and forth reuses it. Nothing is fetched: link minis show the site's first letter, and only
   pictures kept inside Ideaspace (data: or blob:) are shown; other pictures get a drawn picture shape. */
const BPV_CACHE = new Map(); // board id -> { key, node }
const bpvLine = s => String(s || '').split('\n').map(x => x.replace(/^#+\s*/, '').trim()).find(Boolean) || '';
function bpvMini(k) {
  const m = (kind, ...kids) => h('div', { class: 'mini mini-' + kind, dataset: { kind } }, ...kids);
  if (k.type === 'note') { const d = m('note', h('span', {}, bpvLine(k.title) || bpvLine(k.text) || ' ')); d.style.background = NOTE_COLORS[k.color] || NOTE_COLORS.white; return d; }
  if (k.type === 'link') { const host = hostOf(k.url) || ''; return m('link', h('b', { class: 'mletter' }, (host[0] || '↗').toUpperCase()), h('span', {}, k.title || host || k.url || 'Link')); }
  if (k.type === 'image') { const ok = /^(data:image\/|blob:)/.test(k.src || ''); return m('image', ok ? h('img', { src: k.src, alt: '', loading: 'lazy', decoding: 'async', draggable: false }) : h('i', { class: 'mpic', 'aria-hidden': 'true' })); }
  if (k.type === 'todo') return m('todo', ...(k.items || []).slice(0, 2).map(it => h('span', { class: 'mtd' + (it.d ? ' done' : '') }, h('i', { 'aria-hidden': 'true' }), it.t || ' ')), (k.items || []).length ? null : h('span', {}, k.title || 'To-do'));
  if (k.type === 'board') return m('board', h('i', { class: 'mstack', 'aria-hidden': 'true' }), h('span', {}, k.title || 'Board'));
  return m(k.type, h('span', {}, bpvLine(k.text) || ''));
}
function boardPreview(c, kids) {
  kids = (kids || children(c.id)).filter(k => k.type !== 'frame' && k.type !== 'draw').sort((a, b) => (a.y || 0) - (b.y || 0) || (a.x || 0) - (b.x || 0)).slice(0, 4);
  const key = (c.color || '') + '|' + (c.icon || '') + '|' + kids.map(k => [k.id, k.type, k.color, k.title, bpvLine(k.text), k.url, k.type === 'image' ? (k.src || '').length + (k.src || '').slice(-24) : '', k.items && k.items.slice(0, 2).map(i => (i.d ? 1 : 0) + i.t).join('/')].join('~')).join('^');
  const hit = BPV_CACHE.get(c.id); if (hit && hit.key === key) return hit.node.cloneNode(true);
  const node = h('div', { class: 'tile bpv' + (kids.length ? '' : ' empty'), title: 'Open board' },
    kids.length ? h('div', { class: 'bpv-grid' }, ...kids.map(bpvMini)) : h('span', { class: 'bpv-empty' }, 'Empty board'),
    c.icon ? h('span', { class: 'bpv-badge', 'aria-hidden': 'true' }, c.icon) : null);
  node.style.setProperty('--bc', c.color || 'var(--sel-bg)');
  BPV_CACHE.set(c.id, { key, node }); return node.cloneNode(true);
}
/** #129: a shape keeps its own fill in both themes, so its text follows the fill, not the theme: 'light', 'dark', or null without a fill. */
function fillTone(f) { if (!f || f === 'none' || f === 'transparent') return null; const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(f), x = m && (m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]); return x && luminance('#' + x) < 0.18 ? 'dark' : 'light'; }
/** #133: how wide a note must be for its first line and the "Note" tag to stand side by side, in px (0: a heading is there, which leaves the tag its own room).
 *  Worked out from the letters, like the maps' boxes, so no card has to be measured; skin.css hides the tag on a narrower card. */
function noteTagNeeds(c) {
  if (String(c.title || '').trim() || String(c.sub || '').trim()) return 0;
  const raw = String(c.text || '').split('\n')[0].slice(0, 200), big = /^#{1,3} /.test(raw), line = raw.trim(); if (!line) return 0;
  const k = (c.tsize || 15) / 15 * (big ? 1.5 : 1) * (c.font && c.font !== 'sans' ? 1.2 : 1), tw = [...line].reduce((a, ch) => a + mpCw(ch) * k, 0), side = 52; // side: the tag, its margin and a gap
  const al = partAlign(c, String(c.text || '').split('\n').findIndex(l => l.trim()));
  return al === 'right' ? 9999 : Math.ceil(al === 'center' ? tw + 2 * side : 16 + tw + side);
}
function cardEl(c) {
  const el = h('div', { class: 'card ' + c.type + (selected === c.id ? ' sel' : ''), dataset: { id: c.id, type: c.type, kind: c.kind || '' }, style: `left:${c.x}px;top:${c.y}px;width:${c.w}px;z-index:${c.type === 'frame' ? 0 : (c.z || 1)}` });
  if (canvas().style.getPropertyValue('--iz') !== String(1 / zoom)) izOn(el);
  const ta = (key, ph) => {
    const t = h('textarea', { rows: 1, placeholder: ph, value: c[key] || '' });
    t.addEventListener('input', () => { if (c.la && key === 'text' && c.type === 'note') { const la = shiftAlign(c.la, c.text, t.value); if (la) c.la = la; else delete c.la; } c[key] = t.value; grow(t); save(); });
    if (c.type === 'note' || c.type === 'shape') t.addEventListener('keydown', e => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); t.blur(); addChild(c.id); } }); // mind map: Tab adds a connected idea
    return t;
  };
  if (c.type === 'note') {
    el.style.backgroundColor = NOTE_COLORS[c.color] || '#fff'; // colour only: the paper shading is in the CSS (#104)
    const t = ta('text', 'Start typing…'), md = h('div', { class: 'md' });
    const [hd, sb] = headFields(c, t);
    el.append(hd, sb, t, md);
    const mdUp = el.mdUp = () => { const real = hasMd(c.text), on = real || lineAligned(c); el.classList.toggle('hasmd', on); md.classList.toggle('mdpl', on && !real); md.innerHTML = on ? mdHtml(c.text, c) : ''; };
    mdUp(); t.addEventListener('input', mdUp);
    const tagUp = () => el.style.setProperty('--tag-needs', noteTagNeeds(c) + 'px'); tagUp(); el.addEventListener('input', tagUp); // #133
  } else if (c.type === 'link') {
    const host = hostOf(c.url), url = safeUrl(c.url), busy = PV_BUSY.has(c.id);
    const letter = () => h('b', { class: 'lk-fl', 'aria-hidden': 'true' }, (host[0] || '↗').toUpperCase()); // #64: when the site's icon fails
    el.append(...headFields(c));
    if (ytId(c.url)) el.append(ytBox(ytId(c.url)));
    else if (safeUrl(c.img) || /^data:image\//.test(c.img || '')) el.append(h('img', { class: 'lk-img ' + picFade(c.img), decoding: picNow(c.img), src: c.img, alt: '', draggable: false, referrerPolicy: 'no-referrer', onload() { picSeen(c.img); this.classList.add('ld'); sizeCanvas(); }, onerror() { this.remove(); sizeCanvas(); } }));
    else if (busy) el.append(h('div', { class: 'lk-skel lk-skimg', role: 'img', 'aria-label': 'Getting a preview…' })); // #64: a skeleton the size of the preview
    el.append(h('div', { class: 'lk' },
      h('div', { class: 'lk-top', title: c.url || '' }, url && favicon(url) ? h('img', { src: favicon(url), alt: '', referrerPolicy: 'no-referrer', onerror() { this.replaceWith(letter()); } }) : letter(), h('span', {}, host || c.url || ''),
        busy ? h('span', { class: 'lk-status', role: 'status' }, 'Getting the preview…') : null), // the domain; the full address on hover. #91: the card says it is working, in this row so its height stays the same
      busy && !c.title ? h('div', { class: 'lk-skel lk-sktitle', 'aria-hidden': 'true' }) : h('a', { class: 'lk-title', href: url || null, 'aria-disabled': url ? null : 'true', target: '_blank', rel: 'noopener noreferrer', title: atQuote(url) ? 'Opens the page at this quote, in a browser tab' : 'Click to view inside Ideaspace · Ctrl+click opens a browser tab', onclick(e) { if (!url) { e.preventDefault(); return; } if (atQuote(url) || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); openViewer(url, c.title); } }, c.title || c.url || 'Link'),
      busy && !c.desc ? h('div', { class: 'lk-skel lk-sklines', 'aria-hidden': 'true' }, h('i'), h('i')) : c.desc ? h('div', { class: 'lk-desc' }, c.desc) : null,
      refLine(c),
      ta('text', 'Add a note…')));
  } else if (c.type === 'todo') {
    const box = h('div', { class: 'td' });
    const title = h('input', { class: 'plain tt', value: c.title || '', placeholder: 'To-do list' });
    title.addEventListener('input', () => { c.title = title.value; save(); });
    box.append(title);
    c.items.forEach((it, idx) => {
      const cb = h('input', { type: 'checkbox', checked: !!it.d });
      // #109: a one-row text area that wraps and grows, so long tasks never get cut at the card edge; Enter still adds a task
      const tx = h('textarea', { class: 'plain tdx', rows: 1, placeholder: 'Task', 'aria-label': 'Task' }); // spellcheck follows Settings, from <body>
      tx.value = it.t || '';
      const row = h('div', { class: 'td-item' + (it.d ? ' done' : '') }, cb, tx, h('button', { class: 'x', title: 'Remove', onclick: () => { c.items.splice(idx, 1); save(); rerender(c.id); } }, lic('close')));
      cb.addEventListener('change', () => { it.d = cb.checked; row.classList.toggle('done', it.d); save(); });
      tx.addEventListener('input', () => { if (/\n/.test(tx.value)) tx.value = tx.value.replace(/\s*\n+\s*/g, ' '); it.t = tx.value; grow(tx); save(); });
      tx.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); c.items.splice(idx + 1, 0, { id: uid(), t: '', d: false }); save(); rerender(c.id, idx + 1); }
        if (e.key === 'Backspace' && !tx.value) { e.preventDefault(); c.items.splice(idx, 1); save(); rerender(c.id, Math.max(0, idx - 1)); }
      });
      box.append(row);
    });
    const add = h('input', { class: 'plain add', placeholder: '+ Add a task' });
    add.addEventListener('keydown', e => { if (e.key === 'Enter' && add.value.trim()) { c.items.push({ id: uid(), t: add.value.trim(), d: false }); save(); rerender(c.id, 'add'); } });
    box.append(add);
    el.append(box);
  } else if (c.type === 'board') {
    const title = h('input', { class: 'plain bt', value: c.title || '', placeholder: 'Board name' });
    title.addEventListener('input', () => { c.title = title.value; save(); });
    title.addEventListener('keydown', e => { if (e.key === 'Enter') title.blur(); });
    const kids = children(c.id); el.append(boardPreview(c, kids), title, h('div', { class: 'meta' }, countText(c.id, kids)));
  } else if (c.type === 'image') {
    const ref = refLine(c); if (ref) ref.classList.add('im-ref');
    el.append(...[...headFields(c), h('div', { class: 'img' }, cardPicture(c), ta('text', 'Add a caption…')), ref].filter(Boolean));
  } else if (c.type === 'shape') {
    if (c.kind !== 'text') { el.style.height = c.h + 'px'; el.append(shapeSvg(c)); }
    const t = ta('text', c.kind === 'text' ? 'Type here' : ''), tone = c.kind === 'text' ? null : fillTone(c.fill); if (tone) el.dataset.fill = tone; // #129
    t.style.cssText = `font-size:${c.fs || 16}px;color:${c.kind === 'text' ? c.stroke : tone === 'dark' ? 'var(--c-cream)' : '#1e1e1e'};text-align:${c.kind === 'text' ? 'left' : 'center'};font-family:${c.sketch ? 'var(--hand)' : 'inherit'};font-weight:${c.bold ? 700 : 400}`;
    el.append(h('div', { class: 'stext' }, t));
  } else if (c.type === 'frame') {
    el.style.height = c.h + 'px';
    const title = h('input', { class: 'plain', value: c.title || '', placeholder: 'Slide title' });
    title.addEventListener('input', () => { c.title = title.value; save(); });
    title.addEventListener('keydown', e => { if (e.key === 'Enter') title.blur(); });
    if (c.kind === 'group') { const col = c.color || GROUP_COLORS[0]; el.classList.add('grp'); el.style.setProperty('--gc', col); title.placeholder = 'Name this group';
      el.append(h('div', { class: 'ftitle', title: 'Drag to move the group and everything in it' }, h('span', { class: 'gico' }, c.locked ? '🔒' : '▣'), title)); }
    else el.append(h('div', { class: 'ftitle', title: 'Drag to move the frame and everything in it' }, h('span', { class: 'fno' }, '▶ ' + slideNo(c)), title));
  } else if (c.type === 'draw') {
    el.style.height = Math.round(c.w * c.vh / c.vw) + 'px';
    const s = sv('svg', { viewBox: `0 0 ${c.vw} ${c.vh}`, width: '100%', height: '100%', preserveAspectRatio: 'none' });
    s.append(sv('path', { d: smoothPath(c.pts), stroke: c.color, 'stroke-width': c.size, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }));
    el.append(s);
  }
  if (!['board', 'frame', 'draw'].includes(c.type)) {
    el.classList.add('hascnh');
    for (const [d, where] of [['t', 'above'], ['r', 'to the right'], ['b', 'below'], ['l', 'to the left']])
      el.append(h('div', { class: 'cnh ' + d, 'data-dir': d, title: `Click to add an idea ${where} · drag to another card to connect` }, '+'));
  }
  if (c.type !== 'draw' && !c.locked) {
    el.append(h('button', { class: 'cplus', type: 'button', title: c.type === 'frame' ? 'Add to this ' + (c.kind === 'group' ? 'group' : 'slide') : 'Add a heading, note, link, image, video…', 'aria-label': 'Add something', 'aria-haspopup': 'menu', onclick: e => { e.stopPropagation(); openInsertMenu(c.id, e.currentTarget); } }, '+'));
    if (c.type !== 'frame') el.append(h('div', { class: 'grip', title: 'Drag to move', 'aria-hidden': 'true' }));
  }
  if (c.type !== 'board' && !c.locked) el.append(h('div', { class: 'rz', title: 'Resize' }));
  if (c.locked) { el.classList.add('locked'); el.querySelectorAll('textarea, input').forEach(i => i.readOnly = true); if (c.type !== 'frame') el.append(h('span', { class: 'lockb', title: 'Locked' }, lic('lock'))); }
  styleCard(el, c);
  if (selected === c.id) el.append(...edgeGrips(c), toolbar(c));
  return el;
}
/** #124: a picture card's picture, or "Picture is on your other device" when it isn't here (a web picture stays a web picture). */
function cardPicture(c) {
  const make = src => h('img', { class: picFade(src), decoding: picNow(src), src, alt: '', draggable: false, onload() { picSeen(src); this.classList.add('ld'); sizeCanvas(); }, onerror() { if (/^blob:/.test(src)) this.replaceWith(missingPicture(null, make, c.text)); else this.classList.add('ld'); } });
  return pictureEl(c.src, make, c.heading || c.text);
}
function rerender(id, focus) {
  const old = canvas().querySelector(`.card[data-id="${id}"]`); if (!old) return;
  const n = cardEl(S.cards[id]); old.replaceWith(n); n.querySelectorAll('textarea').forEach(grow);
  if (focus === 'add') n.querySelector('.add').focus({ preventScroll: true });
  else if (typeof focus === 'number') { const r = n.querySelectorAll('.td-item .tdx')[focus]; r && r.focus({ preventScroll: true }); }
  sizeCanvas();
}

/* --- selection & toolbar --- */
/** Notes you just added (and haven't typed in yet). One you leave empty — click away, or pick another card — isn't kept. */
const freshNotes = new Set();
const noteEmpty = c => c && c.type === 'note' && !['text', 'title', 'sub'].some(k => String(c[k] || '').trim());
function dropIfEmptyNote(id) {
  if (!freshNotes.has(id)) return false;
  const c = S.cards[id]; if (c && !noteEmpty(c)) { freshNotes.delete(id); return false; }
  freshNotes.delete(id); if (!c) return false;
  const a = document.activeElement; if (a && a.closest && a.closest(`.card[data-id="${CSS.escape(id)}"]`)) return false; // still typing in it
  purge([id]); save(); setTimeout(() => { if (!S.cards[id]) { const el = canvas().querySelector(`.card[data-id="${CSS.escape(id)}"]`); if (el) el.remove(); drawConns(); queueOverlays(); } }, 0);
  return true;
}
function select(id) {
  if (id && selConn) { selConn = null; drawConns(); }
  if (selected === id) return;
  const prev = selected; selected = id;
  if (prev && prev !== id && freshNotes.has(prev)) setTimeout(() => { if (selected !== prev) dropIfEmptyNote(prev); }, 0); if (styleFor && styleFor !== id) styleFor = null; // the style popover belongs to one card
  if (id) ensureCardEl(id);
  [prev, id].forEach(x => { if (!x) return; const el = canvas().querySelector(`.card[data-id="${x}"]`); if (!el) return; izOn(el).classList.toggle('sel', x === id); const tb = el.querySelector('.ctb'); tb && tb.remove(); el.querySelectorAll(':scope > .rze').forEach(e => e.remove()); if (x === id) el.append(...edgeGrips(S.cards[x]), toolbar(S.cards[x])); });
  renderStyle(); queueOverlays();
  if ([prev, id].some(x => x && S.cards[x] && ['note', 'link', 'image'].includes(S.cards[x].type))) queueDraw();
}
/* #164: the sides of the selected card can be dragged to resize it, all the way down (the corner of a tall note is far off
   screen). A note's height follows its text, so only slides, groups and shapes have a bottom edge too. */
function edgeGrips(c) {
  if (c.type === 'board' || c.locked) return [];
  return (sizesBoth(c) ? ['l', 'r', 'b'] : ['l', 'r']).map(d => h('div', { class: 'rz rze ' + d, 'data-edge': d, title: 'Drag to resize', 'aria-hidden': 'true' }));
}
const sizesBoth = c => c.type === 'frame' || (c.type === 'shape' && c.kind !== 'text');
function toolbar(c) {
  /* #91: one slim row. [colour ▾] | [Aa ▾] [B] [align ▾] | [··· More], plus each kind's own main actions
     (board: Open, icon; link: View, Open; frame: Present and slide order; group: Ungroup). The rest is in ···,
     Delete last. Colours, align and frame sizes open small popovers. On-state is the selection tint, never ember. */
  const tb = h('div', { class: 'ctb' });
  const sep = () => h('span', { class: 'tsep', 'aria-hidden': 'true' });
  const upd = (k, v) => { c[k] = v; save(); rerender(c.id); };
  const keep = { onpointerdown: e => e.preventDefault() }; // keeps the caret in the text while typing
  let popEl = null;
  const closePop = () => { if (popEl) { popEl.remove(); popEl = null; } };
  const openPop = (anchor, body) => { closePop(); popEl = popover(anchor, body); const typing = anchor.closest('.card.typing') || (anchor.closest('#cardRail') && canvas().querySelector('.card.sel.typing')); if (typing) popEl.addEventListener('pointerdown', e => e.preventDefault()); else { const f = popEl.querySelector('button.on, button, select, input'); f && f.focus({ preventScroll: true }); } return popEl; }; // while typing, the caret stays in the text
  const dots = (list, curVal, fn, title) => list.map(col => h('button', { type: 'button', class: 'dot' + (curVal === col ? ' on' : ''), title: title + (col === 'none' ? ': none' : ''), 'aria-label': title + ' ' + (col === 'none' ? 'none' : col), 'aria-pressed': String(curVal === col), style: col === 'none' ? 'background-image:linear-gradient(135deg,#fff 45%,#e03131 47%,#e03131 53%,#fff 55%)' : `background-color:${col}`, onclick: () => { closePop(); fn(col); } }));
  const drow = (label, els) => h('div', { class: 'dotrow' }, label ? h('span', { class: 'dlab' }, label) : null, ...els);
  const colourBtn = (cur, title, rows) => { const b = h('button', { type: 'button', class: 'tbcol', title, 'aria-label': title, 'aria-haspopup': 'true', onclick: () => openPop(b, h('div', { class: 'menu ctbpop', role: 'group', 'aria-label': title }, ...rows())) }, h('span', { class: 'cdot', style: `background:${cur || 'transparent'}` })); return b; };
  const pickTint = (by, fn) => k => { closePop(); fn(k); };
  // main actions per kind
  if (c.type === 'board') {
    tb.append(h('button', { type: 'button', title: 'Open this board', onclick: () => openBoard(c.id) }, 'Open'));
    const ib = h('button', { onclick: () => { const ex = tb.querySelector('.icons'); if (ex) return ex.remove(); tb.append(h('div', { class: 'icons' }, ICONS.map(ic => h('button', { onclick: () => { c.icon = ic; save(); rerender(c.id); } }, ic)))); } }, c.icon, lic('caret'));
    tb.append(ib, colourBtn(c.color, 'Colour', () => [drow(null, tintDots(String(c.color || '').toUpperCase(), 2, pickTint(2, col => upd('color', col))))]));
  }
  if (c.type === 'note') tb.append(colourBtn(NOTE_COLORS[c.color || 'white'], 'Colour', () => [drow(null, tintDots(c.color || 'white', 0, pickTint(0, k => upd('color', k))))]));
  if (c.type === 'draw') tb.append(colourBtn(c.color, 'Colour', () => [drow(null, dots(INK, c.color, v => upd('color', v), 'Colour'))]));
  if (c.type === 'shape') {
    const KINDS = [['rect', '▭', 'Rectangle'], ['diamond', '◇', 'Diamond'], ['ellipse', '◯', 'Ellipse'], ['text', 'T', 'Text only']], k0 = KINDS.find(k => k[0] === (c.kind || 'rect')) || KINDS[0];
    const kb = h('button', { type: 'button', title: 'Shape: ' + k0[2], 'aria-label': 'Shape: ' + k0[2], 'aria-haspopup': 'true', onclick: () => openPop(kb, h('div', { class: 'menu ctbpop', role: 'group', 'aria-label': 'Shape' }, drow(null, KINDS.map(([k, ic, t]) => h('button', { type: 'button', class: c.kind === k ? 'on' : '', title: t, 'aria-label': t, 'aria-pressed': String(c.kind === k), onclick: () => { closePop(); if (k !== 'text' && !c.h) c.h = 100; upd('kind', k); } }, ic))))) }, k0[1], h('span', { class: 'tbcaret', 'aria-hidden': 'true' }, lic('caret')));
    tb.append(kb, colourBtn(c.stroke, 'Colours', () => [drow('Line and text', dots(INK.slice(0, 5), c.stroke, v => upd('stroke', v), 'Line colour')), c.kind !== 'text' ? drow('Fill', dots(FILLS, c.fill, v => upd('fill', v), 'Fill')) : null]), sep(),
      h('button', { type: 'button', class: c.bold ? 'on' : '', title: 'Bold', 'aria-label': 'Bold', 'aria-pressed': String(!!c.bold), onclick: () => upd('bold', !c.bold) }, h('b', {}, 'B')),
      h('button', { type: 'button', title: 'Text size', 'aria-label': 'Text size', onclick: () => { const z = [14, 16, 20, 28, 40]; upd('fs', z[(z.indexOf(c.fs) + 1) % z.length] || 16); } }, 'Aa'));
  }
  if (c.type === 'frame' && c.kind === 'group') {
    tb.append(colourBtn(c.color || GROUP_COLORS[0], 'Group colour', () => [drow(null, GROUP_COLORS.map(col => h('button', { type: 'button', class: 'dot' + ((c.color || GROUP_COLORS[0]) === col ? ' on' : ''), style: `background-color:${col}`, title: 'Group colour', 'aria-label': 'Group colour ' + col, onclick: () => { closePop(); upd('color', col); } })))]),
      h('button', { type: 'button', title: 'Remove the group box (keeps everything in it)', onclick: () => ungroup(c) }, 'Ungroup'));
  } else if (c.type === 'frame') {
    const SZ = [['16:9', 960, 540], ['4:3', 800, 600], ['1:1', 700, 700], ['A4', 842, 595]], s0 = SZ.find(z => c.w === z[1] && c.h === z[2]);
    const szb = h('button', { type: 'button', title: 'Frame size', 'aria-label': 'Frame size', 'aria-haspopup': 'true', onclick: () => openPop(szb, h('div', { class: 'menu ctbpop', role: 'group', 'aria-label': 'Frame size' }, drow(null, SZ.map(([t, w, hh]) => h('button', { type: 'button', class: c.w === w && c.h === hh ? 'on' : '', title: 'Frame size ' + t, onclick: () => { closePop(); c.w = w; c.h = hh; save(); rerender(c.id); } }, t))))) }, s0 ? s0[0] : 'Size', h('span', { class: 'tbcaret', 'aria-hidden': 'true' }, lic('caret')));
    tb.append(h('button', { type: 'button', title: 'Present from this frame', onclick: () => present(c.id) }, ...il('present', 'Present')),
      h('button', { type: 'button', title: 'Earlier slide', 'aria-label': 'Earlier slide', onclick: () => moveFrameOrder(c, -1) }, lic('chevL')), h('span', { class: 'tbslide' }, 'Slide ' + slideNo(c)), h('button', { type: 'button', title: 'Later slide', 'aria-label': 'Later slide', onclick: () => moveFrameOrder(c, 1) }, lic('chevR')), szb);
  }
  if (c.type === 'link' && safeUrl(c.url)) tb.append(
    h('button', { type: 'button', title: 'View the page inside Ideaspace', onclick: () => openViewer(c.url, c.title) }, ...il('eye', 'View')),
    h('button', { type: 'button', title: 'Open in your browser', onclick: () => openExternal(c.url) }, ...il('external', 'Open')));
  // text controls (they stay while you type: .tb-text / .tb-keep)
  if (['note', 'todo', 'link'].includes(c.type)) {
    if (tb.children.length) tb.append(sep());
  tb.append(h('button', { class: 'tbstyle tb-keep' + (styleFor === c.id ? ' on' : ''), title: 'Style: font, size, colour, layers…', 'aria-label': 'Style', 'aria-haspopup': 'dialog', 'aria-expanded': String(styleFor === c.id), onpointerdown: e => { if (c.type !== 'board') e.preventDefault(); }, onclick: () => { if (selected !== c.id) select(c.id); toggleStyle(); } }, lic('palette')));
    const sb = tb.lastChild; sb.classList.add('tb-text'); sb.title = 'Text style: font, size, colour'; sb.setAttribute('aria-label', 'Text style');
    sb.replaceChildren('Aa', h('span', { class: 'tbcaret', 'aria-hidden': 'true' }, lic('caret')));
    if (c.type === 'note') {
      const AL = [['left', 'Left', 'alignL'], ['center', 'Centre', 'alignC'], ['right', 'Right', 'alignR']], a0 = AL.find(x => x[0] === (alignNow(c, null) || c.align || 'left')) || AL[0];
      const noteEl = () => canvas().querySelector(`.card[data-id="${CSS.escape(c.id)}"]`);
      const al = h('button', Object.assign({ type: 'button', class: 'tb-text', title: 'Align: ' + a0[1], 'aria-label': 'Align text: ' + a0[1], 'aria-haspopup': 'true' }, keep), lic(a0[2]), h('span', { class: 'tbcaret', 'aria-hidden': 'true' }, lic('caret')));
      al.onclick = () => { const parts = alignParts(c, noteEl()); openPop(al, h('div', { class: 'menu ctbpop' + (parts.length > 1 ? ' alpop' : ''), role: 'group', 'aria-label': 'Align' }, ...parts.map(([name, keys]) => { const now = alignNow(c, keys); // #181: a row for each part
        return drow(parts.length > 1 ? name : null, AL.map(([v, t, ic]) => h('button', Object.assign({ type: 'button', class: now === v ? 'on' : '', title: parts.length > 1 ? name + ': ' + t : t, 'aria-label': 'Align ' + (parts.length > 1 ? name.toLowerCase() + ': ' : '') + t, 'aria-pressed': String(now === v), onclick: () => { closePop(); setAlign(c, keys, v); save(); showAlign(c, noteEl()); queueOverlays(); const w = alignNow(c, null), s = AL.find(x => x[0] === (w || c.align || 'left')); al.title = 'Align: ' + s[1]; al.setAttribute('aria-label', 'Align text: ' + s[1]); al.firstChild.replaceWith(lic(s[2])); } }, keep), lic(ic)))); }))); };
      tb.append(al);
    }
  if (['note', 'todo', 'link'].includes(c.type)) tb.append(h('button', { class: 'tb-text tbdone', title: 'Done typing (Esc)', onpointerdown: e => e.preventDefault(), onclick: () => { const a = document.activeElement; if (a && a.closest('.card')) a.blur(); } }, 'Done'));
  } else if (!['frame', 'draw', 'board'].includes(c.type)) { // pictures and shapes: their Style (font, size) too
    if (tb.children.length) tb.append(sep());
  tb.append(h('button', { class: 'tbstyle tb-keep' + (styleFor === c.id ? ' on' : ''), title: 'Style: font, size, colour, layers…', 'aria-label': 'Style', 'aria-haspopup': 'dialog', 'aria-expanded': String(styleFor === c.id), onpointerdown: e => { if (c.type !== 'board') e.preventDefault(); }, onclick: () => { if (selected !== c.id) select(c.id); toggleStyle(); } }, lic('palette')));
  }
  // ··· More: everything else, Delete last
  const more = h('button', { type: 'button', class: 'tbmore', title: 'More', 'aria-label': 'More actions', 'aria-haspopup': 'menu', onclick: () => openPop(more, moreMenu()) }, lic('more'));
  function moreMenu() {
    const mi = (icon, label, fn, cls = '') => h('button', { type: 'button', class: 'mitem ' + cls, role: 'menuitem', onclick: () => { closePop(); fn(); } }, il(icon, label));
    const m = h('div', { class: 'menu ctbmenu', role: 'menu', 'aria-label': 'More actions' });
    const sel = moveSelect([c.id]); m.append(h('label', { class: 'mrow' }, h('span', {}, 'Move to'), sel));
    if (!['frame', 'draw'].includes(c.type) && Object.values(S.conns).some(k => k.from === c.id || k.to === c.id))
      [['both', 'Arrange as a mind map'], ['right', 'Arrange as a tree, to the right'], ['down', 'Arrange as a tree, downwards']].forEach(([v, t]) => m.append(mi('layout', t, () => arrangeMap(c.id, v))));
    if (c.kind === 'group') m.append(mi('download', 'Save as template', () => saveGroupTemplate(c)));
    if (c.kind === 'group' && typeof SLIDES_TOOL !== 'undefined' && SLIDES_TOOL) m.append(mi('slides', 'Send to Slides', () => openSendToSlides([c.id], { groupId: c.id })));
    if (c.type === 'link') {
      if (safeUrl(c.url)) m.append(mi('refresh', PV_BUSY.has(c.id) ? 'Getting the preview…' : 'Preview again', () => { if (PV_BUSY.has(c.id)) return; delete c.img; delete c.desc; fillPreview(c, true); }));
      m.append(mi('edit', 'Rename', async () => { const t = await ask('Rename link', 'Title', c.title || readableTitle(c.url)); if (t != null) { c.title = t.trim().slice(0, 200) || readableTitle(c.url); save(); rerender(c.id); } }));
    }
    if (c.type === 'shape') m.append(mi('edit', c.sketch ? 'Clean lines' : 'Hand-drawn style', () => upd('sketch', !c.sketch)));
    if (!['board', 'frame'].includes(c.type)) m.append(mi('duplicate', 'Duplicate', () => duplicateCard(c.id)));
    if (typeof copyCardLink === 'function') m.append(mi('link', 'Copy link', () => copyCardLink(c)));
    m.append(mi(c.locked ? 'lockOn' : 'lock', c.locked ? 'Unlock' : 'Lock', () => { c.locked = !c.locked; save(); rerender(c.id); toast(c.locked ? 'Locked — it won’t move or change' : 'Unlocked'); }));
    if (c.type !== 'frame') {
      m.append(h('hr'));
      [['front', 'Bring to front'], ['up', 'Bring forward'], ['down', 'Send backward'], ['back', 'Send to back']].forEach(([how, t]) => m.append(mi(how === 'down' || how === 'back' ? 'back' : 'front', t, () => cardLayer(c, how))));
      const op = h('input', { type: 'range', min: 10, max: 100, value: Math.round((c.op ?? 1) * 100), 'aria-label': 'Opacity' });
      op.oninput = () => { c.op = op.value / 100; const el = canvas().querySelector(`.card[data-id="${CSS.escape(c.id)}"]`); if (el) el.style.opacity = c.op < 1 ? c.op : ''; };
      op.onchange = () => save();
      m.append(h('label', { class: 'mrow' }, h('span', {}, 'Opacity'), op));
    }
    m.append(h('hr'), mi('trash', 'Delete', () => trashCard(c.id), 'danger'));
    return m;
  }
  // "In N decks" stays in the bar: it tells you something about the card, it isn't an action to tuck away
  if (typeof SLIDES_TOOL !== 'undefined' && SLIDES_TOOL) { const bl = backlinkChip(c.id); if (bl) tb.append(bl); }
  // a locked card says so in the bar (click to unlock); unlocked, Lock is in ···
  if (c.locked) tb.append(h('button', { type: 'button', class: 'tblock', title: 'Locked — click to unlock', 'aria-label': 'Unlock', onclick: () => { c.locked = false; save(); rerender(c.id); toast('Unlocked'); } }, lic('lockOn')));
  if (c.board === 'unsorted') { if (tb.children.length) tb.append(sep()); tb.append(inboxMove([c.id])); }
  if (tb.children.length) tb.append(sep());
  tb.append(more);
  tb.addEventListener('pointerdown', e => e.stopPropagation());
  return tb;
}
/** Layers, one card: front, up (one step), down (one step), back. */
function cardLayer(c, how) {
  if (how === 'back') return cardToBack(c.id);
  if (how === 'front') return cardToFront(c.id);
  const l = children(c.board).filter(k => k.type !== 'frame').sort((a, b) => (a.z || 0) - (b.z || 0)), i = l.indexOf(c), j = i + (how === 'up' ? 1 : -1);
  if (i < 0 || j < 0 || j >= l.length) return;
  const o = l[j]; [c.z, o.z] = [o.z || 0, c.z || 0]; if (c.z === o.z) c.z += how === 'up' ? 1 : -1;
  save(); rerender(c.id); rerender(o.id);
}

/* --- selecting many cards: AutoCAD-style box (blue window → only cards fully inside, green crossing ← anything it touches) --- */
let msel = new Set(), spaceHeld = false;
window.addEventListener('keydown', e => { if (e.code === 'Space' && !(e.target.closest && e.target.closest('textarea, input, select, [contenteditable]'))) { if (!spaceHeld) { spaceHeld = true; document.body.classList.add('spacepan'); } e.preventDefault(); } });
window.addEventListener('keyup', e => { if (e.code === 'Space') { spaceHeld = false; document.body.classList.remove('spacepan'); } });
window.addEventListener('blur', () => { spaceHeld = false; document.body.classList.remove('spacepan'); });
function startBoxSelect(e) {
  e.preventDefault();
  const add = e.shiftKey, base = add ? new Set(msel.size ? msel : selected ? [selected] : []) : new Set();
  const a = canvasPos(e), box = h('div', { class: 'selbox' }); let moved = false, b = a;
  const mv = ev => {
    b = canvasPos(ev);
    if (!moved && Math.hypot(b.x - a.x, b.y - a.y) * zoom < 5) return;
    if (!moved) { moved = true; canvas().append(box); }
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    Object.assign(box.style, { left: x + 'px', top: y + 'px', width: Math.abs(b.x - a.x) + 'px', height: Math.abs(b.y - a.y) + 'px' });
    box.classList.toggle('cross', b.x < a.x);
    autoScroll(ev);
  };
  const up = () => {
    window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    box.remove();
    if (!moved) { if (!add) { setMsel([]); select(null); } return; }
    const L = Math.min(a.x, b.x), T = Math.min(a.y, b.y), R = Math.max(a.x, b.x), B = Math.max(a.y, b.y), crossing = b.x < a.x;
    const hit = children(cur).filter(c => {
      const r = rectOf(c.id); if (!r) return false;
      const inside = r.x >= L && r.y >= T && r.x + r.w <= R && r.y + r.h <= B;
      if (c.type === 'frame') return inside; // a slide is only picked when it is fully inside
      return crossing ? r.x < R && r.x + r.w > L && r.y < B && r.y + r.h > T : inside;
    }).map(c => c.id);
    hit.forEach(id => base.add(id));
    setMsel([...base]);
  };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}
function setMsel(ids) {
  ids = ids.filter(id => S.cards[id] && S.cards[id].board === cur);
  if (ids.length === 1) { msel = new Set(); applyMsel(); return select(ids[0]); }
  msel = new Set(ids); if (ids.length) select(null);
  applyMsel();
}
function applyMsel() {
  for (const id of [...msel]) if (!S.cards[id] || S.cards[id].board !== cur || S.cards[id].trashed) msel.delete(id);
  canvas().querySelectorAll('.card').forEach(el => { const on = msel.has(el.dataset.id); if (on) izOn(el); el.classList.toggle('msel', on); });
  let bar = $('#mselbar');
  if (msel.size < 2) { bar && bar.remove(); return; }
  /* #93: [N selected] [Group] | [··· Lock, Move to, Send to Slides, Delete last] [✕] */
  const mselMore = () => { const ids = [...msel], allLocked = ids.every(id => S.cards[id] && S.cards[id].locked);
    const b = h('button', { type: 'button', class: 'fbtn tbmore', title: 'More', 'aria-label': 'More actions', 'aria-haspopup': 'menu', onclick: () => barPop(b, h('div', { class: 'menu ctbmenu', role: 'menu', 'aria-label': 'More actions' },
      h('label', { class: 'mrow' }, h('span', {}, 'Move to'), moveSelect(ids)),
      barItem(allLocked ? 'lockOn' : 'lock', allLocked ? 'Unlock' : 'Lock', () => lockMany(ids)),
      typeof SLIDES_TOOL !== 'undefined' && SLIDES_TOOL ? barItem('slides', 'Send to Slides', () => openSendToSlides(ids), 'sendsl') : null,
      barItem('sparkle', 'Copy for AI…', () => openCopyForAI(ids)),
      h('hr'), barItem('trash', 'Delete', () => trashMany(ids), 'danger'))) }, lic('more')); return b; };
  const fresh = h('div', { id: 'mselbar', class: 'float slimbar' },
    h('b', {}, msel.size + ' selected'),
    h('button', { class: 'fbtn', title: 'Put them in a named group that moves together (Ctrl+G)', onclick: () => groupSelection() }, ...il('group', 'Group')),
    arrangeBtn(), cur === 'unsorted' ? inboxMove([...msel]) : null,
    h('span', { class: 'tsep', 'aria-hidden': 'true' }), mselMore(),
    h('button', { class: 'fbtn', title: 'Clear the selection (Esc)', 'aria-label': 'Clear the selection', onclick: () => setMsel([]) }, lic('close')));
  bar ? bar.replaceWith(fresh) : $('main').append(fresh);
}
const GROUP_COLORS = ['#d0e4ff', '#d3f2d8', '#fff0b3', '#ffdede', '#e6dcff', '#e4e1dc'];
function groupSelection() { // Dynamo-style group: a named, coloured box; everything inside moves with it
  const ids = (msel.size ? [...msel] : selected ? [selected] : []).filter(id => S.cards[id] && S.cards[id].type !== 'frame');
  if (!ids.length) return toast('Select some cards first (drag a box around them), then press ▣ Group.');
  checkpoint();
  const rs = ids.map(rectOf).filter(Boolean), x1 = Math.min(...rs.map(r => r.x)), y1 = Math.min(...rs.map(r => r.y)), x2 = Math.max(...rs.map(r => r.x + r.w)), y2 = Math.max(...rs.map(r => r.y + r.h));
  const n = children(cur).filter(c => c.kind === 'group').length;
  const g = makeCard('frame', cur, { kind: 'group', title: 'Phase ' + (n + 1), color: GROUP_COLORS[n % GROUP_COLORS.length], x: Math.max(0, Math.round(x1 - 30)), y: Math.max(0, Math.round(y1 - 62)), w: Math.round(x2 - x1 + 60), h: Math.round(y2 - y1 + 92) });
  msel = new Set(); save(); render(); select(g.id);
  setTimeout(() => { const i = canvas().querySelector(`.card[data-id="${g.id}"] .ftitle input`); if (i) { i.focus({ preventScroll: true }); i.select(); } }, 60);
  toast('Grouped — type a name (Phase 1, Session 1, anything). Drag the title bar to move the whole group.');
}
function ungroup(g) { delete S.cards[g.id]; selected = null; save(); render(); toast('Group removed — the cards are still here', 'Undo', () => undo()); }
function lockMany(ids) { const on = !ids.every(id => S.cards[id] && S.cards[id].locked); ids.forEach(id => { if (S.cards[id]) S.cards[id].locked = on; }); save(); render(); toast(on ? `${ids.length} locked — they won’t move or change` : `${ids.length} unlocked`); }
/* #111 Arrange: align, distribute, tidy into a grid, same width. Locked cards stay put. One undo step; the cards
   glide there with flip() (--dur-4), or jump when motion is reduced or more than 40 move. */
function arrangeBtn() {
  const b = h('button', { type: 'button', class: 'fbtn tbarrange', title: 'Arrange: align, distribute, tidy', 'aria-label': 'Arrange', 'aria-haspopup': 'menu', onclick: () => {
    const n = [...msel].filter(id => S.cards[id] && !S.cards[id].locked).length, few = n < 3;
    const it = (icon, label, how, off) => { const x = barItem(icon, label, () => arrangeCards([...msel], how)); x.dataset.arrange = how; if (off) { x.disabled = true; x.title = 'Select 3 or more cards'; } return x; };
    barPop(b, h('div', { class: 'menu ctbmenu', role: 'menu', 'aria-label': 'Arrange' },
      it('alignL', 'Align left', 'left'), it('alignC', 'Align centre', 'centre'), it('alignR', 'Align right', 'right'),
      it('alignT', 'Align top', 'top'), it('alignM', 'Align middle', 'middle'), it('alignB', 'Align bottom', 'bottom'), h('hr'),
      it('distH', 'Distribute horizontally', 'disth', few), it('distV', 'Distribute vertically', 'distv', few), h('hr'),
      it('grid', 'Tidy into a grid', 'grid'), it('sameW', 'Same width', 'width')));
  } }, lic('arrange'), h('span', { class: 'tblab' }, 'Arrange'));
  return b;
}
function arrangePlan(ids, how) {
  const all = ids.filter(id => S.cards[id] && !S.cards[id].trashed && S.cards[id].board === cur);
  const rs = all.map(id => ({ id, ...(rectOf(id) || modelRect(S.cards[id])) })), free = rs.filter(r => !S.cards[r.id].locked);
  if (free.length < 2 && !(free.length && rs.length >= 2)) return null;
  const L = Math.min(...rs.map(r => r.x)), T = Math.min(...rs.map(r => r.y)), R = Math.max(...rs.map(r => r.x + r.w)), B = Math.max(...rs.map(r => r.y + r.h));
  const out = new Map(); // id -> {x, y, w?}
  const put = (r, x, y, w) => out.set(r.id, { x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)), w });
  if (how === 'left') free.forEach(r => put(r, L, r.y));
  else if (how === 'right') free.forEach(r => put(r, R - r.w, r.y));
  else if (how === 'centre') free.forEach(r => put(r, (L + R) / 2 - r.w / 2, r.y));
  else if (how === 'top') free.forEach(r => put(r, r.x, T));
  else if (how === 'bottom') free.forEach(r => put(r, r.x, B - r.h));
  else if (how === 'middle') free.forEach(r => put(r, r.x, (T + B) / 2 - r.h / 2));
  else if (how === 'disth' || how === 'distv') {
    if (rs.length < 3) return null;
    const hz = how === 'disth', pos = r => hz ? r.x : r.y, size = r => hz ? r.w : r.h;
    const order = [...rs].sort((a, b) => pos(a) - pos(b) || (hz ? a.y - b.y : a.x - b.x));
    const first = order[0], last = order[order.length - 1], span = pos(last) + size(last) - pos(first);
    const gap = (span - order.reduce((n, r) => n + size(r), 0)) / (order.length - 1);
    let at = pos(first);
    order.forEach((r, i) => { if (i && i < order.length - 1 && !S.cards[r.id].locked) put(r, hz ? at : r.x, hz ? r.y : at); at += size(r) + gap; });
  } else if (how === 'grid') { // rows of up to 4, 24px gaps, reading order (y, then x)
    const GAP = 24, order = [...free].sort((a, b) => a.y - b.y || a.x - b.x), cols = Math.min(4, order.length);
    const fx = Math.min(...free.map(r => r.x)), fy = Math.min(...free.map(r => r.y));
    const colW = [...Array(cols)].map((_, c) => Math.max(...order.filter((_, i) => i % cols === c).map(r => r.w)));
    let y = fy;
    for (let i = 0; i < order.length; i += cols) {
      const row = order.slice(i, i + cols); let x = fx;
      row.forEach((r, c) => { put(r, x, y); x += colW[c] + GAP; });
      y += Math.max(...row.map(r => r.h)) + GAP;
    }
  } else if (how === 'width') {
    const w = Math.max(...rs.map(r => r.w)); free.forEach(r => put(r, r.x, r.y, w));
  } else return null;
  return out;
}
function arrangeCards(ids, how) {
  const plan = arrangePlan(ids, how);
  if (!plan || !plan.size) return toast(how === 'disth' || how === 'distv' ? 'Select 3 or more cards to distribute them.' : 'Nothing to arrange — locked cards stay where they are.');
  checkpoint();
  const els = [...plan.keys()].map(id => canvas().querySelector(`.card[data-id="${id}"]`)).filter(Boolean);
  flip(els, () => {
    for (const [id, p] of plan) {
      const c = S.cards[id]; c.x = p.x; c.y = p.y; if (p.w) c.w = p.w;
      const el = canvas().querySelector(`.card[data-id="${id}"]`);
      if (el) { el.style.left = c.x + 'px'; el.style.top = c.y + 'px'; if (p.w) el.style.width = c.w + 'px'; }
    }
  }, { dur: 4 });
  save(); sizeCanvas(); drawConns(); applyMsel();
}
/* #112 Snap and smart guides. While a card (or a selection, or a group) is dragged, its left/centre/right and
   top/middle/bottom line up with cards on screen within 6 screen pixels, a thin guide shows the line, and a gap
   that matches a gap already between two cards snaps too and shows its size. Alt drags freely. Only cards on the
   page and in view are looked at, collected once when the drag starts, so big boards stay smooth. */
const SNAP_PX = 6;
let SNAP = null;
function snapStart(c, movingIds) {
  const moving = new Set(movingIds), vr = viewRect(0), rs = [];
  for (const id of moving) { const r = rectOf(id); if (r) rs.push(r); }
  if (!rs.length) return (SNAP = null);
  const bx = Math.min(...rs.map(r => r.x)), by = Math.min(...rs.map(r => r.y));
  const box = { ox: bx - c.x, oy: by - c.y, w: Math.max(...rs.map(r => r.x + r.w)) - bx, h: Math.max(...rs.map(r => r.y + r.h)) - by };
  const t = [];
  for (const el of canvas().querySelectorAll('.card')) {
    const id = el.dataset.id; if (moving.has(id) || el.classList.contains('dragging')) continue;
    const r = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
    if (!r.w || r.x > vr.x + vr.w || r.x + r.w < vr.x || r.y > vr.y + vr.h || r.y + r.h < vr.y) continue;
    t.push(r); if (t.length >= 300) break;
  }
  const gx = [], gy = []; // gaps already on the board: each card to its nearest neighbour on the right / below
  for (const a of t) {
    let bh = null, bv = null;
    for (const b of t) {
      if (b === a) continue;
      if (b.y < a.y + a.h && b.y + b.h > a.y && b.x >= a.x + a.w && (!bh || b.x < bh.x)) bh = b;
      if (b.x < a.x + a.w && b.x + b.w > a.x && b.y >= a.y + a.h && (!bv || b.y < bv.y)) bv = b;
    }
    if (bh && bh.x - a.x - a.w <= 400) gx.push(bh.x - a.x - a.w);
    if (bv && bv.y - a.y - a.h <= 400) gy.push(bv.y - a.y - a.h);
  }
  let layer = canvas().querySelector('#snapguides');
  if (layer) layer.remove();
  layer = h('div', { id: 'snapguides', 'aria-hidden': 'true' }); canvas().append(layer);
  return (SNAP = { box, t, gx: [...new Set(gx)], gy: [...new Set(gy)], layer });
}
/** Where the dragged card should go: given where the pointer puts it (x, y), returns the snapped x, y and draws the guides. */
function snapAt(x, y, free) {
  const S_ = SNAP; if (!S_) return { x, y };
  S_.layer.replaceChildren();
  if (free) return { x, y };
  const lim = SNAP_PX / zoom, b = { x: x + S_.box.ox, y: y + S_.box.oy, w: S_.box.w, h: S_.box.h };
  const axis = hz => {
    const P = r => hz ? r.x : r.y, Z = r => hz ? r.w : r.h, Q = r => hz ? r.y : r.x, QZ = r => hz ? r.h : r.w;
    const p = P(b), z = Z(b), mine = [p, p + z / 2, p + z];
    let best = null;
    const take = (d, info) => { if (Math.abs(d) <= lim && (!best || Math.abs(d) < Math.abs(best.d) - 0.01)) best = { d, ...info }; };
    for (const r of S_.t) { const lines = [P(r), P(r) + Z(r) / 2, P(r) + Z(r)];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) take(lines[j] - mine[i], { line: lines[j], kind: 'edge' }); }
    const gaps = hz ? S_.gx : S_.gy, near = S_.t.filter(r => Q(r) < Q(b) + QZ(b) && Q(r) + QZ(r) > Q(b));
    let before = null, after = null;
    for (const r of near) { if (P(r) + Z(r) <= p + lim && (!before || P(r) + Z(r) > P(before) + Z(before))) before = r; if (P(r) >= p + z - lim && (!after || P(r) < P(after))) after = r; }
    for (const g of gaps) {
      if (before) take(P(before) + Z(before) + g - p, { kind: 'gap', g, at: P(before) + Z(before), side: 'before' });
      if (after) take(P(after) - g - (p + z), { kind: 'gap', g, at: P(after) - g, side: 'after' });
    }
    if (before && after) { const g = (P(after) - P(before) - Z(before) - z) / 2; if (g > 0) take(P(before) + Z(before) + g - p, { kind: 'gap', g, at: P(before) + Z(before), side: 'both', end: P(after) - g }); }
    return best;
  };
  const sx = axis(true), sy = axis(false);
  if (sx) b.x += sx.d; if (sy) b.y += sy.d;
  const line = (hz, at, a, z) => S_.layer.append(h('i', { class: 'sguide ' + (hz ? 'sgv' : 'sgh'), style: hz ? `left:${at}px;top:${a}px;height:${z}px;width:${1 / zoom}px` : `top:${at}px;left:${a}px;width:${z}px;height:${1 / zoom}px` }));
  const label = (hz, at, g, q) => { const el = h('span', { class: 'sgap', style: `left:${hz ? at + g / 2 : q}px;top:${hz ? q : at + g / 2}px;transform:translate(-50%,-50%) scale(${1 / zoom})` }); el.textContent = String(Math.round(g)); S_.layer.append(el); };
  for (const [hz, m] of [[true, sx], [false, sy]]) {
    if (!m) continue;
    const P = r => hz ? r.x : r.y, Z = r => hz ? r.w : r.h, Q = r => hz ? r.y : r.x, QZ = r => hz ? r.h : r.w;
    if (m.kind === 'edge') { // one guide: from the farthest lined-up card to the dragged one
      const hits = S_.t.filter(r => [P(r), P(r) + Z(r) / 2, P(r) + Z(r)].some(v => Math.abs(v - m.line) < 0.5)).concat([b]);
      const a = Math.min(...hits.map(Q)), e = Math.max(...hits.map(r => Q(r) + QZ(r)));
      line(hz, m.line, a, e - a);
    } else {
      const q = Q(b) + QZ(b) / 2;
      label(hz, m.side === 'after' ? P(b) + Z(b) : m.at, m.g, q);
      if (m.side === 'both') label(hz, m.end, m.g, q);
    }
  }
  return { x: b.x - S_.box.ox, y: b.y - S_.box.oy };
}
function snapEnd() {
  const S_ = SNAP; SNAP = null; if (!S_) return;
  const layer = S_.layer; layer.classList.add('out');
  setTimeout(() => layer.remove(), dur(2) + 20);
}
function groupMembers(except) {
  return [...msel].filter(id => id !== except && S.cards[id] && !S.cards[id].locked).map(id => ({ c: S.cards[id], x: S.cards[id].x, y: S.cards[id].y, el: canvas().querySelector(`.card[data-id="${id}"]`) })).filter(m => m.c);
}
/* "Move to…" — a board, a space, Unsorted, or a slide (frame) on any board */
function moveSelect(ids) {
  const sel = h('select', { title: 'Move to another board, space or group' }, h('option', { value: '' }, ids.length > 1 ? `Move ${ids.length} to…` : 'Move to…'));
  const skip = new Set(ids.flatMap(id => [id, ...descendants(id)]));
  const here = ids.length && S.cards[ids[0]] ? S.cards[ids[0]].board : null;
  const inbox = here === 'unsorted', last = inbox && isBoardId(lastSorted) && !skip.has(lastSorted) ? lastSorted : null; // #31: sorting the inbox
  if (last) sel.append(h('optgroup', { label: 'Last used' }, h('option', { value: last }, boardTitle(last))));
  const g1 = h('optgroup', { label: 'Boards & spaces' });
  moveTargets(null).filter(([id]) => !skip.has(id) && id !== here).forEach(([id, t]) => g1.append(h('option', { value: id }, t)));
  sel.append(g1);
  const frames = Object.values(S.cards).filter(f => f.type === 'frame' && !f.trashed && !skip.has(f.id) && !skip.has(f.board));
  const where = f => f.board === cur ? 'this board' : boardTitle(f.board);
  const order = (a, b) => (a.board === cur ? 0 : 1) - (b.board === cur ? 0 : 1) || boardTitle(a.board).localeCompare(boardTitle(b.board));
  const groups = frames.filter(f => f.kind === 'group').sort((a, b) => order(a, b) || (a.title || '').localeCompare(b.title || ''));
  const slides = frames.filter(f => f.kind !== 'group').sort((a, b) => order(a, b) || slideNo(a) - slideNo(b));
  if (groups.length) { const g = h('optgroup', { label: 'Groups' }); groups.forEach(f => g.append(h('option', { value: 'frame:' + f.id }, `▣ ${f.title || 'Untitled group'} — ${where(f)}`))); sel.append(g); }
  if (slides.length) { const g = h('optgroup', { label: 'Slides' }); slides.forEach(f => g.append(h('option', { value: 'frame:' + f.id }, `▶ Slide ${slideNo(f)}${f.title ? ' · ' + f.title : ''} — ${where(f)}`))); sel.append(g); }
  sel.addEventListener('change', () => { const v = sel.value; if (!v) return; inbox ? sortFromInbox(ids, v) : v.startsWith('frame:') ? moveToFrame(ids, v.slice(6)) : moveMany(ids, v); });
  sel.addEventListener('pointerdown', e => e.stopPropagation());
  return sel;
}
/* #31: Unsorted is the inbox for what you save. After a move the next card is chosen, with “Move to…” ready, so a pile
   can be sorted without going back to the mouse; the board you used last is the first choice. */
let lastSorted = null;
function sortFromInbox(ids, v) {
  const order = children('unsorted').sort((a, b) => (a.y || 0) - (b.y || 0) || (a.x || 0) - (b.x || 0)).map(c => c.id), at = order.indexOf(ids[0]);
  if (v.startsWith('frame:')) moveToFrame(ids, v.slice(6)); else { lastSorted = v; moveMany(ids, v); }
  const next = [...order.slice(at + 1), ...order.slice(0, Math.max(0, at))].find(id => alive(S.cards[id]) && S.cards[id].board === 'unsorted');
  if (cur !== 'unsorted' || !next) return;
  select(next); const el = canvas().querySelector(`.card[data-id="${CSS.escape(next)}"]`); if (!el) return;
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const s = el.querySelector('.ctb .tbmove'); if (s) s.focus({ preventScroll: true });
}
const inboxMove = ids => { const s = moveSelect(ids); s.classList.add('tbmove'); s.setAttribute('aria-label', ids.length > 1 ? `Move ${ids.length} cards to a board` : 'Move this card to a board'); return s; };
function moveMany(ids, board) {
  ids = ids.filter(id => S.cards[id] && id !== board && !descendants(id).includes(board));
  if (!ids.length) return;
  if (ids.length === 1) { msel = new Set(); return moveCard(ids[0], board); }
  const before = ids.map(id => ({ id, board: S.cards[id].board, x: S.cards[id].x, y: S.cards[id].y }));
  const minX = Math.min(...ids.map(id => S.cards[id].x)), minY = Math.min(...ids.map(id => S.cards[id].y));
  const spot = freeSpot(board, null);
  ids.forEach(id => { const c = S.cards[id]; c.board = board; c.x = spot.x + (c.x - minX); c.y = spot.y + (c.y - minY); c.z = ++maxZ; });
  msel = new Set(); selected = null; save(); render();
  toast(`Moved ${ids.length} cards to ${boardTitle(board)}`, 'Undo', () => { before.forEach(b => Object.assign(S.cards[b.id], b)); save(); render(); });
}
function moveToFrame(ids, fid) {
  const f = S.cards[fid]; if (!f) return;
  ids = ids.filter(id => S.cards[id] && id !== fid && S.cards[id].type !== 'frame' && !descendants(id).includes(f.board));
  if (!ids.length) return toast(f.kind === 'group' ? 'A group can’t go inside another group' : 'Slides can’t go inside another slide');
  const before = ids.map(id => ({ id, board: S.cards[id].board, x: S.cards[id].x, y: S.cards[id].y }));
  const minX = Math.min(...ids.map(id => S.cards[id].x)), minY = Math.min(...ids.map(id => S.cards[id].y));
  ids.forEach(id => { const c = S.cards[id]; c.board = f.board; c.x = f.x + 40 + (c.x - minX); c.y = f.y + 40 + (c.y - minY); c.z = ++maxZ; });
  msel = new Set(); selected = null; save(); render();
  const where = (f.kind === 'group' ? `the group “${f.title || 'Untitled group'}”` : `slide ${slideNo(f)}`) + (f.board === cur ? '' : ' on ' + boardTitle(f.board));
  toast(`Moved ${ids.length === 1 ? 'card' : ids.length + ' cards'} to ${where}`, f.board === cur ? 'Undo' : 'Open', f.board === cur ? () => { before.forEach(b => Object.assign(S.cards[b.id], b)); save(); render(); } : () => openBoard(f.board));
}
/* #68: cards enter and leave.
   Entrance: popIn(ids) keeps the ids until the next frame, when they are drawn; then up to 12 scale from .96 and fade
   in (--dur-3, spring, from their centre), 13 to 40 only fade, more than 40 (a big paste, a template, a load) do not
   animate. Exit: the old element stays as a see-through ghost (no data-id, no pointer) for --dur-2 while it shrinks
   and fades, then goes. Lines to those cards fade with them. Undo and redo compare what was on screen. */
const JUST_ADDED = new Set(); let popT = 0;
function popIn(ids) {
  ids.forEach(id => JUST_ADDED.add(id));
  if (!popT) popT = requestAnimationFrame(() => { popT = 0; const list = [...JUST_ADDED]; JUST_ADDED.clear(); playEntrance(list); });
}
const cardNodes = ids => { const cv = canvas(); return cv ? ids.map(id => cv.querySelector(`.card[data-id="${CSS.escape(id)}"]`)).filter(Boolean) : []; };
function linesTo(ids, root = canvas()) {
  const set = new Set(ids); if (!root) return [];
  return [...root.querySelectorAll('.links g.conn')].filter(g => { const k = S.conns && S.conns[g.dataset.id]; return k && (set.has(k.from) || set.has(k.to)); });
}
function playEntrance(ids) {
  if (!ids.length || ids.length > 40) return;
  const els = cardNodes(ids); if (!els.length) return;
  const many = els.length > 12;
  els.forEach(el => enter(el, many ? { from: 'fade', dur: 3 } : { from: 'scale', dur: 3, origin: '50% 50%' }));
  linesTo(ids).forEach(g => enter(g, { from: 'fade', dur: 3 }));
}
/** What is on screen now: each card's element and each line's ends (before a change that redraws the board). */
function captureCards() {
  const cv = canvas(); if (!cv) return null;
  const els = new Map([...cv.querySelectorAll('.card[data-id]')].map(el => [el.dataset.id, el]));
  const lines = [...cv.querySelectorAll('.links g.conn')].map(g => { const k = S.conns && S.conns[g.dataset.id]; return k && { g, from: k.from, to: k.to }; }).filter(Boolean);
  return { els, lines };
}
function playExit(seen, ids) {
  const cv = canvas(); if (!seen || !cv || !ids.length || ids.length > 40) return;
  const els = ids.map(id => seen.els.get(id)).filter(Boolean); if (!els.length) return;
  const many = els.length > 12, set = new Set(ids), svg = cv.querySelector('.links');
  els.forEach(el => {
    el.removeAttribute('data-id'); el.classList.add('ghost'); el.classList.remove('sel', 'msel'); el.setAttribute('aria-hidden', 'true'); cv.append(el);
    exit(el, { from: many ? 'fade' : 'scale' }).then(() => el.remove());
  });
  if (svg) seen.lines.filter(l => set.has(l.from) || set.has(l.to)).forEach(l => { l.g.removeAttribute('data-id'); svg.append(l.g); exit(l.g, { from: 'fade' }).then(() => l.g.remove()); });
}
/** After undo/redo redrew the board: cards that came back enter, cards that went leave. */
function playBack(seen) {
  const now = new Set([...(canvas() || document).querySelectorAll('.card[data-id]')].map(el => el.dataset.id));
  const came = [...now].filter(id => !seen.els.has(id)), went = [...seen.els.keys()].filter(id => !now.has(id));
  if (came.length) popIn(came);
  if (went.length) playExit(seen, went);
}
function trashMany(ids) {
  const all = ids.filter(id => S.cards[id]); ids = all.filter(id => !S.cards[id].locked);
  if (!ids.length) return all.length && toast('Locked — unlock it first to delete.');
  const t = Date.now(), seen = captureCards(); ids.forEach(id => S.cards[id].trashed = t);
  msel = new Set(); selected = null; save(); render(); playExit(seen, ids);
  toast(`${ids.length} cards deleted`, 'Undo', () => { ids.forEach(id => delete S.cards[id].trashed); save(); render(); popIn(ids); }, 8000);
}

/* --- actions --- */
function moveCard(id, board) {
  if (id === board || descendants(id).includes(board)) return;
  const c = S.cards[id]; c.board = board; Object.assign(c, freeSpot(board, id)); c.z = ++maxZ;
  selected = null; save(); render();
  toast('Moved to ' + boardTitle(board), 'Open', () => openBoard(board));
}
function trashCard(id) {
  const c = S.cards[id]; if (c.locked) return toast('Locked — unlock it first to delete.'); const seen = captureCards(); c.trashed = Date.now(); selected = null; save(); render(); playExit(seen, [id]);
  toast(`Card deleted — “${label(c).slice(0, 30)}”`, 'Undo', () => { delete c.trashed; save(); render(); popIn([id]); }, 8000);
}
/** The free spot nearest to (x, y) for a w×h card on this board: never on top of another card (16 px apart).
 *  Searches outward in rings, so the card stays as close as it can to where you asked. Slide frames and groups only
 *  avoid each other; cards may sit inside them. */
function freeNear(board, x, y, w, h, skip, isFrame, view) {
  // #109 follow-on: with a view rectangle, first look for a free spot fully inside it; only then anywhere
  if (view) { const v = freeNear(board, x, y, w, h, skip, isFrame, null, view); if (v) return v; }
  const within = arguments[8];
  const gap = 16, rs = children(board).filter(k => k.id !== skip && !k.trashed && k.type !== 'draw' && (isFrame ? k.type === 'frame' : k.type !== 'frame'))
    .map(k => (board === cur && rectOf(k.id)) || { x: k.x || 0, y: k.y || 0, w: k.w || 280, h: k.h || 120 });
  const free = (px, py) => px >= 0 && py >= 0 && (!within || (px >= within.x && py >= within.y && px + w <= within.x + within.w && py + h <= within.y + within.h && !within.holes.some(r => px < r.x + r.w && r.x < px + w && py < r.y + r.h && r.y < py + h))) && !rs.some(r => px < r.x + r.w + gap && r.x < px + w + gap && py < r.y + r.h + gap && r.y < py + h + gap);
  x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y));
  if (free(x, y)) return { x, y };
  const step = 24;
  for (let ring = 1; ring < 120; ring++) {
    let best = null, bd = Infinity;
    for (let i = -ring; i <= ring; i++) for (const [dx, dy] of [[i, -ring], [i, ring], [-ring, i], [ring, i]]) {
      const px = x + dx * step, py = y + dy * step, d = dx * dx + dy * dy;
      if (d < bd && free(px, py)) { best = { x: px, y: py }; bd = d; }
    }
    if (best) return best;
  }
  return within ? null : { x, y };
}
/** #90: the bars that float over the board (minimap, zoom, spaces, the tool switch on a phone…), as rectangles on the screen. */
function viewCovers() {
  const v = $('#wrap').getBoundingClientRect();
  return [...document.querySelectorAll('#main > :not(#wrap), .tbcenter, #tools, .trail')].filter(e => { const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.opacity !== '0'; })
    .map(e => e.getBoundingClientRect()).filter(r => r.width && r.height && r.left < v.right && r.right > v.left && r.top < v.bottom && r.bottom > v.top);
}
/** The part of the board you see now, in board units, with the bars over it as holes: where a card from the rail goes first. */
function seenView() {
  const w = $('#wrap'), v = w.getBoundingClientRect(), at = camXY(w), x = at.x / zoom, y = at.y / zoom;
  return { x: x + 8, y: y + 8, w: w.clientWidth / zoom - 16, h: w.clientHeight / zoom - 16,
    holes: viewCovers().map(r => ({ x: x + (r.left - v.left) / zoom, y: y + (r.top - v.top) / zoom, w: r.width / zoom, h: r.height / zoom })) };
}
/** #90: a card just added is always seen. If it isn't wholly in view and clear of the bars, the view glides the shortest
 *  way that shows it with a margin; the zoom stays. A card bigger than the view shows its top left, where its text starts.
 *  hh: its height, when a picture still loading makes it look lower than it will be. */
function showNew(id, hh = 0) {
  const r = rectOf(id); if (!r) return;
  if (camGlide) camGlide.stop(false);
  const w = $('#wrap'), b = w.getBoundingClientRect(), v = { l: b.left, t: b.top, w: w.clientWidth, h: w.clientHeight }, holes = viewCovers();
  const title = canvas().querySelector(`.card[data-id="${CSS.escape(id)}"] > .ftitle`), up = title ? Math.max(0, -title.offsetTop) : 0; // a frame's name sits above it
  const x = r.x * zoom, y = (r.y - up) * zoom, cw = r.w * zoom, ch = (Math.max(r.h, hh) + up) * zoom; // on the zoomed board
  const at = camXY(w), px = v.l + x - at.x, py = v.t + y - at.y; // on the screen
  const clear = (l, t, cw, ch, m) => !holes.some(o => l < o.right + m && o.left - m < l + cw && t < o.bottom + m && o.top - m < t + ch);
  if (px >= v.l - 1 && py >= v.t - 1 && px + cw <= v.l + v.w + 1 && py + ch <= v.t + v.h + 1 && clear(px, py, cw, ch, 0)) return;
  const room = noteEmpty(S.cards[id]) ? 40 * zoom : 0; // an empty note grows as you type: leave it a line or two
  let to = null;
  for (const [m, part] of [[24, 1], [8, 1], [24, .75], [24, .5], [24, .25]]) { // all of it if that fits, else as much of its top as does
    const pw = Math.min(cw, v.w - 2 * m), ph = Math.min(ch + room, v.h - 2 * m) * part;
    const l0 = v.l + Math.min(m, x), l1 = Math.min(v.l + v.w - m - pw, v.l + x), t0 = v.t + Math.min(m, y), t1 = Math.min(v.t + v.h - m - ph, v.t + y); // the board has no room left of or above 0
    const ls = [Math.max(l0, Math.min(l1, px))], ts = [Math.max(t0, Math.min(t1, py))];
    holes.forEach(o => { ls.push(o.right + m, o.left - m - pw); ts.push(o.bottom + m, o.top - m - ph); });
    for (const l of ls) for (const t of ts) {
      const d = Math.hypot(l - px, t - py);
      if (l >= l0 && l <= l1 && t >= t0 && t <= t1 && (!to || d < to.d) && clear(l, t, pw, ph, m - 1)) to = { l, t, d };
    }
    if (to) break;
  }
  if (!to) to = { l: v.l + 8, t: v.t + 8 };
  glideView(() => { w.scrollLeft += px - to.l; w.scrollTop += py - to.t; }, true);
}
function addCard(type, x, y, props = {}, opts = {}) {
  if (SHAPE_KINDS.includes(type)) { props = Object.assign({ kind: type }, props); type = 'shape'; }
  if (type === 'image' && !props.src) { pendingImagePos = opts.centre ? null : { x, y }; pendingImageCentre = !!opts.centre; $('#fileIn').click(); return; }
  if (type === 'link' && !props.url) {
    askUrl('Add a link', 'Paste a web address (https://…)').then(u => {
      if (!u) return;
      addCard('link', x, y, { url: u, title: readableTitle(u) }, opts);
    });
    return;
  }
  const c = makeCard(type, cur, Object.assign({ x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) }, props));
  if (noteEmpty(c)) freshNotes.add(c.id);
  save(); selected = c.id; render();
  if (type === 'link' && !c.img) fillPreview(c);
  if (type === 'board' && FS_OK && isRoot(cur) && cur !== 'unsorted') setTimeout(() => toast('New board added (kept ' + (store.desktop ? 'in the app' : 'in this browser') + ').', 'Save it to a file…', () => saveBoardAs(c.id)), 50);
  let el = canvas().querySelector(`.card[data-id="${c.id}"]`);
  if (el && ['note', 'shape', 'todo', 'board', 'frame'].includes(type)) el.classList.add('typing'); // as high as it will be while you type in it, so the free place found for it is big enough (#183)
  if (el && !opts.exact) { // from the rail, a key or a command: the middle of the view; from a click or the Add menu: that spot.
    // Either way, the nearest free space: never on top of another card.
    const w = $('#wrap'), cam = camXY(w), want = opts.centre ? { x: (cam.x + w.clientWidth / 2) / zoom - el.offsetWidth / 2, y: (cam.y + w.clientHeight / 2) / zoom - el.offsetHeight / 2 } : { x: c.x, y: c.y };
    const view = opts.centre ? seenView() : null; // from the rail: stay in view if there's room
    const at = freeNear(cur, want.x, want.y, el.offsetWidth, el.offsetHeight, c.id, c.type === 'frame', view);
    if (at.x !== c.x || at.y !== c.y) { c.x = at.x; c.y = at.y; el.style.left = at.x + 'px'; el.style.top = at.y + 'px'; save(); sizeCanvas(); queueOverlays(); }
  }
  const f = el && el.querySelector(type === 'todo' ? 'input.tt' : type === 'board' ? 'input.bt' : type === 'note' || type === 'shape' ? 'textarea' : type === 'frame' ? '.ftitle input' : null);
  if (f) { el.classList.add('typing'); f.focus({ preventScroll: true }); } // a text cursor, and the board doesn't move. A new note starts in its heading line, which shows while you type (#183)
  if (el && !opts.exact && !opts.stay) showNew(c.id); // … unless the card would be out of sight (#90)
}
/* Link previews (picture, title, description). The 📌 button reads them from the page itself. For links you add
   by hand, the Windows app fetches them itself; otherwise Ideaspace asks microlink.io (a browser alone isn't
   allowed to read other websites). If the page has no picture, a small screenshot of it is used instead.
   Turn this off in ⚙ Settings → Link previews. */
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const previewsOn = () => localStorage.getItem('saveme.previews') !== 'off';
const PV_BUSY = new Set();
async function getJSON(url, opts = {}, ms = 20000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(url, Object.assign({ signal: ac.signal }, opts)); return r.ok ? await r.json() : null; }
  catch { return null; } finally { clearTimeout(t); }
}
/** A picture from another website as a Blob, if that site allows copying it. Loaded as a picture, not with fetch, so the
    page's security rule can keep its list of addresses to contact short (#135). A GIF gives its first frame. */
async function pictureBlob(src, ms = 5000) {
  const img = new Image(); img.crossOrigin = 'anonymous'; img.referrerPolicy = 'no-referrer';
  await new Promise((res, rej) => { const t = setTimeout(() => { img.src = ''; rej(new Error('too slow')); }, ms); img.onload = () => { clearTimeout(t); res(); }; img.onerror = () => { clearTimeout(t); rej(new Error('not allowed')); }; img.src = src; });
  const c = document.createElement('canvas'), k = Math.min(1, 4096 / Math.max(img.naturalWidth, img.naturalHeight, 1)); // SVG pictures without a size count as 300 × 150
  c.width = Math.max(1, Math.round((img.naturalWidth || 300) * k)); c.height = Math.max(1, Math.round((img.naturalHeight || 150) * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const b = await new Promise(res => /\.jpe?g([?#]|$)/i.test(src) ? c.toBlob(res, 'image/jpeg', .92) : c.toBlob(res, 'image/png')); if (!b) throw new Error('empty'); return b;
}
async function pageShot(url) {
  const j = await getJSON('https://api.microlink.io/?meta=false&screenshot=true&viewport.width=1280&viewport.height=800&url=' + encodeURIComponent(url), {}, 40000);
  const shot = j && j.status === 'success' && j.data && j.data.screenshot && j.data.screenshot.url;
  if (!safeUrl(shot)) return '';
  try { // keep a small copy in the board, so the picture never expires
    const b = await pictureBlob(shot, 20000);
    return await shrinkPicture(new File([b], 'shot.png', { type: b.type || 'image/png' }), 720);
  } catch { return shot; }
}
/** #137: where a clip came from: author, date published, date clipped. Nothing for cards without them. */
function refLine(c) {
  const date = v => { const d = typeof v === 'number' ? new Date(v) : /^\d{4}-\d\d-\d\d$/.test(v || '') ? new Date(v + 'T12:00:00') : null; return d && !isNaN(d) ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
  const own = [typeof c.author === 'string' ? c.author : '', date(c.published)].filter(Boolean).join(' · '), when = date(+c.clipped || 0) && c.clipped ? 'Clipped ' + date(+c.clipped) : '';
  const from = c.type === 'image' && safeUrl(c.source) ? h('a', { href: safeUrl(c.source), target: '_blank', rel: 'noopener noreferrer', title: c.source }, c.site || hostOf(c.source)) : null;
  return own || when || from ? h('div', { class: 'lk-ref' }, from, from && (own || when) ? ' · ' : '', [own, when].filter(Boolean).join(' · ')) : null;
}
async function getPreview(url) {
  if (!safeUrl(url)) return null;
  let p = store.desktop ? await getJSON('/api/preview?url=' + encodeURIComponent(url), { headers: { 'X-SaveMe': '1' } }) : null;
  p = p || {};
  if (!previewsOn()) return p.title || p.img ? p : null;
  if (!safeUrl(p.img) || !p.desc) {
    const j = await getJSON('https://api.microlink.io/?url=' + encodeURIComponent(url));
    const d = j && j.status === 'success' ? j.data || {} : {};
    p = { title: p.title || d.title || '', desc: p.desc || d.description || '', img: safeUrl(p.img) ? p.img : (d.image && d.image.url) || '' };
  }
  if (!safeUrl(p.img)) p.img = await pageShot(url);
  return p.title || p.desc || p.img ? p : null;
}
/** #149: a preview draws its card again. What you are using on that card keeps the keyboard: “Move to…”, or the text you
 *  are typing, with the cursor in its place. While the list of “Move to…” is open, the card waits. */
function pvRedraw(id) {
  if (pressing) return setTimeout(() => pvRedraw(id), 250); // #150: a card you are dragging would freeze
  const card = () => canvas().querySelector(`.card[data-id="${CSS.escape(id)}"]`), a = document.activeElement, el = card();
  if (!el || !a || !el.contains(a) || !a.matches('.tbmove, textarea, input')) return rerender(id);
  let open = false; try { open = a.matches('select:open'); } catch {} if (open) return setTimeout(() => pvRedraw(id), 250);
  const same = e => [...e.querySelectorAll(a.tagName)].filter(x => x.className === a.className), i = same(el).indexOf(a), from = a.selectionStart, to = a.selectionEnd, top = a.scrollTop;
  rerender(id); const n = card() && same(card())[i]; if (!n) return;
  n.focus({ preventScroll: true }); if (typeof from === 'number') try { n.setSelectionRange(from, to); n.scrollTop = top; } catch {}
}
async function fillPreview(c, manual) {
  const id = c.id; c.pv = 1;
  PV_BUSY.add(id); pvRedraw(id);
  const p = await getPreview(c.url);
  PV_BUSY.delete(id); c = S.cards[id]; // S may have been reloaded meanwhile
  if (!c) return;
  if (!manual && (burst || saveTimer)) saveNow(); // #144: your own change first, as its own undo step
  c.pv = 1;
  if (p) {
    if (p.img && (safeUrl(p.img) || /^data:image\//.test(p.img))) c.img = p.img;
    if (p.desc && !c.desc) c.desc = clean(p.desc).slice(0, 400);
    if (p.title && (!c.title || c.title === hostOf(c.url) || c.title === c.url || c.title === readableTitle(c.url))) c.title = clean(p.title).slice(0, 200);
  } else if (manual) toast(previewsOn() ? 'No preview found for this page. It shows its address and a title made from it.' : 'Link previews are off (⚙ Settings)', previewsOn() ? 'Try again' : null, () => { const k = S.cards[id]; if (k) fillPreview(k, true); });
  if (!c.title || c.title === hostOf(c.url) || c.title === c.url) c.title = readableTitle(c.url) || c.title; // never just the bare domain or the address
  if (manual) save(); else saveNow('preview'); // a preview that arrives by itself is no undo step: Ctrl+Z takes back the link, not its picture
  pvRedraw(id);
}
// Links saved before previews existed (or by hand in an older version) get one the first time they're shown.
let pvRunning = false;
async function autoPreviews() {
  if (pvRunning || !previewsOn()) return;
  const todo = children(cur).filter(c => c.type === 'link' && !c.img && !c.pv && safeUrl(c.url));
  if (!todo.length) return;
  pvRunning = true;
  for (const c of todo.slice(0, 8)) if (S.cards[c.id] && !S.cards[c.id].pv) await fillPreview(S.cards[c.id]);
  pvRunning = false;
}

/* Viewer: opens a link in a panel inside Ideaspace instead of a new browser window.
   #186: many websites forbid being shown inside other apps, which left a blank page. Their rule can't be switched off, so: a YouTube video
   plays in YouTube's own player, and a website that refuses gets its preview with a big “Open in browser”. */
const NO_FRAME = /(^|\.)(google\.(com?\.)?[a-z]{2,3}|youtube\.com|facebook\.com|instagram\.com|threads\.net|x\.com|twitter\.com|linkedin\.com|whatsapp\.com|tiktok\.com|reddit\.com|pinterest\.com|github\.com|amazon\.(com?\.)?[a-z]{2,3}|netflix\.com|paypal\.com|chatgpt\.com|claude\.ai|medium\.com|quora\.com|stackoverflow\.com)$/i;
/** What a website's own rules say about being shown inside Ideaspace: false = no, true = nothing against it. */
function frameRule(headers) {
  const low = {}; for (const [k, v] of Object.entries(headers || {})) low[k.toLowerCase()] = String(v);
  const rules = (low['content-security-policy'] || '').split(/[;,]/).map(x => x.trim()).filter(x => /^frame-ancestors(\s|$)/i.test(x));
  if (rules.length) return rules.every(r => r.split(/\s+/).slice(1).some(x => x === '*' || x.toLowerCase() === location.protocol || x.toLowerCase() === location.origin));
  return !/^\s*(deny|sameorigin)/i.test(low['x-frame-options'] || '');
}
/** false: it can't be shown here. true: it can. null: not known. */
async function canFrame(url) {
  const u = new URL(url);
  if (u.protocol === 'http:' && location.protocol === 'https:') return false; // browsers block it
  if (NO_FRAME.test(u.hostname) && !/\/(embed|preview|pub|pubhtml)\b|[?&]output=embed/.test(u.pathname + u.search)) return false;
  if (store.desktop) { const r = await getJSON('/api/frame?url=' + encodeURIComponent(url), { headers: { 'X-SaveMe': '1' } }, 6000); return r && typeof r.ok === 'boolean' ? r.ok : null; }
  // in a browser only the preview service can tell; it is asked only about an address it got before, for the preview on the card
  if (!previewsOn() || !Object.values(S.cards).some(c => c.type === 'link' && c.url === url && c.pv && !c.clipped && (c.desc || c.img))) return null;
  const j = await getJSON('https://api.microlink.io/?url=' + encodeURIComponent(url), {}, 5000); return j && j.headers ? frameRule(j.headers) : null;
}
function openViewer(url, title) {
  if (!safeUrl(url)) return;
  closeViewer();
  const host = hostOf(url), yt = ytId(url), c = Object.values(S.cards).find(c => c.type === 'link' && c.url === url) || {}, shot = safeUrl(c.img) || (/^data:image\//.test(c.img || '') ? c.img : '') || (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : '');
  const at = yt && +((url.match(/[?&#](?:t|start)=(\d+)s?\b/) || [])[1] || 0), name = title || c.title || host;
  const note = h('div', { class: 'vnote' }), body = h('div', { class: 'vbody' });
  const frame = src => h('iframe', { src, referrerPolicy: yt ? 'strict-origin-when-cross-origin' : 'no-referrer', allow: yt ? 'autoplay; encrypted-media; picture-in-picture; fullscreen' : 'fullscreen; clipboard-write', title: name });
  const page = () => { note.textContent = 'Blank page? This website may not allow being shown inside other apps. Use “Open in browser”.'; note.hidden = false; body.replaceChildren(frame(url)); };
  const card = (...words) => h('div', { class: 'vcard' },
    shot ? h('img', { class: 'vshot', src: shot, alt: '', referrerPolicy: 'no-referrer', onerror() { this.remove(); } }) : null,
    h('h3', {}, name), c.desc ? h('p', { class: 'vdesc' }, c.desc) : null, ...words);
  const refuses = () => { note.hidden = true; body.replaceChildren(card(
    h('button', { class: 'btn pri vgo', onclick: () => openExternal(url) }, ...il('external', 'Open in browser')),
    h('p', { class: 'muted' }, `${host} doesn’t allow being shown inside other apps.`), h('button', { class: 'linkbtn', onclick: page }, 'Try it here anyway'))); };
  const panel = h('div', { id: 'viewer' },
    h('div', { class: 'vbar' },
      h('img', { src: favicon(url), alt: '', referrerPolicy: 'no-referrer', onerror() { this.style.visibility = 'hidden'; } }),
      h('div', { class: 'vt' }, h('b', {}, name), h('span', {}, url)),
      h('button', { class: 'btn', title: 'Wider / narrower', onclick: () => panel.classList.toggle('wide') }, lic('fit')),
      h('button', { class: 'btn', onclick: () => openExternal(url) }, ...il('external', 'Open in browser')),
      h('button', { class: 'btn', title: 'Close (Esc)', onclick: closeViewer }, lic('close'))),
    note, body);
  document.body.append(panel);
  document.addEventListener('keydown', viewerKey, true);
  if (yt) { note.hidden = true; body.replaceChildren(h('div', { class: 'vplay' }, frame(`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1${at ? '&start=' + at : ''}`))); return; }
  note.hidden = true; body.replaceChildren(card(h('p', { class: 'muted', role: 'status' }, 'Opening…')));
  canFrame(url).catch(() => null).then(ok => { if (!panel.isConnected) return; if (ok === false) refuses(); else page(); });
}
function viewerKey(e) { if (e.key === 'Escape' && $('#viewer')) { e.stopPropagation(); closeViewer(); } }
function closeViewer() { const v = $('#viewer'); if (v) v.remove(); document.removeEventListener('keydown', viewerKey, true); }
function viewCenter() { const w = $('#wrap'), at = camXY(w); return { x: (at.x + w.clientWidth / 2) / zoom - 140, y: (at.y + w.clientHeight / 2) / zoom - 80 }; } // where a ~280×160 card is centred
let pendingImagePos = null, pendingImageFrom = null, pendingImageCentre = false;
/** #113: the picture's height at 280 wide, read from the picture itself, so a picture from the rail can be placed whole in view. */
const picSize = src => new Promise(res => { const i = new Image(); i.onload = () => res(i.width && i.height ? Math.round(280 * i.height / i.width) : 160); i.onerror = () => res(160); i.src = src; });
async function addImages(files, pos) {
  const centre = pendingImageCentre && !pos; pendingImageCentre = false; // #113: from the Picture tool: the middle of the view
  let { x, y } = pos || viewCenter();
  const made = [], board = cur; // the board you were on, even if you open another while a big picture is made smaller
  videoTip(files);
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue;
    try { const src = await shrinkPicture(f); const n = makeCard('image', board, { x, y, src, w: 280 }); made.push(n); if (pendingImageFrom && S.cards[pendingImageFrom]) addConn(pendingImageFrom, n.id, connStyleFrom(pendingImageFrom)); x += 30; y += 30; }
    catch { toast('Could not read ' + f.name); }
  }
  pendingImageFrom = null;
  if (centre && made.length) await placePicsInView(made);
  save(); render();
  if (made.length) { const ph = (await picSize(made[0].src)) + 36; if (cur === board) showNew(made[0].id, ph); } // #90
}
/** #113: pictures from the rail land in the middle of what you see, whole if they fit, at any zoom; the first is selected. */
async function placePicsInView(made) {
  const w = $('#wrap'), cam = camXY(w), vx = cam.x / zoom, vy = cam.y / zoom, vw = w.clientWidth / zoom, vh = w.clientHeight / zoom;
  for (let i = 0; i < made.length; i++) {
    const n = made[i], ph = (await picSize(n.src)) + 36; // + the caption line
    const want = { x: vx + vw / 2 - 140 + i * 30, y: vy + vh / 2 - ph / 2 + i * 30 };
    const at = freeNear(cur, want.x, want.y, 280, ph, n.id, false, seenView());
    n.x = Math.max(0, Math.round(at.x)); n.y = Math.max(0, Math.round(at.y));
  }
  setMsel([]); selected = made[0].id;
}
/** #82: files dropped from outside: pictures become image cards, text files (.txt, .md, .csv…) notes with their words;
 *  anything else is named in one short message. All start at the drop point, a little apart. */
async function addDroppedFiles(files, pos) {
  const imgs = files.filter(f => f.type.startsWith('image/')), texts = files.filter(f => !f.type.startsWith('image/') && (f.type.startsWith('text/') || /\.(txt|md|markdown|csv|tsv|json)$/i.test(f.name)));
  const other = files.filter(f => !imgs.includes(f) && !texts.includes(f) && !isVideoFile(f)); // #124: videos get their own message
  let { x, y } = pos || viewCenter();
  if (imgs.length) { await addImages(imgs, { x, y }); x += 30 * imgs.length; y += 30 * imgs.length; }
  const x0 = x, y0 = y; let n = 0; // twenty in a row, then the next row beside it
  for (const f of texts) {
    if (f.size > 200000) { toast(`${f.name} is too long for a note`); continue; }
    try { const t = (await f.text()).replace(/\r/g, '').trim(); for (const part of t ? noteParts(t) : []) { x = x0 + 30 * (n % 20) + 320 * Math.floor(n / 20); y = y0 + 30 * (n % 20); n++; makeCard('note', cur, Object.assign({ x: Math.round(x), y: Math.round(y), text: part }, noteWidth(part) ? { w: noteWidth(part) } : {})); } } catch { toast('Could not read ' + f.name); }
  }
  if (texts.length) { save(); render(); }
  if (other.length) toast(other.length === 1 ? `${other[0].name} can’t go on a board: drop pictures, text files, links or text.` : `${other.length} files can’t go on a board: drop pictures, text files, links or text.`);
  videoTip(files);
}
/** #82: dragging files, pictures, links or text in from outside shows “Drop to add” over the board (a dashed ember
 *  border 12px in, fading in over --dur-2). Drags that start inside the app don't show it. It hides on drop, on
 *  leaving the window, or when the drag stops arriving (Escape, a drop elsewhere). */
let DZ = null;
function dropZone(on) {
  if (on) {
    if (!DZ) { DZ = h('div', { id: 'dropZone', 'aria-hidden': 'true' }, h('span', {}, 'Drop to add')); document.body.append(DZ); }
    const r = $('#wrap').getBoundingClientRect();
    Object.assign(DZ.style, { left: r.left + 12 + 'px', top: r.top + 12 + 'px', width: Math.max(0, r.width - 24) + 'px', height: Math.max(0, r.height - 24) + 'px' });
    DZ.classList.add('on'); clearTimeout(DZ.t); DZ.t = setTimeout(() => dropZone(false), 450);
  } else if (DZ) { clearTimeout(DZ.t); DZ.classList.remove('on'); }
}
function initDropZone() {
  let inside = false;
  document.addEventListener('dragstart', () => { inside = true; });
  document.addEventListener('dragend', () => { inside = false; dropZone(false); });
  document.addEventListener('drop', () => { inside = false; dropZone(false); });
  const outsideThing = dt => dt && [...dt.types].some(t => t === 'Files' || t === 'text/uri-list' || t === 'text/plain') && ![...dt.types].includes('text/x-saveme-tool');
  document.addEventListener('dragover', e => {
    const ok = !inside && outsideThing(e.dataTransfer) && !document.body.classList.contains('toolmode') && !document.querySelector('.modal-bg') && !!$('#wrap') && !$('#wrap').hidden;
    if (ok) dropZone(true);
  });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget && (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= innerWidth || e.clientY >= innerHeight)) dropZone(false); });
}
/** #113: the Picture tool's link box. The file picker opens with the click; this small box beside the rail
 *  takes a picture link (https://….png and the like) instead. Esc, a click elsewhere or choosing a file closes it. */
function picLinkPop(btn) {
  const old = $('.picpop'); if (old) old._close();
  const inp = h('input', { class: 'inp', type: 'url', placeholder: 'https://…/picture.png', autocomplete: 'off', spellcheck: false, 'aria-label': 'Picture link', maxLength: 2000 });
  const msg = h('p', { class: 'picerr coerr', role: 'alert', hidden: true });
  const pop = h('div', { class: 'picpop', role: 'dialog', 'aria-label': 'Add a picture' },
    h('label', { class: 'pichead' }, 'Or paste a picture link'), h('div', { class: 'picrow' }, inp, h('button', { class: 'btn pri picadd', type: 'button', onclick: () => ok() }, 'Add')), msg);
  const close = () => { pop.remove(); btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', away, true); };
  const away = e => { if (!pop.contains(e.target) && !btn.contains(e.target)) close(); };
  pop._close = close;
  const ok = () => {
    const r = normUrl(inp.value);
    const bad = r.error || (!/\.(png|jpe?g|gif|webp|svg|avif|bmp)(\?.*)?$/i.test(r.url));
    if (bad) { msg.textContent = r.error || 'That link isn’t a picture. Use a link that ends in .png, .jpg, .gif, .webp or .svg.'; msg.hidden = false; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
    close(); checkpoint(); const p = viewCenter(); addCard('image', p.x, p.y, { src: r.url, w: 280 }, { centre: true });
  };
  inp.addEventListener('input', () => { if (!msg.hidden) { msg.hidden = true; inp.removeAttribute('aria-invalid'); } });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); btn.focus(); } });
  document.body.append(pop); btn.setAttribute('aria-expanded', 'true');
  const b = btn.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
  pop.style.left = Math.max(8, Math.min(innerWidth - pw - 8, b.right + 8)) + 'px';
  pop.style.top = Math.max(8, Math.min(innerHeight - ph - 8, b.top)) + 'px';
  setTimeout(() => document.addEventListener('pointerdown', away, true), 0);
}
/* #143: nothing that is pasted or dropped is left out without a word. A note holds 45,000 characters and a to-do card 400
   lines (backups keep up to 50,000 and 500); what is longer goes on in the next card. */
const NOTE_FULL = 45000, LIST_FULL = 400, GRID_FULL = 600;
function noteParts(text) { const out = []; while (text.length > NOTE_FULL) { let i = text.lastIndexOf('\n', NOTE_FULL); if (i < NOTE_FULL / 2) i = text.lastIndexOf(' ', NOTE_FULL); if (i < NOTE_FULL / 2) i = NOTE_FULL; out.push(text.slice(0, i)); text = text.slice(i).replace(/^[ \n]/, ''); } out.push(text); return out; }
/** Pasted text as notes side by side. #162: a long one is wider, and one with headings, lists or a table shows them at once. */
function pasteNotes(parts, x, y, stay) {
  for (const [i, t] of parts.entries()) { const w = noteWidth(t); addCard('note', x, y, Object.assign({ text: t }, w ? { w } : {}), { stay: stay || i > 0 }); x += (w || 260) + 40; }
  if (parts.some(t => noteWidth(t) && hasMd(t))) { const a = document.activeElement; if (a && a.closest('#canvas .card')) a.blur(); select(null); }
}
function addFromText(text, pos) {
  const raw = String(text || '').replace(/\r/g, ''); text = raw.trim(); if (!text) return;
  const { x, y, stay } = pos || viewCenter(); // stay: one of several, the view shows the first (#90)
  const lines = text.split('\n').filter(l => l.trim());
  if (lines.length > 1 && lines.every(l => /^https?:\/\/\S+$/i.test(l.trim()))) {
    const per = lines.length > 40 ? 8 : 4, at = i => ({ x: x + (i % per) * 300, y: y + Math.floor(i / per) * 280 });
    lines.slice(0, 40).forEach((u, i) => addFromText(u.trim(), Object.assign(at(i), { stay: i > 0 })));
    if (lines.length > 40) { // the rest in one go; their pictures come a few at a time when the board is opened
      lines.slice(40).forEach((l, i) => { const u = l.trim(), p = at(i + 40), pic = /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(u); makeCard(pic ? 'image' : 'link', cur, Object.assign({ x: Math.max(0, Math.round(p.x)), y: Math.max(0, Math.round(p.y)) }, pic ? { src: u } : { url: u, title: readableTitle(u) })); });
      save(); render();
    }
    return toast(`Added ${lines.length} links`);
  }
  const rows = raw.split('\n').filter(l => l.trim()).map(l => l.split('\t')); // untrimmed: a table's first or last cell may be empty
  if (lines.length > 1 && rows[0].length > 1 && rows.every(r => r.length === rows[0].length)) {
    if (rows.length * rows[0].length <= GRID_FULL) return pasteTable(rows, x, y);
    pasteNotes(noteParts(raw.replace(/^(?:[ \t]*\n)+|\s+$/g, '')), x, y);
    return toast(`This table is too big for cards (${rows.length} rows × ${rows[0].length} columns). All of it is in a note.`, 'Make a page of it', () => openDraft(raw, 'page'), 12000);
  }
  const bullet = /^\s*(?:[-*•–]\s+(?:\[[ xX]\]\s*)?|\d+[.)]\s+|\[[ xX]\]\s*)/;
  if (lines.length > 1 && lines.every(l => bullet.test(l) && l.length < 2000)) {
    for (let i = 0; i < lines.length; i += LIST_FULL) addCard('todo', x + i / LIST_FULL * 320, y, { title: i ? `List, part ${i / LIST_FULL + 1}` : 'List', items: lines.slice(i, i + LIST_FULL).map(l => ({ id: uid(), t: l.replace(bullet, '').trim(), d: /^\s*(?:[-*•–]\s+)?\[[xX]\]/.test(l) })) }, { stay: i > 0 });
    return toast(lines.length > LIST_FULL ? `Pasted list → ${Math.ceil(lines.length / LIST_FULL)} to-do lists` : 'Pasted list → to-do list');
  }
  if (/^https?:\/\/\S+$/i.test(text)) {
    if (/\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(text)) addCard('image', x, y, { src: text }, { stay });
    else addCard('link', x, y, { url: text, title: readableTitle(text) }, { stay });
  } else {
    const parts = noteParts(text); pasteNotes(parts, x, y, stay);
    if (lines.length > 5 && typeof openDraft === 'function') toast(parts.length > 1 ? `Pasted as ${parts.length} notes: it was too long for one` : 'Pasted as one note', 'Make a draft of it', () => openDraft(text), 9000); // #140
  }
}

/* --- pointer interaction: drag cards, resize, open boards --- */
function dropTargetAt(px, py, selfId) {
  for (const el of document.elementsFromPoint(px, py)) {
    if (el.closest('#trashTool')) return 'trash';
    const tab = el.closest('.stab'); if (tab) return tab.dataset.id;
    const crumb = el.closest('.crumb');
    if (crumb && !crumb.classList.contains('cur')) return crumb.dataset.id;
    const card = el.closest('.card');
    if (card && card.dataset.type === 'board' && card.dataset.id !== selfId && !descendants(selfId).includes(card.dataset.id)) return card.dataset.id;
  }
  return null;
}
/* #71: the frame a dragged card would join (its centre inside the frame), or null */
function frameUnder(c) {
  const r = rectOf(c.id); if (!r || c.type === 'frame') return null;
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  let best = null;
  for (const f of children(cur)) if (f.type === 'frame' && f.id !== c.id && cx > f.x && cx < f.x + f.w && cy > f.y && cy < f.y + f.h && (!best || f.w * f.h < best.w * best.h)) best = f;
  return best;
}
function markFrame(f) {
  document.querySelectorAll('.card.fdrop').forEach(e => { if (!f || e.dataset.id !== f.id) e.classList.remove('fdrop'); });
  if (f) { const el = canvas().querySelector(`.card[data-id="${f.id}"]`); if (el) el.classList.add('fdrop'); }
}
/* #71: a target that takes a dropped card pulses once (scale 1.02 → 1, --dur-3) */
function pulseDrop(id) {
  if (!id || typeof motionOK !== 'function' || !motionOK()) return;
  requestAnimationFrame(() => { const el = document.querySelector(`#canvas .card[data-id="${id}"], .crumb[data-id="${id}"], .stab[data-id="${id}"]`);
    if (el && el.animate) el.animate([{ transform: 'scale(1.02)' }, { transform: 'none' }], { duration: dur(3), easing: 'cubic-bezier(.2,.8,.2,1)' }); });
}
/* #71: dropped cards settle from their lift back to scale(1) with --ease-spring */
function settleCards(els) {
  if (typeof motionOK !== 'function' || !motionOK()) return;
  const ease = getComputedStyle(document.documentElement).getPropertyValue('--ease-spring').trim() || 'ease-out';
  els.forEach(el => el && el.isConnected && el.animate && el.animate([{ transform: 'scale(1.02)' }, { transform: 'none' }], { duration: dur(3), easing: ease }));
}
function markDrop(t) {
  document.querySelectorAll('.drop').forEach(e => e.classList.remove('drop'));
  if (!t) return;
  if (t === 'trash') return $('#trashTool').classList.add('drop');
  document.querySelectorAll(`.card[data-id="${t}"], .crumb[data-id="${t}"], .stab[data-id="${t}"]`)
    .forEach(e => { if (e.classList.contains('card')) izOn(e); e.classList.add('drop'); });
}
/* #161: while a card is dragged an empty layer over the cards shows the hand and keeps them from reacting to the pointer. A class
   on <body> did that before, but everything takes its cursor from <body>, so each drag began by restyling every card (100 ms). */
function dragCover(cursor) {
  document.querySelectorAll('.dragcover').forEach(e => e.remove()); $('#tools').classList.toggle('carddrag', !!cursor);
  if (cursor) canvas().append(h('div', { class: 'dragcover', style: `cursor:${cursor}`, 'aria-hidden': 'true' }));
}
function onCanvasPointerDown(e) {
  if (mode === 'pen' && e.button === 0) return startStroke(e);
  const onCard = e.target.closest('.card, .conn, .clabel, .ctb');
  if (e.button === 1 || (e.button === 0 && spaceHeld)) return startPan(e); // middle button or Space + drag moves the board
  if (e.button === 0 && !onCard && e.pointerType === 'mouse') { // drag empty space: selection box (left→right window, right→left crossing)
    selectConn(null); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    return startBoxSelect(e);
  }
  if (e.button === 2 && onCard && e.target.matches('textarea, input') && e.target !== document.activeElement) e.preventDefault(); // right-click opens the card menu, it doesn't start typing
  if (e.button > 0 || e.target.closest('.ctb')) return;
  const connEl = e.target.closest('.conn, .clabel');
  if (connEl) { e.preventDefault(); return selectConn(connEl.getAttribute('data-id')); }
  let cardEl_ = e.target.closest('.card');
  if (!cardEl_) { select(null); selectConn(null); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); return; }
  let id = cardEl_.dataset.id, c = S.cards[id];
  if (e.target.closest('.cnh')) return startConnect(e, id, e.target.closest('.cnh').dataset.dir);
  if (c.locked && !e.target.closest('button, a, .ctb')) { e.preventDefault(); if (e.shiftKey) { const ids = new Set(msel.size ? msel : selected ? [selected] : []); ids.has(id) ? ids.delete(id) : ids.add(id); return setMsel([...ids]); } return select(id); }
  if (e.target.closest('.rz')) return startResize(e, cardEl_, c);
  raiseCard(c, cardEl_); // whatever you press on comes to the top, and stays there
  if (e.target.closest('button, a, input[type=checkbox], select')) return;
  const editable = e.target.matches('textarea, input'), a0 = document.activeElement;
  if (editable && cardEl_.contains(a0) && a0.matches('textarea, input')) return; // already typing in this card: place the caret / select text
  if (a0 && a0 !== document.body && a0.closest && a0.closest('#canvas .card') && a0.blur) a0.blur(); // typing in another card ends
  e.preventDefault();
  if (e.shiftKey) { const ids = new Set(msel.size ? msel : selected ? [selected] : []); ids.has(id) ? ids.delete(id) : ids.add(id); return setMsel([...ids]); }
  const group = msel.size > 1 && msel.has(id);
  if (!group && msel.size) setMsel([]);
  const sx = e.clientX, sy = e.clientY;
  let ox = c.x, oy = c.y, moved = false, target = null, members = null, copied = null;
  const wantsCopy = (e.ctrlKey || e.altKey) && !['board', 'frame'].includes(c.type); // Ctrl+drag (Option+drag on a Mac): drag a copy, leave the original
  const mv = ev => {
    let dx = (ev.clientX - sx) / zoom, dy = (ev.clientY - sy) / zoom;
    if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 4) {
      moved = true;
      if (wantsCopy) { // swap the drag over to fresh copies at the same spot
        const ids = group ? [...msel] : [id], out = duplicateCards(ids, { dx: 0, dy: 0, quiet: true });
        if (out.length) { copied = out; id = out[ids.indexOf(id)] || out[0]; c = S.cards[id]; ox = c.x; oy = c.y; cardEl_ = ensureCardEl(id) || cardEl_; document.body.classList.add('copying'); }
      }
      if (group && !copied) members = groupMembers(id);
      else if (group && copied) members = copied.filter(x => x !== id).map(x => ({ c: S.cards[x], x: S.cards[x].x, y: S.cards[x].y, el: ensureCardEl(x) }));
      else if (c.type === 'frame') members = frameMembers(c); else { c.z = ++maxZ; cardEl_.style.zIndex = c.z; }
      cardEl_.classList.add('dragging'); dragCover(copied ? 'copy' : 'grabbing');
      if (document.activeElement) document.activeElement.blur();
      if (members && group) members.forEach(m => m.el && m.el.classList.add('lifted')); // #71: every selected card lifts
    }
    if (moved) {
      if (!SNAP) snapStart(c, members && (group || c.type === 'frame') ? [id, ...members.map(m => m.c.id)] : [id]);
      const sp = snapAt(ox + dx, oy + dy, ev.altKey); dx = sp.x - ox; dy = sp.y - oy;
      c.x = Math.max(0, Math.round(ox + dx)); c.y = Math.max(0, Math.round(oy + dy));
      cardEl_.style.left = c.x + 'px'; cardEl_.style.top = c.y + 'px';
      if (members) members.forEach(m => { m.c.x = Math.max(0, Math.round(m.x + dx)); m.c.y = Math.max(0, Math.round(m.y + dy)); if (m.el) { m.el.style.left = m.c.x + 'px'; m.el.style.top = m.c.y + 'px'; } });
      target = c.type === 'frame' ? null : dropTargetAt(ev.clientX, ev.clientY, id);
      if (group && target && msel.has(target)) target = null;
      markDrop(target); markFrame(!target && !group && c.type !== 'frame' ? frameUnder(c) : null);
      drawConns(); autoScroll(ev);
    }
  };
  const up = () => {
    window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    cardEl_.classList.remove('dragging'); dragCover(null); markDrop(null); document.body.classList.remove('copying'); snapEnd();
    const lifted = [cardEl_, ...document.querySelectorAll('#canvas .card.lifted')]; document.querySelectorAll('#canvas .card.lifted').forEach(e => e.classList.remove('lifted'));
    const fr = moved && !target ? document.querySelector('#canvas .card.fdrop') : null; markFrame(null);
    if (moved) { if (target && target !== 'trash' && target !== c.board) pulseDrop(target); else if (!target) { settleCards(lifted); if (fr) pulseDrop(fr.dataset.id); } }
    if (copied && group) { if (target && target !== 'trash' && target !== c.board) moveMany(copied, target); else { save(); sizeCanvas(); } return; }
    if (moved && group) {
      if (target === 'trash') trashMany([...msel]);
      else if (target && target !== c.board) moveMany([...msel], target);
      else { save(); sizeCanvas(); }
    } else if (moved) {
      if (target === 'trash') { c.x = ox; c.y = oy; trashCard(id); }
      else if (target && target !== c.board) moveCard(id, target);
      else { save(); sizeCanvas(); }
    } else if (e.altKey && typeof openPeek === 'function') openPeek(id); // Alt+click (Option+click): side peek, #86 (PEEK_CLICK)
    else if (c.type === 'board' && e.target.closest('.tile')) openBoard(id);
    else { // #183: one click (or tap) only selects the card, so it can be moved or deleted at once. A double-click / double-tap
      // types: in the field under the pointer, the caret where you clicked, else in its main text
      const FIELDS = 'textarea, input:not([type=checkbox])', fi = editable ? [...cardEl_.querySelectorAll(FIELDS)].indexOf(e.target) : -1;
      const md = e.target.closest('.card.note .md'), was = selected === id;
      const off = editable ? caretAt(e.target, e.clientX, e.clientY) : md ? mdCaret(md, e.clientX, e.clientY, c.text) : null; // before selecting: the card may grow a heading line and move its text
      select(id); // may draw the card again: find the same field in it
      const now = Date.now(), dbl = lastTap.id === id && now - lastTap.t < 450 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 24;
      lastTap = dbl ? { id: null, t: 0, x: 0, y: 0 } : { id, t: now, x: e.clientX, y: e.clientY };
      const live = fi >= 0 ? (ensureCardEl(id) || cardEl_).querySelectorAll(FIELDS)[fi] : null;
      const body = md && dbl ? (ensureCardEl(id) || cardEl_).querySelector('textarea:not(.nhead):not(.nsub)') : null;
      if (dbl || (was && e.target.matches('.td .add'))) editCard(id, live || body, (live || body) && off != null ? { offset: off } : null); // “+ Add a task” works like a button on a selected list
    }
  };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}
let lastTap = { id: null, t: 0, x: 0, y: 0 };
/** Where in a text field's value the point (clientX, clientY) is: a hidden copy of the field, laid out the same way,
 *  answers it (browsers can't hit-test inside a textarea). null if it can't tell. */
function caretAt(f, x, y) {
  const host = f.offsetParent; if (!host || !document.caretRangeFromPoint) return null;
  const cs = getComputedStyle(f), m = document.createElement('div');
  for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'boxSizing', 'textAlign', 'textIndent', 'textTransform', 'wordSpacing', 'tabSize']) m.style[k] = cs[k];
  Object.assign(m.style, { position: 'absolute', left: f.offsetLeft + 'px', top: f.offsetTop - f.scrollTop + 'px', width: f.offsetWidth + 'px', borderStyle: 'solid', borderColor: 'transparent', whiteSpace: f.tagName === 'TEXTAREA' ? 'pre-wrap' : 'pre', overflowWrap: 'break-word', opacity: '0', zIndex: '2147483646', pointerEvents: 'auto', margin: '0' });
  m.textContent = f.value + '\u200b'; host.append(m);
  let off = null;
  try { const r = document.caretRangeFromPoint(x, y); if (r && m.contains(r.startContainer)) off = Math.min(r.startOffset, f.value.length); } finally { m.remove(); }
  return off;
}
/** Start typing in a card: the field you clicked (the caret where you clicked, else at the end), or its main text. */
function editCard(id, field, at) {
  const c = S.cards[id]; if (!c || c.locked) return false;
  const el = ensureCardEl(id); if (!el) return false;
  if (selected !== id) select(id);
  raiseCard(c, el);
  const f = field && el.contains(field) && field.matches('textarea, input:not([type=checkbox])') ? field : el.querySelector('textarea:not(.nhead):not(.nsub):not(.tdx), .ftitle input, input.tt, input.bt') || el.querySelector('textarea');
  if (!f) return false;
  const n = !at || f !== field ? null : at.offset != null ? at.offset : caretAt(f, at.x, at.y);
  el.classList.add('typing'); // shows the text box of a note with headings or lists, which can't take the cursor while hidden
  f.focus({ preventScroll: true }); try { const i = n == null ? f.value.length : n; f.setSelectionRange(i, i); } catch {}
  return true;
}
/** Put a card on top of the others (the last one you touched stays on top). Saved, and shared in a live session, but not an undo step. */
function raiseCard(c, el) {
  if (!c || c.type === 'frame' || (c.z || 0) >= maxZ) { return; }
  c.z = ++maxZ; if (el) el.style.zIndex = c.z;
  if (!saveTimer && !burst) saveNow('arrange'); // otherwise it goes with the change already waiting to be saved
}
/** Card layers from the card menu or the Style panel. */
function cardToFront(id) { const c = S.cards[id]; if (!c) return; c.z = ++maxZ; save(); const el = canvas().querySelector(`.card[data-id="${CSS.escape(id)}"]`); if (el) el.style.zIndex = c.z; }
function cardToBack(id) { // lowest of the cards, but still above slide frames and group boxes (z 0)
  const c = S.cards[id]; if (!c) return;
  const others = children(c.board).filter(k => k.type !== 'frame' && k.id !== c.id), low = Math.min(...others.map(k => k.z || 1), Infinity);
  if (low > 1) c.z = low - 1; else { c.z = 1; others.forEach(k => { k.z = (k.z || 1) + 2 - low; maxZ = Math.max(maxZ, k.z); }); }
  save(); render(); select(id);
}
/** Right-click on a card: a small menu. */
function openCardMenu(id, at) {
  const c = S.cards[id]; if (!c) return;
  if (selected !== id) select(id);
  const a = h('div', { style: `position:fixed;left:${at.clientX}px;top:${at.clientY}px;width:1px;height:1px;pointer-events:none` }); document.body.append(a);
  const item = (icon, label, fn, cls) => h('button', { class: 'cmi' + (cls ? ' ' + cls : ''), role: 'menuitem', type: 'button', onclick: () => { pop.remove(); fn(); } }, lic(icon), h('span', {}, label));
  const hasText = ['note', 'todo', 'link', 'shape', 'board', 'frame'].includes(c.type);
  const menu = h('div', { class: 'menu cardmenu', role: 'menu', 'aria-label': 'Card' },
    hasText && !c.locked ? item('edit', 'Edit text', () => editCard(id)) : null,
    c.type !== 'frame' ? item('front', 'Bring to front', () => cardToFront(id)) : null,
    c.type !== 'frame' ? item('back', 'Send to back', () => cardToBack(id)) : null,
    !['board', 'frame'].includes(c.type) ? item('duplicate', 'Duplicate', () => duplicateCard(id)) : null,
    c.type !== 'frame' && typeof openPeek === 'function' ? item('peek', 'Open in side peek', () => openPeek(id)) : null,
    c.type !== 'draw' ? item('sparkle', 'Copy for AI…', () => openCopyForAI([id])) : null,
    c.type === 'board' && typeof togglePin === 'function' ? item('pin', isPinned('board', id) ? 'Unpin from Home' : 'Pin to Home', () => togglePin('board', id, boardTitle(id))) : null,
    item('trash', 'Delete', () => trashCard(id), 'danger'));
  const pop = popover(a, menu); a.remove();
  pop.addEventListener('keydown', e => { const list = [...pop.querySelectorAll('.cmi')], i = list.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus(); } });
  setTimeout(() => { const f = pop.querySelector('.cmi'); f && f.focus(); }, 0);
}
function frameMembers(f) {
  return children(cur).filter(k => (k.type !== 'frame' || (f.kind !== 'group' && k.kind === 'group')) && k.id !== f.id && !k.locked).map(k => {
    const r = rectOf(k.id); if (!r) return null;
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    return cx > f.x && cx < f.x + f.w && cy > f.y && cy < f.y + f.h ? { c: k, x: k.x, y: k.y, el: canvas().querySelector(`.card[data-id="${k.id}"]`) } : null;
  }).filter(Boolean);
}
function startPan(e) {
  e.preventDefault();
  const w = $('#wrap'), sx = e.clientX, sy = e.clientY, sl = w.scrollLeft, st = w.scrollTop;
  const mv = ev => { w.scrollLeft = sl - (ev.clientX - sx); w.scrollTop = st - (ev.clientY - sy); if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 3) document.body.style.cursor = 'grabbing'; };
  const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); document.body.style.cursor = ''; };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}
function autoScroll(ev) {
  const w = $('#wrap'), r = w.getBoundingClientRect(), m = 40;
  if (ev.clientX > r.right - m) w.scrollLeft += 12; else if (ev.clientX < r.left + m) w.scrollLeft -= 12;
  if (ev.clientY > r.bottom - m) w.scrollTop += 12; else if (ev.clientY < r.top + m) w.scrollTop -= 12;
}
function startResize(e, el, c) {
  e.preventDefault(); e.stopPropagation();
  const wrap = $('#wrap'), sl0 = wrap.scrollLeft, st0 = wrap.scrollTop;
  const sx = e.clientX, sy = e.clientY, ow = c.w, oh = c.h, ox = c.x, edge = e.target.closest('.rz').dataset.edge; // edge: l, r or b; none = the corner
  const both = sizesBoth(c), wide = edge !== 'b', tall = both && (!edge || edge === 'b');
  const minW = c.type === 'shape' || c.type === 'draw' ? 30 : 160, maxW = c.type === 'frame' ? 4000 : 1400;
  // #182: a long note gets taller or shorter as its text wraps again. When its top is above the window, the text you were looking at stays put
  const box0 = el.getBoundingClientRect(), view0 = wrap.getBoundingClientRect(), hold = !both && box0.top < view0.top ? Math.min(1, Math.max(0, (sy - box0.top) / (box0.height || 1))) : null;
  let last = e, raf = 0, since = 0;
  const stay = () => { if (hold == null) return; const r = el.getBoundingClientRect(); wrap.scrollTop += r.top + hold * r.height - sy; };
  const edgeScroll = () => { // at the window's side the board moves along, so a card can become wider than what you see (zoomed in)
    raf = 0; const r = wrap.getBoundingClientRect(), m = 36, a = wrap.scrollLeft, b = wrap.scrollTop;
    if (!((wide && (last.clientX > r.right - m || last.clientX < r.left + m)) || (tall && (last.clientY > r.bottom - m || last.clientY < r.top + m)))) { since = 0; return; }
    if (!since) since = performance.now(); if (performance.now() - since < 300) { raf = requestAnimationFrame(edgeScroll); return; } // only when you stay there
    if (wide) wrap.scrollLeft += last.clientX > r.right - m ? 14 : last.clientX < r.left + m ? -14 : 0;
    if (tall) wrap.scrollTop += last.clientY > r.bottom - m ? 14 : last.clientY < r.top + m ? -14 : 0;
    if (wrap.scrollLeft !== a || wrap.scrollTop !== b) { apply(last); raf = requestAnimationFrame(edgeScroll); }
  };
  const mv = ev => { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 2 && last === e) return; last = ev; apply(ev); if (!raf) raf = requestAnimationFrame(edgeScroll); };
  const apply = ev => {
    const dx = (ev.clientX - sx + wrap.scrollLeft - sl0) / zoom;
    if (edge === 'l') { const right = ox + ow; c.w = Math.max(minW, Math.min(maxW, right, Math.round(ow - dx))); c.x = right - c.w; el.style.left = c.x + 'px'; } // the right side stays where it is
    else if (wide) c.w = Math.max(minW, Math.min(maxW, Math.round(ow + dx)));
    el.style.width = c.w + 'px';
    if (tall) { c.h = Math.max(30, Math.round(oh + (ev.clientY - sy + wrap.scrollTop - st0) / zoom)); el.style.height = c.h + 'px'; }
    if (c.type === 'shape' && c.kind !== 'text') { const o = el.querySelector('.shp'); o && o.replaceWith(shapeSvg(c)); }
    if (c.type === 'draw') el.style.height = Math.round(c.w * c.vh / c.vw) + 'px';
    el.querySelectorAll('textarea').forEach(grow); drawConns(); stay();
  };
  const up = () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); dragCover(null); if (c.w !== ow || c.h !== oh) { save(); sizeCanvas(); stay(); queueOverlays(); } };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  dragCover(edge === 'b' ? 'ns-resize' : edge ? 'ew-resize' : 'nwse-resize'); $('#tools').classList.remove('carddrag'); // nothing is going to the trash here
}
function canvasPos(e) { const r = canvas().getBoundingClientRect(); return { x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom }; }

/* #88: the 8 named tints as colour dots; `by` is which part of a tint is stored (0 the key for notes, 2 the colour
   for board cards). A board card with a colour from before gets a first "Custom" dot showing it. */
function tintDots(curVal, by, pick) {
  const mk = (col, name, on, fn) => h('button', { class: 'dot' + (on ? ' on' : ''), type: 'button', style: `background-color:${col}`, title: name, 'aria-label': 'Colour: ' + name, 'aria-pressed': String(on), onclick: fn });
  const out = CARD_TINTS.map(t => mk(t[2], t[1], String(t[by]).toUpperCase() === String(curVal).toUpperCase(), () => pick(t[by])));
  if (by === 2 && /^#[0-9a-f]{3,8}$/i.test(curVal) && !CARD_TINTS.some(t => t[2].toUpperCase() === curVal)) out.unshift(mk(curVal, 'Custom', true, () => {}));
  return out;
}

/* #103: a long press (about 500 ms, finger held still) on a card selects it and opens its ··· menu. Touch and pen
 * only, so a mouse keeps its right-click; a move of more than 8 px, lifting the finger or a second finger cancels. */
(() => {
  let t = 0, x0 = 0, y0 = 0, id = null;
  const stop = () => { clearTimeout(t); t = 0; id = null; };
  document.addEventListener('pointerdown', e => {
    stop(); if (e.pointerType === 'mouse' || !e.isPrimary) return;
    const card = e.target.closest && e.target.closest('#canvas .card'); if (!card || e.target.closest('.ctb, .cplus, .grip, .rz')) return;
    id = card.dataset.id; x0 = e.clientX; y0 = e.clientY;
    t = setTimeout(() => { const cid = id; stop(); if (!cid || !S.cards[cid]) return;
      if (selected !== cid) select(cid);
      requestAnimationFrame(() => { const b = canvas().querySelector(`.card[data-id="${CSS.escape(cid)}"] > .ctb .tbmore`); if (b) b.click(); });
    }, 500);
  }, true);
  document.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - x0, e.clientY - y0) > 8) stop(); }, true);
  for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, stop, true);
})();
