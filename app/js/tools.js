// Ideaspace — shapes, pen, mind maps, frames, slides panel, present. Loaded as a classic script, in order, by index.html (all files share one global scope).
/* =====================================================================
   2.0 FEATURES: shapes, pen, mind maps, frames & presenting, templates, growth
   ===================================================================== */
function migrate(s) {
  if (!s.spaces || !s.spaces.length) s.spaces = [{ id: 'home', name: 'Space 1' }];
  if (!s.conns) s.conns = {};
  if (!Array.isArray(s.myTemplates)) s.myTemplates = [];
  if (!s.boardBg) s.boardBg = {};
  return s;
}
// Icon of the site itself, asked straight from that site (no third-party icon service sees what you save)
function favicon(url) { try { const u = new URL(url); return u.protocol === 'https:' ? u.origin + '/favicon.ico' : ''; } catch { return ''; } }
function moveTargets(id) {
  const skip = id ? [id, ...descendants(id)] : [];
  const out = [['unsorted', '📥 Unsorted']];
  S.spaces.forEach(sp => { out.push([sp.id, '🗂 ' + sp.name]); boardTree(id, sp.id).filter(b => !skip.includes(b.id)).forEach(b => out.push([b.id, ' '.repeat(b.depth) + b.title])); });
  return out;
}

/* --- shapes (with an optional hand-drawn look) --- */
function seeded(str) {
  let h1 = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h1 = Math.imul(h1 ^ str.charCodeAt(i), 3432918353); h1 = h1 << 13 | h1 >>> 19; }
  let a = h1 >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function roughLine(x1, y1, x2, y2, r) {
  const len = Math.hypot(x2 - x1, y2 - y1), j = Math.min(2.4, len / 70 + 0.7), o = () => (r() - 0.5) * 2 * j;
  const ux = (x2 - x1) / (len || 1), uy = (y2 - y1) / (len || 1), ov = 2 + r() * 2; // slight overshoot at the ends
  return `M${(x1 - ux * ov + o()).toFixed(1)},${(y1 - uy * ov + o()).toFixed(1)} Q${((x1 + x2) / 2 + o() * 1.6).toFixed(1)},${((y1 + y2) / 2 + o() * 1.6).toFixed(1)} ${(x2 + ux * ov + o()).toFixed(1)},${(y2 + uy * ov + o()).toFixed(1)}`;
}
function smoothPath(pts) {
  if (!pts || !pts.length) return '';
  if (pts.length < 3) return `M${pts[0][0]},${pts[0][1]} L${pts[pts.length - 1][0]},${pts[pts.length - 1][1]}`;
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) d += ` Q${pts[i][0]},${pts[i][1]} ${((pts[i][0] + pts[i + 1][0]) / 2).toFixed(1)},${((pts[i][1] + pts[i + 1][1]) / 2).toFixed(1)}`;
  const l = pts[pts.length - 1]; return d + ` L${l[0]},${l[1]}`;
}
function roughEllipse(cx, cy, rx, ry, r) {
  const n = 18, start = r() * Math.PI * 2, pts = [];
  for (let i = 0; i <= n + 1; i++) { const a = start + (i / n) * Math.PI * 2 * 1.04, k = 1 + (r() - 0.5) * 0.035; pts.push([+(cx + Math.cos(a) * rx * k).toFixed(1), +(cy + Math.sin(a) * ry * k).toFixed(1)]); }
  return smoothPath(pts);
}
function shapeSvg(c) {
  const w = c.w, hh = c.h, st = c.stroke || INK[0], fill = c.fill && c.fill !== 'none' ? c.fill : null;
  const s = sv('svg', { class: 'shp', width: w, height: hh, viewBox: `0 0 ${w} ${hh}` });
  const poly = c.kind === 'diamond' ? [[w / 2, 2], [w - 2, hh / 2], [w / 2, hh - 2], [2, hh / 2]] : [[2, 2], [w - 2, 2], [w - 2, hh - 2], [2, hh - 2]];
  if (!c.sketch) {
    if (c.kind === 'ellipse') s.append(sv('ellipse', { cx: w / 2, cy: hh / 2, rx: w / 2 - 1.5, ry: hh / 2 - 1.5, fill: fill || 'none', stroke: st, 'stroke-width': 2 }));
    else if (c.kind === 'rect') s.append(sv('rect', { x: 1.5, y: 1.5, width: w - 3, height: hh - 3, rx: 12, fill: fill || 'none', stroke: st, 'stroke-width': 2 }));
    else s.append(sv('polygon', { points: poly.join(' '), fill: fill || 'none', stroke: st, 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    return s;
  }
  const r = seeded(c.id);
  if (fill) s.append(c.kind === 'ellipse' ? sv('ellipse', { cx: w / 2 + 2, cy: hh / 2 + 2, rx: w / 2 - 3, ry: hh / 2 - 3, fill }) : sv('polygon', { points: poly.map(p => [p[0] + 2, p[1] + 2]).join(' '), fill }));
  for (let pass = 0; pass < 2; pass++) {
    const d = c.kind === 'ellipse' ? roughEllipse(w / 2, hh / 2, w / 2 - 2, hh / 2 - 2, r) : poly.map((p, i) => { const q = poly[(i + 1) % poly.length]; return roughLine(p[0], p[1], q[0], q[1], r); }).join(' ');
    s.append(sv('path', { d, fill: 'none', stroke: st, 'stroke-width': pass ? 1.1 : 1.7, 'stroke-linecap': 'round', opacity: pass ? 0.75 : 1 }));
  }
  return s;
}

/* --- pen (freehand drawing) --- */
let penColor = INK[0], penSize = 3;
function setMode(m) {
  if (m === mode) return;
  mode = m; document.body.classList.toggle('penmode', m === 'pen');
  const pt = $('#penTool'); if (pt) pt.classList.toggle('on', m === 'pen');
  if (m) select(null);
  renderPenBar();
}
function renderPenBar() {
  const b = $('#penbar'); if (!b) return; b.hidden = mode !== 'pen'; if (b.hidden) return; b.innerHTML = '';
  INK.forEach(col => b.append(h('button', { class: 'pdot' + (penColor === col ? ' on' : ''), style: `background:${col}`, title: 'Colour', onclick: () => { penColor = col; renderPenBar(); } })));
  b.append(h('span', { class: 'fsep' }));
  [[2, 'Thin'], [4, 'Medium'], [8, 'Thick']].forEach(([z, t]) => b.append(h('button', { class: 'fbtn' + (penSize === z ? ' on' : ''), title: t, onclick: () => { penSize = z; renderPenBar(); } }, h('i', { style: `display:block;width:20px;height:${z}px;background:#444;border-radius:4px` }))));
  b.append(h('span', { class: 'fsep' }), h('button', { class: 'fbtn', title: 'Stop drawing (Esc)', onclick: () => setMode(null) }, 'Done'));
}
function startStroke(e) {
  e.preventDefault();
  const pts = [canvasPos(e)], tmp = sv('svg', { class: 'tmpstroke', width: 1, height: 1 });
  const line = sv('path', { stroke: penColor, 'stroke-width': penSize, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  tmp.append(line); canvas().append(tmp);
  const mv = ev => { const q = canvasPos(ev), l = pts[pts.length - 1]; if (Math.hypot(q.x - l.x, q.y - l.y) < 2.5 / zoom) return; pts.push(q); line.setAttribute('d', smoothPath(pts.map(p => [p.x, p.y]))); };
  const up = () => {
    window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    tmp.remove(); if (pts.length < 2) return;
    const pad = penSize + 2, xs = pts.map(p => p.x), ys = pts.map(p => p.y);
    const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, vw = Math.max(4, Math.max(...xs) - x0 + pad), vh = Math.max(4, Math.max(...ys) - y0 + pad);
    makeCard('draw', cur, { x: Math.max(0, Math.round(x0)), y: Math.max(0, Math.round(y0)), w: Math.round(vw), vw: +vw.toFixed(1), vh: +vh.toFixed(1), color: penColor, size: penSize, pts: pts.map(p => [+(p.x - x0).toFixed(1), +(p.y - y0).toFixed(1)]) });
    save(); render();
  };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}

/* --- mind maps: drag the ⊕ handle, Tab / Enter to grow ideas --- */
function focusCard(id) { const el = ensureCardEl(id); const f = el && el.querySelector('textarea:not(.nhead):not(.nsub), .ftitle input, input.tt, input.bt'); if (f) { f.focus({ preventScroll: true }); if (f.select && !f.value) f.select(); } }
function makeNodeLike(pid, x, y) {
  const p = S.cards[pid]; x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y));
  if (p.type === 'shape') return makeCard('shape', cur, { kind: p.kind === 'text' ? 'rect' : p.kind, x, y, w: Math.min(p.w, 220), h: p.kind === 'text' ? 70 : Math.min(p.h, 90), stroke: p.stroke, fill: p.fill, sketch: p.sketch, fs: Math.max(14, Math.min(p.fs || 16, 20) - 2), text: '' });
  return makeCard('note', cur, { x, y, w: 220, color: p.type === 'note' ? p.color : 'white', text: '' });
}
/* #47: "Use this look for new lines": the arrow, shape, dash, thickness and colour you like, kept on this device. */
const LOOK_KEY = 'ideaspace.lineLook';
const lineLook = k => { const { head, color, dash, straight, elbow, width } = sanitizeConn(Object.assign({}, k, { from: 'a1', to: 'b1', id: 'c1' })) || {}; return JSON.parse(JSON.stringify({ head, color, dash, straight, elbow, width })); };
function myLineLook() { try { const v = JSON.parse(localStorage.getItem(LOOK_KEY)); return v && typeof v === 'object' ? lineLook(v) : null; } catch { return null; } }
function setLineLook(k) { try { if (k) localStorage.setItem(LOOK_KEY, JSON.stringify(lineLook(k))); else localStorage.removeItem(LOOK_KEY); } catch {} }
function connStyleFrom(pid) { const mine = myLineLook(); if (mine) return mine; const inc = Object.values(S.conns).find(k => k.to === pid) || Object.values(S.conns).find(k => k.from === pid); return inc ? { head: inc.head, color: inc.color, straight: inc.straight } : {}; }
function addChild(pid, dir) {
  const r = rectOf(pid); if (!r || !S.cards[pid]) return;
  const kids = Object.values(S.conns).filter(k => k.from === pid).map(k => rectOf(k.to)).filter(Boolean);
  if (!dir) dir = !kids.length || kids.filter(k => k.x > r.x).length >= kids.filter(k => k.x < r.x).length ? 'r' : 'l'; // Tab: the side that already has ideas
  const p = S.cards[pid], w = p.type === 'shape' ? Math.min(p.w, 220) : 220, hh = p.type === 'shape' ? Math.min(p.h || 70, 90) : 70;
  const side = { r: k => k.x >= r.x + r.w, l: k => k.x + k.w <= r.x, t: k => k.y + k.h <= r.y, b: k => k.y >= r.y + r.h }[dir];
  const same = kids.filter(side);
  let x, y;
  if (dir === 'r' || dir === 'l') {
    x = dir === 'r' ? r.x + r.w + 90 : r.x - 90 - w;
    y = same.length ? Math.max(...same.map(k => k.y + k.h)) + 22 : r.y + r.h / 2 - hh / 2;
  } else {
    y = dir === 'b' ? r.y + r.h + 80 : r.y - 80 - hh;
    x = same.length ? Math.max(...same.map(k => k.x + k.w)) + 24 : r.x + r.w / 2 - w / 2;
  }
  const at = freeNear(cur, x, y, w, hh, null, false); // the next free place on that side, never on top of another card
  const n = makeNodeLike(pid, at.x, at.y); if (noteEmpty(n)) freshNotes.add(n.id);
  addConn(pid, n.id, connStyleFrom(pid));
  save(); selected = n.id; render(); focusCard(n.id); showNew(n.id); // #90
}
function addSibling(id) {
  const inc = Object.values(S.conns).find(k => k.to === id);
  if (inc && rectOf(inc.from)) return addChild(inc.from);
  const r = rectOf(id); if (!r) return;
  const at = freeNear(cur, r.x, r.y + r.h + 30, r.w, Math.min(r.h, 90), null, false);
  const n = makeNodeLike(id, at.x, at.y); save(); selected = n.id; render(); focusCard(n.id); showNew(n.id); // #90
}
function connTargetAt(px, py, self) {
  for (const el of document.elementsFromPoint(px, py)) { const card = el.closest && el.closest('.card'); if (card && card.dataset.id !== self && card.dataset.type !== 'frame') return card.dataset.id; }
  return null;
}
function startConnect(e, fromId, dir = 'r') {
  e.preventDefault(); e.stopPropagation();
  const a = rectOf(fromId), start = { r: { x: a.x + a.w, y: a.y + a.h / 2 }, l: { x: a.x, y: a.y + a.h / 2 }, t: { x: a.x + a.w / 2, y: a.y }, b: { x: a.x + a.w / 2, y: a.y + a.h } }[dir] || { x: a.x + a.w, y: a.y + a.h / 2 };
  const tmp = sv('svg', { class: 'tmpstroke', width: 1, height: 1 }), line = sv('path', { stroke: '#f15a24', 'stroke-width': 2, fill: 'none', 'stroke-dasharray': '6 5' });
  tmp.append(line); canvas().append(tmp); document.body.classList.add('connecting'); // #72: the card under the pointer shows where the line will join
  let moved = false, target = null;
  const mv = ev => {
    const q = canvasPos(ev); if (Math.hypot(q.x - start.x, q.y - start.y) > 8) moved = true;
    line.setAttribute('d', `M${start.x},${start.y} L${q.x},${q.y}`);
    target = connTargetAt(ev.clientX, ev.clientY, fromId); markDrop(target); autoScroll(ev);
  };
  const up = ev => {
    window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    tmp.remove(); markDrop(null); document.body.classList.remove('connecting');
    if (target) { if (addConn(fromId, target, connStyleFrom(fromId))) { save(); drawConns(); } else toast('Those two are already connected'); }
    else if (!moved && dir === 'r') openAddMenu(fromId, canvas().querySelector(`.card[data-id="${fromId}"] .cnh.r`)); // the one "+": click opens the Add menu
    else if (!moved) addChild(fromId, dir);
    else { const q = canvasPos(ev), n = makeNodeLike(fromId, q.x, q.y - 30); addConn(fromId, n.id, connStyleFrom(fromId)); save(); selected = n.id; render(); focusCard(n.id); }
  };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}

/* --- frames & presenting --- */
function framesOf(board) { return children(board).filter(c => c.type === 'frame' && c.kind !== 'group').sort((a, b) => (a.order || 0) - (b.order || 0) || a.y - b.y || a.x - b.x); }
function slideNo(c) { return framesOf(c.board).indexOf(c) + 1; }
function moveFrameOrder(c, dir) {
  const list = framesOf(c.board); list.forEach((f, i) => f.order = i + 1);
  const i = list.indexOf(c), j = i + dir; if (j < 0 || j >= list.length) return;
  [list[i].order, list[j].order] = [list[j].order, list[i].order]; save(); render(); select(c.id);
}
function slidesFor() {
  const fr = framesOf(cur);
  if (fr.length) return fr.map(f => ({ id: f.id, x: f.x, y: f.y, w: f.w, h: f.h }));
  const b = contentBounds(); return b ? [b] : [];
}
function snapshotCanvas() {
  select(null); selConn = null; drawConns();
  const cv = canvas();
  cv.querySelectorAll('textarea').forEach(t => t.textContent = t.value);
  cv.querySelectorAll('input').forEach(i => { if (i.type === 'checkbox') i.toggleAttribute('checked', i.checked); else i.setAttribute('value', i.value); });
  const cl = cv.cloneNode(true);
  if (virt) { const have = new Set([...cv.querySelectorAll('.card')].map(e => e.dataset.id)); virtKids.forEach(id => { const c = S.cards[id]; if (c && !have.has(id)) { const el = cardEl(c); el.querySelectorAll('textarea').forEach(t => t.textContent = t.value); cl.append(el); } }); } // big boards: every card, not only those on screen
  cl.removeAttribute('id'); cl.style.transform = '';
  cl.querySelectorAll('.ctb, .cnh, .rz, .hint, .tmpstroke, .selbox, .cbend, input.add, .cplus, .grip').forEach(e => e.remove());
  cl.querySelectorAll('.msel').forEach(e => e.classList.remove('msel'));
  cl.querySelectorAll('textarea, input').forEach(e => { e.readOnly = true; e.tabIndex = -1; });
  return cl;
}
/* --- Slides panel (like Keynote's slide navigator): thumbnails, reorder, new, duplicate, delete, tidy --- */
let slidesOpen = localStorage.getItem('ideaspace.slidesPanel') === '1', slidesT;
function liteClone() { // a copy of the board for thumbnails — no side effects on the real one
  const cv = canvas();
  cv.querySelectorAll('textarea').forEach(t => t.textContent = t.value);
  const cl = cv.cloneNode(true); cl.removeAttribute('id'); cl.style.transform = ''; cl.style.transition = 'none';
  cl.querySelectorAll('.ctb, .cnh, .rz, .hint, .tmpstroke, .selbox, .cbend, input.add, .cplus, .grip, .card.frame:not(.grp) .ftitle').forEach(e => e.remove());
  cl.querySelectorAll('.sel, .msel').forEach(e => e.classList.remove('sel', 'msel'));
  return cl;
}
function slideThumb(f, W, src) {
  const k = W / f.w, Hh = Math.round(f.h * k), cl = (src || liteClone()).cloneNode(true);
  cl.style.transform = `translate(${-f.x * k}px,${-f.y * k}px) scale(${k})`;
  return h('div', { class: 'sthumb', style: `width:${W}px;height:${Hh}px` }, cl);
}
function toggleSlides(on = !slidesOpen) {
  slidesOpen = on; try { localStorage.setItem('ideaspace.slidesPanel', on ? '1' : '0'); } catch {}
  document.body.classList.toggle('slidesopen', on); $('#slidesBtn').classList.toggle('on', on); renderSlides(); if (typeof markView === 'function') markView();
}
function refreshSlides() { if (!slidesOpen) return; clearTimeout(slidesT); slidesT = setTimeout(renderSlides, 350); }
function renderSlides() {
  const box = $('#slidesPanel'); box.hidden = !slidesOpen; if (!slidesOpen) return;
  const frames = framesOf(cur), src = frames.length ? liteClone() : null;
  const list = h('div', { class: 'slist' });
  let dragId = null;
  frames.forEach((f, i) => {
    const item = h('div', { class: 'sitem' + (selected === f.id ? ' on' : ''), draggable: true, dataset: { id: f.id }, title: 'Click to go to this slide · drag to reorder',
      onclick: e => { if (!e.target.closest('button')) goToFrame(f, { fit: true }); } },
      h('div', { class: 'sno' }, i + 1),
      h('div', { class: 'sbody' }, slideThumb(f, 150, src), h('div', { class: 'sttl' }, f.title || 'Slide ' + (i + 1)),
        h('div', { class: 'sact' },
          h('button', { title: 'Present from this slide', onclick: () => present(f.id) }, lic('present')),
          h('button', { title: 'Duplicate slide', onclick: () => duplicateSlide(f) }, lic('duplicate')),
          h('button', { title: 'Delete slide (and what is on it)', onclick: () => deleteSlide(f) }, lic('trash')))));
    item.addEventListener('dragstart', e => { dragId = f.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'slide'); item.classList.add('dragging'); });
    item.addEventListener('dragend', () => { item.classList.remove('dragging'); list.querySelectorAll('.dropb, .dropa').forEach(x => x.classList.remove('dropb', 'dropa')); });
    item.addEventListener('dragover', e => { if (!dragId) return; e.preventDefault(); const r = item.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2; list.querySelectorAll('.dropb, .dropa').forEach(x => x.classList.remove('dropb', 'dropa')); item.classList.add(after ? 'dropa' : 'dropb'); });
    item.addEventListener('drop', e => {
      e.preventDefault(); if (!dragId || dragId === f.id) return;
      const r = item.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
      const order = frames.filter(x => x.id !== dragId), moved = S.cards[dragId];
      order.splice(order.indexOf(f) + (after ? 1 : 0), 0, moved); order.forEach((x, n) => x.order = n + 1);
      dragId = null; save(); render();
    });
    list.append(item);
  });
  box.innerHTML = '';
  box.append(h('div', { class: 'shead' }, h('b', {}, 'Slides'), h('span', { class: 'scount' }, frames.length || ''),
      h('button', { class: 'sx', title: 'Close', onclick: () => toggleSlides(false) }, lic('close'))),
    frames.length ? list : h('div', { class: 'sempty' }, 'No slides yet.', h('br'), 'A slide is a frame on your board — everything inside it is shown when you present.'),
    slideNotesBox(frames),
    h('div', { class: 'sfoot' },
      h('button', { class: 'snew', onclick: () => newSlide() }, '＋ New slide'),
      frames.length > 1 ? h('button', { class: 'stidy', title: 'Line the slides up in order, with what is on them', onclick: tidySlides }, ...il('grid', 'Tidy')) : null,
      frames.length ? h('button', { class: 'splay', title: 'Present from the first slide', onclick: () => present() }, ...il('present', 'Play')) : null));
}
const SLIDE_FX = [['', 'Same as the show'], ['move', 'Move (zoom)'], ['dissolve', 'Dissolve'], ['push', 'Push'], ['none', 'None']];
/** Speaker notes and transition for the selected slide (in the Slides panel). */
function slideNotesBox(frames) {
  const f = frames.find(x => x.id === selected);
  if (!f) return frames.length ? h('div', { class: 'snotes muted' }, 'Select a slide to write its speaker notes.') : '';
  const n = frames.indexOf(f) + 1;
  const ta = h('textarea', { class: 'inp snote', rows: 4, placeholder: 'What you want to say on this slide (only you see this while presenting)', 'aria-label': `Speaker notes for slide ${n}`, value: f.notes || '' });
  ta.addEventListener('input', () => { if (ta.value) f.notes = ta.value.slice(0, 50000); else delete f.notes; save(); });
  ta.addEventListener('blur', () => checkpoint());
  const sel = h('select', { class: 'inp', 'aria-label': `Transition into slide ${n}`, onchange: () => { checkpoint(); if (sel.value) f.fx = sel.value; else delete f.fx; save(); } },
    ...SLIDE_FX.map(([v, t]) => h('option', { value: v, selected: (f.fx || '') === v }, t)));
  return h('div', { class: 'snotes' }, h('label', {}, `Speaker notes · slide ${n}`), ta, h('label', {}, 'Transition into this slide'), sel);
}
// Shows a slide. Only when you pick a slide yourself (fit: true, from the slide list) and it doesn't fit the view
// does the zoom go down to fit it; it never zooms in. Making, copying or lining up slides only pans.
function goToFrame(f, { fit = false } = {}) {
  const w = $('#wrap');
  if (fit && (f.w * zoom > w.clientWidth - 80 || f.h * zoom > w.clientHeight - 80)) setZoom(Math.max(0.2, Math.min(w.clientWidth / (f.w + 160), (w.clientHeight - 40) / (f.h + 160))));
  showRect(f);
  select(f.id); refreshSlides();
}
/* #25 / #65: Present on a board with no frames: a small drawing, one sentence, one button (Add a frame), and a quiet
   way to present the whole board as before. */
function noFramesScreen() {
  let close = null;
  const deckMode = typeof SLIDES_TOOL !== 'undefined' && SLIDES_TOOL; // slides live in decks (the Slides tool); frames on a board are groups
  const body = h('div', { class: 'emptyscr' }, emptyArt('present'), h('p', {}, deckMode ? 'Slides live in a deck: make one, then send cards from this board to it.' : 'Each frame on a board becomes a slide: draw one around what you want to show.'),
    h('button', { class: 'linkbtn', type: 'button', onclick: () => { close(); present(null, { whole: true }); } }, 'Present the whole board instead'));
  close = modal('No slides yet', body, [h('button', { class: 'btn pri', type: 'button', onclick: () => { close(); if (deckMode) setTool('slides').then(() => newToolDoc()); else newSlide(); } }, deckMode ? 'Make a deck' : 'Add a frame')], 'small');
  const b = document.querySelector('.modal .mact .btn.pri'); b && b.focus();
}
function newSlide() {
  checkpoint();
  const fr = framesOf(cur), last = fr[fr.length - 1], b = contentBounds();
  const w = last ? last.w : 960, hh = last ? last.h : 540;
  let x, y;
  if (last) { x = last.x + last.w + 100; y = last.y; }
  else if (b && children(cur).length) { x = Math.round(b.x + b.w + 100); y = Math.round(Math.max(40, b.y)); }
  else { x = 80; y = 80; }
  const f = makeCard('frame', cur, { x, y, w, h: hh });
  save(); render(); goToFrame(f);
  return f;
}
function slideMembersAll(frames) { // each card belongs to the smallest slide that holds its centre
  const own = new Map(frames.map(f => [f.id, []]));
  children(cur).filter(k => k.type !== 'frame').forEach(k => {
    const r = rectOf(k.id); if (!r) return; const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const fs = frames.filter(f => cx > f.x && cx < f.x + f.w && cy > f.y && cy < f.y + f.h).sort((a, b) => a.w * a.h - b.w * b.h);
    if (fs.length) own.get(fs[0].id).push(k);
  });
  return own;
}
function tidySlides() {
  checkpoint();
  const fr = framesOf(cur); if (fr.length < 2) return;
  const own = slideMembersAll(fr), x0 = Math.min(...fr.map(f => f.x)), y0 = Math.min(...fr.map(f => f.y)), per = 4, gap = 100;
  let x = x0, y = y0, rowH = 0;
  fr.forEach((f, i) => {
    if (i && i % per === 0) { x = x0; y += rowH + gap; rowH = 0; }
    const dx = x - f.x, dy = y - f.y; f.x += dx; f.y += dy;
    own.get(f.id).forEach(k => { k.x += dx; k.y += dy; });
    x += f.w + gap; rowH = Math.max(rowH, f.h);
  });
  // cards that were on no slide go below, so nothing ends up hidden under a slide
  const onSlide = new Set([...own.values()].flat().map(k => k.id)), bottom = y + rowH + gap;
  const loose = children(cur).filter(k => k.type !== 'frame' && !onSlide.has(k.id));
  const lx = Math.min(...loose.map(k => k.x)), ly = Math.min(...loose.map(k => k.y));
  if (loose.length) loose.forEach(k => { k.x += x0 - lx; k.y += bottom - ly; });
  save(); render(); showRect(rectOfIds(framesOf(cur).map(f => f.id)));
  toast('Slides lined up in order', 'Undo', () => undo());
}
function duplicateSlide(f) {
  checkpoint();
  const fr = framesOf(cur), own = slideMembersAll(fr).get(f.id) || [], last = fr[fr.length - 1];
  const dx = last.x + last.w + 100 - f.x, dy = last.y - f.y, map = {};
  fr.forEach(x => { if ((x.order || 0) > (f.order || 0)) x.order = (x.order || 0) + 1; });
  const nf = makeCard('frame', cur, { x: f.x + dx, y: f.y + dy, w: f.w, h: f.h, title: (f.title || 'Slide') + ' copy' }); nf.order = (f.order || 0) + 1;
  own.filter(k => k.type !== 'board').forEach(k => { const c = JSON.parse(JSON.stringify(k)); c.id = uid(); c.x += dx; c.y += dy; c.created = Date.now(); S.cards[c.id] = c; map[k.id] = c.id; });
  Object.values(S.conns).filter(k => map[k.from] && map[k.to]).forEach(k => { const id = uid(); S.conns[id] = Object.assign(JSON.parse(JSON.stringify(k)), { id, from: map[k.from], to: map[k.to] }); });
  framesOf(cur).forEach((x, i) => x.order = i + 1);
  save(); render(); goToFrame(nf);
}
function deleteSlide(f) {
  const own = slideMembersAll(framesOf(cur)).get(f.id) || [];
  trashMany([f.id, ...own.map(k => k.id)]);
}

/* --- Present (like Keynote): black stage, transitions, slide overview, timer, jump by number --- */
function present(startId, { whole = false } = {}) {
  const slides = slidesFor(); if (!slides.length) return toast('This board is empty — add something to present.');
  if (!framesOf(cur).length && !whole) return noFramesScreen(); // #25 / #65: a friendly screen instead of a tip
  setMode(null);
  const cl = snapshotCanvas(), stage = h('div', { class: 'pstage' }, cl), num = h('span', { class: 'pnum' }), clock = h('span', { class: 'pclock' }, '0:00'), prog = h('div', { class: 'pprog', role: 'progressbar', 'aria-valuemin': '1' });
  const bg = canvasBgOf(cur); // #122: a background someone picked shows behind the slides too
  let i = Math.max(0, slides.findIndex(s => s.id === startId)), idleT, busy = false, typed = '', typedT;
  let fx = localStorage.getItem('ideaspace.transition') || 'move';
  const t0 = Date.now(), tick = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 1000);
  const fit = () => { const s = slides[i], vw = stage.clientWidth || ov.clientWidth, vh = stage.clientHeight || ov.clientHeight, k = Math.min(vw / s.w, vh / s.h) * 0.96; cl.style.transform = `translate(${vw / 2 - (s.x + s.w / 2) * k}px,${vh / 2 - (s.y + s.h / 2) * k}px) scale(${k})`; num.textContent = `${i + 1} / ${slides.length}`; prog.style.transform = `scaleX(${(i + 1) / slides.length})`; prog.setAttribute('aria-valuemax', slides.length); prog.setAttribute('aria-valuenow', i + 1); prog.setAttribute('aria-valuetext', `Frame ${i + 1} of ${slides.length}`); };
  const jump = () => { cl.style.transition = 'none'; fit(); void cl.offsetWidth; cl.style.transition = ''; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const go = async n => {
    n = Math.max(0, Math.min(slides.length - 1, n)); if (n === i || busy) return;
    const dir = n > i ? 1 : -1; i = n; showNotes();
    const own = S.cards[slides[i].id] && S.cards[slides[i].id].fx, pick = ['move', 'dissolve', 'push', 'none'].includes(own) ? own : fx;
    const fx_ = pick !== 'none' && typeof motionOK === 'function' && !motionOK() ? 'dissolve' : pick; // #77: with reduced motion every transition is a fade
    if (fx_ === 'move') return fit();
    if (fx_ === 'none') return jump();
    busy = true;
    if (fx_ === 'dissolve') { stage.style.transition = 'opacity .28s'; stage.style.opacity = 0; await wait(280); jump(); stage.style.opacity = 1; await wait(320); }
    else if (fx_ === 'push') {
      stage.style.transition = 'transform .38s cubic-bezier(.5,0,.3,1)'; stage.style.transform = `translateX(${-dir * 100}%)`; await wait(380);
      stage.style.transition = 'none'; stage.style.transform = `translateX(${dir * 100}%)`; jump(); void stage.offsetWidth;
      stage.style.transition = 'transform .38s cubic-bezier(.2,0,.3,1)'; stage.style.transform = ''; await wait(400);
    }
    stage.style.transition = ''; busy = false;
  };
  const fxSel = h('select', { class: 'pfx', title: typeof motionOK === 'function' && !motionOK() ? 'Transition between slides (reduced motion is on: they play as a fade)' : 'Transition between slides', onchange: () => { fx = fxSel.value; try { localStorage.setItem('ideaspace.transition', fx); } catch {} } },
    ...[['move', 'Move (zoom)'], ['dissolve', 'Dissolve'], ['push', 'Push'], ['none', 'None']].map(([v, t]) => h('option', { value: v, selected: v === fx }, t)));
  // presenter view: this slide's speaker notes and what comes next (S or the 🗒 button)
  const notesPane = h('div', { class: 'pnotes', role: 'complementary', 'aria-label': 'Speaker notes', 'aria-live': 'polite', hidden: localStorage.getItem('ideaspace.presenter') !== '1' });
  const showNotes = () => {
    if (notesPane.hidden) return;
    const c = S.cards[slides[i].id], next = slides[i + 1], nc = next && S.cards[next.id];
    notesPane.replaceChildren(...[
      h('div', { class: 'pnh' }, h('b', {}, `Slide ${i + 1} of ${slides.length}`), clock.cloneNode(true)),
      h('div', { class: 'pnt' }, (c && c.notes) || 'No speaker notes for this slide. Add them in the Slides panel.'),
      h('div', { class: 'pnn' }, next ? `Next: ${(nc && nc.title) || 'Slide ' + (i + 2)}` : 'Last slide'),
      next ? slideThumb(next, 260, cl.cloneNode(true)) : null].filter(Boolean));
  };
  const toggleNotes = () => { notesPane.hidden = !notesPane.hidden; try { localStorage.setItem('ideaspace.presenter', notesPane.hidden ? '0' : '1'); } catch {} ov.classList.toggle('withnotes', !notesPane.hidden); showNotes(); jump(); };
  const notesTick = setInterval(() => { const c = notesPane.querySelector('.pclock'); if (c) c.textContent = clock.textContent; }, 1000);
  let grid = null;
  const toggleGrid = () => {
    if (grid) { grid.remove(); grid = null; return; }
    const src = cl.cloneNode(true); src.style.transition = 'none';
    grid = h('div', { class: 'pgrid' }, ...slides.map((s, n) => h('button', { class: 'pg' + (n === i ? ' on' : ''), onclick: e => { e.stopPropagation(); toggleGrid(); i = n; jump(); } },
      slideThumb(s, 240, src), h('span', {}, `${n + 1}${S.cards[s.id] && S.cards[s.id].title ? ' · ' + S.cards[s.id].title : ''}`))));
    ov.append(grid);
  };
  const ov = h('div', { id: 'present', class: notesPane.hidden ? '' : 'withnotes' }, stage, notesPane, prog, h('div', { class: 'pbar' },
    h('button', { title: 'Previous (←)', onclick: () => go(i - 1) }, lic('chevL')), num, h('button', { title: 'Next (→ or Space)', onclick: () => go(i + 1) }, lic('chevR')),
    h('i', { class: 'psep' }), h('button', { title: 'All slides (G)', onclick: toggleGrid }, lic('grid')), h('button', { title: 'Speaker notes and next slide (S)', 'aria-label': 'Presenter view', onclick: toggleNotes }, lic('note')), fxSel, clock,
    h('i', { class: 'psep' }), h('button', { title: 'Save the slides as a PDF', onclick: () => printSlides(slides) }, ...il('page', 'PDF')), h('button', { title: 'Stop presenting (Esc)', onclick: () => close() }, lic('close'))));
  const key = e => {
    if (e.target === fxSel) return;
    e.stopPropagation();
    if (/^[0-9]$/.test(e.key)) { typed += e.key; clearTimeout(typedT); typedT = setTimeout(() => typed = '', 1500); num.textContent = 'Go to ' + typed; return; }
    if (e.key === 'Enter' && typed) { e.preventDefault(); const n = +typed - 1; typed = ''; return go(n); }
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'n'].includes(e.key)) { e.preventDefault(); go(i + 1); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p'].includes(e.key)) { e.preventDefault(); go(i - 1); }
    else if (e.key === 'Home') go(0); else if (e.key === 'End') go(slides.length - 1);
    else if (e.key === 'g' || e.key === 'G') toggleGrid();
    else if (e.key === 's' || e.key === 'S') toggleNotes();
    else if (e.key === 'b' || e.key === 'B') ov.classList.toggle('blank');
    else if (e.key === 'Escape') { if (grid) toggleGrid(); else close(); }
  };
  const wake = () => { ov.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => ov.classList.add('idle'), 2500); };
  const fsChange = () => { if (!document.fullscreenElement && document.body.contains(ov)) close(); else jump(); };
  function close() {
    document.removeEventListener('keydown', key, true); removeEventListener('resize', jump); document.removeEventListener('fullscreenchange', fsChange);
    clearTimeout(idleT); clearInterval(tick); clearInterval(notesTick); ov.remove(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  document.addEventListener('keydown', key, true); addEventListener('resize', jump); ov.addEventListener('pointermove', wake);
  ov.addEventListener('click', e => { if (e.target.closest('.pbar, a, .pgrid')) return; if (ov.classList.contains('blank')) return ov.classList.remove('blank'); go(e.clientX > ov.clientWidth / 3 ? i + 1 : i - 1); });
  if (bg.set) { paintBg(stage, bg); ov.classList.add('hasbg'); ov.style.setProperty('--cbg', bg.colour); }
  document.body.append(ov);
  jump(); wake(); showNotes();
  if (ov.requestFullscreen) ov.requestFullscreen().then(() => document.addEventListener('fullscreenchange', fsChange)).catch(() => {});
}

function printSlides(slides) {
  const PW = 1122.5, PH = 631; // 297 × 167 mm (16:9) at 96 dpi
  const box = h('div', { id: 'print' }), bg = canvasBgOf(cur); // #122
  slides.forEach(s => { const cl = snapshotCanvas(), k = Math.min(PW / s.w, PH / s.h); cl.style.transform = `translate(${PW / 2 - (s.x + s.w / 2) * k}px,${PH / 2 - (s.y + s.h / 2) * k}px) scale(${k})`; const pg = h('div', { class: 'ppage' }, cl); if (bg.set) paintBg(pg, bg); box.append(pg); });
  document.querySelectorAll('#print').forEach(e => e.remove());
  document.body.append(box);
  const done = () => { box.remove(); removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  toast('In the print window choose “Save as PDF”.');
  setTimeout(() => window.print(), 350);
}

/* #93: the slim item bar for Map, Page and Slides, the same pattern as the card bar (#91): 28 px buttons, one colour
   button with a popover of dots, the kind's main actions, and ··· for the rest with Delete last in danger colour. */
function slimMenu(anchor, items) {
  const menu = h('div', { class: 'menu ctbmenu', role: 'menu', 'aria-label': 'More actions' }); let p = null;
  for (const x of items.filter(Boolean)) {
    if (x === 'hr') { menu.append(h('hr')); continue; }
    const [icon, text, fn, o = {}] = x;
    menu.append(h('button', { type: 'button', class: 'mitem' + (o.danger ? ' danger' : '') + (o.cls ? ' ' + o.cls : ''), role: 'menuitem', disabled: o.off || null, onclick: () => { if (p) p.remove(); fn(); } }, il(icon, text)));
  }
  menu.addEventListener('keydown', e => { // #95: Esc closes (back to its button); ↑ ↓ walk the items
    const bs = [...menu.querySelectorAll('button:not([disabled])')], i = bs.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (p) p.remove(); if (anchor && anchor.isConnected) anchor.focus({ preventScroll: true }); }
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && bs.length) { e.preventDefault(); e.stopPropagation(); bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus({ preventScroll: true }); }
  });
  p = popover(anchor, menu); const f = menu.querySelector('button:not([disabled])'); if (f) f.focus({ preventScroll: true }); return p;
}
function slimBar({ label, colour, main = [], more, cls = '' }) {
  const bar = h('div', { class: 'ctb ibar' + (cls ? ' ' + cls : ''), role: 'toolbar', 'aria-label': label });
  const sep = () => h('span', { class: 'tsep', 'aria-hidden': 'true' });
  if (colour) {
    const t = colour.title || 'Colour', now = colour.cur || '';
    const b = h('button', { type: 'button', class: 'tbcol', title: t, 'aria-label': t, 'aria-haspopup': 'true' }, h('span', { class: 'cdot', style: `background:${now || 'var(--raised)'}` }));
    b.onclick = () => { let p = null; const row = h('div', { class: 'dotrow' }, ...colour.list.map(([v, n]) => h('button', { type: 'button', class: 'dot' + (now === v ? ' on' : ''), title: n, 'aria-label': t + ': ' + n, 'aria-pressed': String(now === v), style: `background-color:${v || 'var(--raised)'}`, onclick: () => { if (p) p.remove(); colour.pick(v); } })));
      p = popover(b, h('div', { class: 'menu ctbpop', role: 'group', 'aria-label': t }, row)); const f = row.querySelector('.on') || row.firstChild; if (f) f.focus({ preventScroll: true }); };
    bar.append(b);
  }
  const m = main.filter(Boolean); if (m.length) { if (bar.children.length) bar.append(sep()); bar.append(...m); }
  if (more) { const mb = h('button', { type: 'button', class: 'tbmore', title: 'More', 'aria-label': 'More actions', 'aria-haspopup': 'menu', onclick: () => slimMenu(mb, more()) }, lic('more')); if (bar.children.length) bar.append(sep()); bar.append(mb); }
  bar.addEventListener('pointerdown', e => e.stopPropagation());
  return bar;
}
/** Place a slim bar above a target element, inside a positioned container (below the target when there's no room). */
function placeSlimBar(bar, target, box) {
  if (!bar || !target || !box || !bar.isConnected) return;
  const r = target.getBoundingClientRect(), s = box.getBoundingClientRect(), bh = bar.offsetHeight || 36, bw = bar.offsetWidth || 120;
  let top = r.top - s.top + box.scrollTop - bh - 8; if (top < box.scrollTop + 4) top = r.bottom - s.top + box.scrollTop + 8;
  const left = Math.max(box.scrollLeft + 4, Math.min(box.scrollLeft + box.clientWidth - bw - 4, r.left - s.left + box.scrollLeft));
  bar.style.left = Math.round(left) + 'px'; bar.style.top = Math.round(top) + 'px';
}

/* ---------------- #114: one inspector pattern (Board, Map, Slides) ----------------
 * One right-side panel, 280px wide, the same in every tool: a header naming what is selected ("Selected card",
 * "Selected idea", "Selected item"), a ✕ (and Esc) to close it, then sections in one fixed order. The slim floating
 * bars stay the quick path; the inspector holds the rest. Map and Slides show it open; on the board it starts closed
 * and opens from the Style popover's "Details". */
const INSP_ORDER = ['Content', 'Look', 'Arrange', 'Links', 'Danger'];
const INSP_CLOSED = { board: true, map: false, slides: false };
/** tool: 'board' | 'map' | 'slides'; cls: extra classes (keeps the tool's own panel class); title: the header;
 *  sub: an optional small line under it; sections: { Content: [nodes], Look: [...], … } in any order;
 *  onClose: called after ✕ / Esc (the tool redraws). */
function inspector({ tool, cls = '', title, sub = null, sections = {}, label, onClose }) {
  const close = () => { INSP_CLOSED[tool] = true; if (onClose) onClose(); };
  const side = h('aside', { class: ('insp ' + cls).trim(), 'data-insp': tool, 'aria-label': label || title });
  side.append(h('div', { class: 'insp-head' }, h('h2', { class: 'insp-title' }, title),
    h('button', { class: 'insp-x', type: 'button', title: 'Close the inspector (Esc)', 'aria-label': 'Close the inspector', onclick: close }, lic('close'))));
  if (sub) side.append(typeof sub === 'string' ? h('div', { class: 'mhead insp-sub' }, sub) : sub);
  for (const name of INSP_ORDER) {
    const kids = (sections[name] || []).filter(Boolean); if (!kids.length) continue;
    side.append(h('section', { class: 'insp-sec', 'data-sec': name }, h('h3', { class: 'insp-lab' }, name), ...kids));
  }
  side.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); e.stopPropagation(); close(); } });
  return side;
}
/** The closed inspector: a small "Details" button where the panel was, to open it again. */
function inspectorTab({ tool, cls = '', onOpen }) {
  return h('aside', { class: ('insp-collapsed ' + cls).trim(), 'data-insp': tool },
    h('button', { class: 'btn insp-open', type: 'button', title: 'Show the inspector', 'aria-label': 'Open the inspector', onclick: () => { INSP_CLOSED[tool] = false; if (onOpen) onOpen(); } }, ...il('eye', 'Details')));
}
