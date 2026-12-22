// Ideaspace — the Map tool's rail (step 2.10). Same look as the Board's and the Slides' rails: Select, Node (with its
// shapes), Connector (straight, curved, elbow), Branch, Group box, Label, Pen, Layout (auto-arrange), Flow / Mind map,
// Canvas background, and Trash last under a divider. Groups, labels and pen strokes are map objects: they can be
// picked, moved, edited and deleted, and undo covers them like everything else in the map.
// Loaded as a classic script after map.js and deckrail.js (it uses ic, railPop, inkSvg and INK_COLORS from there).
const MAP_RAIL_ICONS = {
  select: RAIL_ICONS.select, node: 'M7 6h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z',
  connector: 'M6 18a2 2 0 1 0 0-.01|M18 6a2 2 0 1 0 0-.01|M7.5 16.5l9-9', branch: 'M5 5v14|M5 12h5l4-5h5|M10 12l4 5h5',
  group: 'M3 7V3h4|M17 3h4v4|M21 17v4h-4|M7 21H3v-4|M8 9h8v6H8z', label: 'M4 7V5h11v2|M9.5 5v12|M7.5 17h4|M15 13h6|M18 13v6',
  pen: RAIL_ICONS.pen, layout: 'M4 4h6v5H4z|M14 15h6v5h-6z|M4 15h6v5H4z|M7 9v6|M10 17.5h4', mode: 'M3 12h4|M7 8h7v8H7z|M14 12h7|M18.5 9.5L21 12l-2.5 2.5',
  background: RAIL_ICONS.background, trash: RAIL_ICONS.trash,
};
const MAP_SHAPES_UI = [['rounded', 'Rounded', MAP_RAIL_ICONS.node], ['rect', 'Rectangle', 'M4 6h16v12H4z'], ['diamond', 'Diamond (decision)', 'M12 3l9 9-9 9-9-9z'], ['circle', 'Circle', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z'], ['terminal', 'Start / end', 'M8 7h8a5 5 0 0 1 0 10H8A5 5 0 0 1 8 7z']];
const MAP_CURVES_UI = [['curved', 'Curved', 'M4 18C10 18 14 6 20 6'], ['straight', 'Straight', 'M4 18L20 6'], ['elbow', 'Elbow', 'M4 18h8V6h8']];
const MAP_BGS = ['#F7F1E5', '#FFFFFF', '#EEF3F8', '#E9F2EC', '#14110F', '#2B2420', '#1F3B36', '#23314F'];
Object.assign(MP, { tool: 'select', shape: 'rounded', curve: 'curved', pen: { color: '#F15A24', width: 4 }, pick: null, linkFrom: null });
const MAP_KEYS = { v: 'select', n: 'node', c: 'connector', g: 'group', l: 'label', t: 'label', p: 'pen', a: 'layout', m: 'mode', b: 'background' };

/* ---------- small helpers ---------- */
function mpDarkBg(c) { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return false; const v = parseInt(m[1], 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255; return 0.2126 * r + 0.7152 * g + 0.0722 * b < 110; }
function mpDiamond(fill) { const s = sv('svg', { class: 'mpdia', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }); s.append(sv('polygon', { points: '50,1 99,50 50,99 1,50', fill: fill || 'var(--paper,#fff)', 'vector-effect': 'non-scaling-stroke' })); return s; }
function mpPickObj(p) { const d = MP.doc; if (!p || !d) return null; const list = { group: d.groups, label: d.labels, ink: d.ink, edge: d.edges }[p.t] || []; return list.find(x => x.id === p.id) || null; }
/** Pointer position in map coordinates (the same space as an idea's x / y). */
function mpAt(ev) { const st = MP.root.querySelector('.mpstage'), r = st.getBoundingClientRect(); return { x: (ev.clientX - r.left) / MP.k - MP_PAD + MP.L.x0, y: (ev.clientY - r.top) / MP.k - MP_PAD + MP.L.y0 }; }
/** Ideas keep their places when something is placed by hand: pin the ones still placed by the layout. */
function mpPinAll() { for (const [k, q] of MP.L.pos) { const m = MP.doc.nodes[k]; if (m && !Number.isFinite(m.x)) { m.x = Math.round(q.x + MP.L.x0); m.y = Math.round(q.y + MP.L.y0); } } }
function mpSetTool(t) { MP.tool = t; MP.linkFrom = null; if (t !== 'select') MP.pick = null; drawMap(); const b = MP.root && MP.root.querySelector(`.mprail [data-tool=${t}]`); if (b) b.focus({ preventScroll: true }); }
function mpPickSet(t, id) { if (MP.editing) mpCommit(false); MP.pick = { t, id }; MP.sel = null; drawMap(); const el = MP.root.querySelector(`[data-pick="${t}:${CSS.escape(id)}"]`); if (el) el.focus({ preventScroll: true }); }

/* ---------- the rail ---------- */
function mpRail() {
  const doc = MP.doc, sel = MP.sel && doc.nodes[MP.sel], manual = Object.values(doc.nodes).some(x => Number.isFinite(x.x)), flow = doc.kind === 'flow';
  const target = MP.pick && mpPickObj(MP.pick) ? { label: { group: 'group box', label: 'label', ink: 'pen stroke', edge: 'line' }[MP.pick.t] } : sel ? { label: flow ? 'idea' : 'idea and its branch' } : null;
  const btn = (id, label, key, onclick, { on = false, off = '', cls = '', popup = false } = {}) => {
    const tip = railTip(label, key, off);
    const b = h('button', { class: 'tool mpt-' + id + (on ? ' on' : '') + (cls ? ' ' + cls : ''), type: 'button', 'aria-label': tip, 'aria-keyshortcuts': key === 'Del' ? 'Delete' : key, 'aria-pressed': popup ? null : String(on), 'aria-disabled': off ? 'true' : null, 'aria-haspopup': popup ? 'true' : null, 'data-tool': id },
      h('span', { class: 'ic' }, ic(MAP_RAIL_ICONS[id])));
    b.addEventListener('click', e => { if (off) { toast(off + '.'); return; } onclick(e, b); });
    return b;
  };
  const shapeName = (MAP_SHAPES_UI.find(s => s[0] === MP.shape) || MAP_SHAPES_UI[0])[1].toLowerCase(), curveName = MP.curve;
  return h('aside', { class: 'trail mprail', role: 'toolbar', 'aria-label': 'Map tools', 'aria-orientation': 'vertical' },
    btn('select', 'Select', 'V', () => mpSetTool('select'), { on: MP.tool === 'select', cls: 'sel' }),
    btn('node', `Node — click the map to place one (${shapeName}); shapes: rounded, rectangle, diamond, circle, start / end`, 'N', (e, b) => mpShapeMenu(b), { on: MP.tool === 'node', popup: true }),
    btn('connector', `Connector — drag from one idea to another (${curveName}); straight, curved or elbow`, 'C', (e, b) => mpCurveMenu(b), { on: MP.tool === 'connector', popup: true }),
    btn('branch', 'Branch — a new idea joined to the selected one', 'Tab', () => mpAdd('child'), { off: sel ? '' : 'Select an idea first' }),
    btn('group', 'Group box — drag around ideas', 'G', () => mpSetTool(MP.tool === 'group' ? 'select' : 'group'), { on: MP.tool === 'group', off: Object.keys(doc.nodes).length ? '' : 'Add an idea first' }),
    btn('label', 'Label — click the map to write; T works too', 'L', () => mpSetTool(MP.tool === 'label' ? 'select' : 'label'), { on: MP.tool === 'label' }),
    btn('pen', 'Pen — draw on the map', 'P', () => mpSetTool(MP.tool === 'pen' ? 'select' : 'pen'), { on: MP.tool === 'pen' }),
    btn('layout', 'Layout — put every idea back in the automatic layout', 'A', () => mpChange(() => { for (const x of Object.values(doc.nodes)) { delete x.x; delete x.y; } }), { off: manual ? '' : 'Every idea is already in the automatic layout' }),
    btn('mode', flow ? 'Switch to mind map — a tree, each idea under the one it comes from' : 'Switch to flow — every line in the direction it points, loops allowed', 'M',
      () => mpChange(() => { if (flow) doc.kind = 'mind'; else { doc.kind = 'flow'; if (doc.direction === 'radial') doc.direction = 'right'; } })),
    btn('background', 'Canvas background', 'B', (e, b) => mpBgMenu(b), { popup: true }),
    h('span', { class: 'rdiv', role: 'separator' }),
    btn('trash', target ? `Delete the selected ${target.label}` : 'Delete', 'Del', () => mpTrash(), { off: target ? '' : 'Select something on the map first', cls: 'trash' }));
}
function mpShapeMenu(anchor) {
  railPop(anchor, h('div', { class: 'dkpopgrid' }, ...MAP_SHAPES_UI.map(([k, label, d]) => h('button', { class: 'btn dkshapeb' + (MP.tool === 'node' && MP.shape === k ? ' on' : ''), type: 'button', 'aria-label': label, title: label + ({ rect: ' (R)', circle: ' (O)' }[k] || ''), 'aria-keyshortcuts': { rect: 'R', circle: 'O' }[k] || null,
    onclick: () => { document.querySelectorAll('.dkpop').forEach(x => x.remove()); MP.shape = k; mpSetTool('node'); toast(label + ': click the map to place an idea.'); } }, ic(d), h('span', {}, label)))), 'Node shapes');
}
function mpCurveMenu(anchor) {
  railPop(anchor, h('div', { class: 'dkpopgrid' }, ...MAP_CURVES_UI.map(([k, label, d]) => h('button', { class: 'btn dkshapeb' + (MP.tool === 'connector' && MP.curve === k ? ' on' : ''), type: 'button', 'aria-label': label + ' connector',
    onclick: () => { document.querySelectorAll('.dkpop').forEach(x => x.remove()); MP.curve = k; mpSetTool('connector'); toast(label + ': drag from one idea to another (or click one, then the other).'); } }, ic(d), h('span', {}, label)))), 'Connectors');
}
function mpBgMenu(anchor) {
  const doc = MP.doc, set = v => { document.querySelectorAll('.dkpop').forEach(x => x.remove()); mpChange(() => { if (v) doc.background = v; else delete doc.background; }); };
  const custom = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(doc.background || '') ? doc.background : '#F7F1E5', 'aria-label': 'Any colour' });
  custom.addEventListener('change', () => set(custom.value));
  railPop(anchor, h('div', {}, h('div', { class: 'mhead' }, 'Canvas background'),
    h('div', { class: 'dkswatches' }, ...MAP_BGS.map(c => h('button', { class: 'dksw' + (doc.background === c ? ' on' : ''), type: 'button', style: `--sw:${c}`, title: c, 'aria-label': 'Background ' + c, onclick: () => set(c) }))),
    h('div', { class: 'dkbtns', style: 'margin-top:8px' }, h('label', { class: 'dklab', style: 'flex-direction:row;align-items:center;gap:8px' }, custom, 'Any colour'),
      h('button', { class: 'btn', type: 'button', onclick: () => set(null) }, 'Default'))), 'Canvas background');
}
function mpTrash() {
  const p = MP.pick, o = mpPickObj(p), doc = MP.doc;
  if (o) { const key = { group: 'groups', label: 'labels', ink: 'ink', edge: 'edges' }[p.t]; mpChange(() => { doc[key] = doc[key].filter(x => x !== o); if (!doc[key].length && key !== 'edges') delete doc[key]; MP.pick = null; }); toast({ group: 'Group box removed (its ideas stay)', label: 'Label deleted', ink: 'Stroke deleted', edge: 'Line deleted' }[p.t], 'Undo', () => mpHistory('undo'), 8000); return; }
  if (MP.sel && doc.nodes[MP.sel]) mpDelete(MP.sel);
}
/** Letters pick tools (when not typing and not on an idea, where typing edits it); Esc goes back to Select. */
function mpRailKey(e) {
  const t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  if (e.defaultPrevented || typing || e.ctrlKey || e.metaKey || e.altKey || !MP.root) return; // each key once (the map redraws, so a later listener can't tell)
  if (e.key === 'Escape' && MP.tool !== 'select') { e.preventDefault(); e.stopPropagation(); return mpSetTool('select'); }
  if (e.key === 'Escape' && (MP.pick || MP.linkFrom)) { e.preventDefault(); e.stopPropagation(); MP.pick = null; MP.linkFrom = null; drawMap(); const b = MP.root.querySelector('.mprail [data-tool=select]'); if (b) b.focus(); return; }
  if (t.closest && t.closest('.mpnode')) return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && (MP.pick || MP.sel)) { e.preventDefault(); return mpTrash(); }
  if (e.shiftKey) return;
  const key = (e.key || '').toLowerCase(), shape = { r: 'rect', o: 'circle' }[key]; // #125: the keys every tool shares
  if (shape) { e.preventDefault(); MP.shape = shape; return mpSetTool('node'); }
  const tool = MAP_KEYS[key]; if (!tool) return;
  const b = MP.root.querySelector(`.mprail [data-tool=${tool}]`); if (!b) return;
  e.preventDefault(); b.click();
}

/* ---------- objects on the map: group boxes, labels, strokes ---------- */
function mpGroupEl(g, boxes) {
  const bs = g.members.map(k => boxes.get(k)).filter(Boolean); if (!bs.length) return null;
  const x = Math.min(...bs.map(b => b.x)) - 16, y = Math.min(...bs.map(b => b.y)) - 34, r = Math.max(...bs.map(b => b.x + b.w)) + 16, btm = Math.max(...bs.map(b => b.y + b.h)) + 16;
  const on = MP.pick && MP.pick.t === 'group' && MP.pick.id === g.id;
  const tab = h('button', { class: 'mpglabel', type: 'button', 'data-pick': 'group:' + g.id, 'aria-label': `Group box: ${g.label || 'Group'}, ${plural(g.members.length, 'idea')}`, onclick: () => mpPickSet('group', g.id) }, g.label || 'Group');
  tab.addEventListener('keydown', e => mpPickKey(e, 'group', g.id));
  tab.addEventListener('pointerdown', e => mpGroupDown(e, g, tab));
  return h('div', { class: 'mpgroup' + (on ? ' picked' : ''), style: `left:${x}px;top:${y}px;width:${r - x}px;height:${btm - y}px;${g.color ? '--g:' + g.color : ''}` }, tab);
}
function mpLabelEl(l, p) {
  const on = MP.pick && MP.pick.t === 'label' && MP.pick.id === l.id, dark = MP.doc.background && mpDarkBg(MP.doc.background);
  const el = h('div', { class: 'mpfree' + (on ? ' picked' : '') + (l.text ? '' : ' empty'), tabindex: '0', role: 'note', 'data-pick': 'label:' + l.id, 'aria-label': 'Label: ' + (l.text || 'empty'),
    style: `left:${p.x}px;top:${p.y}px;font-size:${l.size || 18}px;${l.color ? 'color:' + l.color : dark ? 'color:#F7F1E5' : ''}` }, h('span', { class: 'mptext' }, l.text || ''));
  el.addEventListener('pointerdown', e => mpObjDown(e, 'label', l.id, el));
  el.addEventListener('dblclick', () => mpLabelEdit(l.id));
  el.addEventListener('keydown', e => mpPickKey(e, 'label', l.id));
  return el;
}
function mpInkEl(k, p) {
  const on = MP.pick && MP.pick.t === 'ink' && MP.pick.id === k.id;
  const el = h('div', { class: 'mpink' + (on ? ' picked' : ''), tabindex: '0', role: 'img', 'data-pick': 'ink:' + k.id, 'aria-label': 'Pen stroke', style: `left:${p.x}px;top:${p.y}px;width:${k.w}px;height:${k.h}px` },
    inkSvg({ kind: 'pen', points: k.points, style: { color: k.color || '#F15A24', width: k.width || 4 } }));
  if (on) { const grip = h('span', { class: 'mpgrip', 'aria-hidden': 'true' }); grip.addEventListener('pointerdown', e => mpResize(e, k, el)); el.append(grip); }
  el.addEventListener('pointerdown', e => { if (!e.target.classList.contains('mpgrip')) mpObjDown(e, 'ink', k.id, el); });
  el.addEventListener('keydown', e => mpPickKey(e, 'ink', k.id));
  return el;
}
/** #125: drag a group box by its name: the box and every idea in it move together, in one undo step. */
function mpGroupDown(e, g, tab) {
  if (e.button !== 0 || MP.tool !== 'select') return;
  e.stopPropagation(); if (MP.editing) mpCommit(false);
  const sx = e.clientX, sy = e.clientY, els = [tab.parentElement, ...g.members.map(k => MP.root.querySelector(`.mpnode[data-id="${CSS.escape(k)}"]`))].filter(Boolean); let moved = false;
  tab.setPointerCapture && tab.setPointerCapture(e.pointerId);
  const move = ev => { const dx = (ev.clientX - sx) / MP.k, dy = (ev.clientY - sy) / MP.k; if (!moved && Math.hypot(dx, dy) < 4) return; moved = true; els.forEach(x => { x.style.translate = `${dx}px ${dy}px`; }); };
  const off = () => { tab.removeEventListener('pointermove', move); tab.removeEventListener('pointerup', up); tab.removeEventListener('pointercancel', cancel); };
  const cancel = () => { off(); els.forEach(x => { x.style.translate = ''; }); };
  const up = ev => {
    off(); if (!moved) return; // a plain click picks the box
    const dx = Math.round((ev.clientX - sx) / MP.k), dy = Math.round((ev.clientY - sy) / MP.k);
    mpChange(() => { mpPinAll(); for (const k of g.members) { const n = MP.doc.nodes[k]; if (n) { n.x += dx; n.y += dy; } } MP.pick = { t: 'group', id: g.id }; MP.sel = null; });
  };
  tab.addEventListener('pointermove', move); tab.addEventListener('pointerup', up); tab.addEventListener('pointercancel', cancel);
}
/** Pick a label or stroke, and drag it to move it. */
function mpObjDown(e, t, id, el) {
  if (e.button !== 0 || MP.tool !== 'select' || e.target.closest('textarea')) return;
  e.stopPropagation(); if (MP.editing) mpCommit(false);
  const o = mpPickObj({ t, id }); if (!o) return;
  const sx = e.clientX, sy = e.clientY, ox = parseFloat(el.style.left), oy = parseFloat(el.style.top), x0 = o.x, y0 = o.y; let moved = false;
  el.setPointerCapture && el.setPointerCapture(e.pointerId);
  const move = ev => { const dx = (ev.clientX - sx) / MP.k, dy = (ev.clientY - sy) / MP.k; if (!moved && Math.hypot(dx, dy) < 4) return; if (!moved) { moved = true; mpPush(); } el.style.left = ox + dx + 'px'; el.style.top = oy + dy + 'px'; };
  const up = ev => {
    el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    if (moved) { mpPinAll(); o.x = Math.round(x0 + (ev.clientX - sx) / MP.k); o.y = Math.round(y0 + (ev.clientY - sy) / MP.k); mpQueue(); }
    mpPickSet(t, id);
  };
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
function mpResize(e, k, el) {
  e.stopPropagation(); e.preventDefault();
  const sx = e.clientX, sy = e.clientY, w0 = k.w, h0 = k.h; let moved = false; const g = e.target; g.setPointerCapture && g.setPointerCapture(e.pointerId);
  const move = ev => { if (!moved) { moved = true; mpPush(); } el.style.width = Math.max(10, w0 + (ev.clientX - sx) / MP.k) + 'px'; el.style.height = Math.max(10, h0 + (ev.clientY - sy) / MP.k) + 'px'; };
  const up = ev => { g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); if (moved) { k.w = Math.round(Math.max(10, w0 + (ev.clientX - sx) / MP.k)); k.h = Math.round(Math.max(10, h0 + (ev.clientY - sy) / MP.k)); mpQueue(); } mpPickSet('ink', k.id); };
  g.addEventListener('pointermove', move); g.addEventListener('pointerup', up);
}
function mpPickKey(e, t, id) {
  const mod = e.ctrlKey || e.metaKey, k = (e.key || '').toLowerCase();
  if (mod && (k === 'z' || k === 'y')) { e.preventDefault(); e.stopPropagation(); return mpHistory(k === 'y' || e.shiftKey ? 'redo' : 'undo'); }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); if (!MP.pick || MP.pick.id !== id) MP.pick = { t, id }; return mpTrash(); }
  if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); e.stopPropagation(); if (t === 'label') return mpLabelEdit(id); if (!MP.pick || MP.pick.id !== id) return mpPickSet(t, id); const f = MP.root.querySelector('.mpside input, .mpside textarea'); if (f) f.focus(); return; }
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); MP.pick = null; drawMap(); const b = MP.root.querySelector('.mprail [data-tool=select]'); if (b) b.focus(); return; }
  if (e.key.startsWith('Arrow') && (t === 'label' || t === 'ink')) {
    e.preventDefault(); e.stopPropagation(); const o = mpPickObj({ t, id }), d = e.shiftKey ? 10 : 1;
    mpChange(() => { mpPinAll(); o.x += e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0; o.y += e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0; MP.pick = { t, id }; });
    const el = MP.root.querySelector(`[data-pick="${t}:${CSS.escape(id)}"]`); if (el) el.focus({ preventScroll: true });
  }
}
/** Write a label in place (a new one that is left empty goes away). */
function mpLabelEdit(id, fresh = false) {
  const l = mpPickObj({ t: 'label', id }), el = l && MP.root.querySelector(`[data-pick="label:${CSS.escape(id)}"]`); if (!el) return;
  if (!fresh) mpPush();
  const before = l.text, ta = h('textarea', { class: 'mpedit mpfreeedit', 'aria-label': 'Label text', maxLength: 500, placeholder: 'Label' }); ta.value = l.text || '';
  el.classList.add('editing'); el.append(ta); ta.focus();
  let done = false;
  const finish = keep => {
    if (done) return; done = true;
    if (!keep || (fresh && !l.text.trim())) { if (fresh) { if (MP.undo.length) MP.doc = JSON.parse(MP.undo.pop()); } else { l.text = before; if (MP.undo.length) MP.undo.pop(); } MP.pick = null; }
    else if (!l.text.trim()) { MP.doc.labels = MP.doc.labels.filter(x => x !== l); if (!MP.doc.labels.length) delete MP.doc.labels; MP.pick = null; }
    else MP.pick = { t: 'label', id };
    mpQueue(); drawMap(); const f = MP.pick && MP.root.querySelector(`[data-pick="label:${CSS.escape(id)}"]`); if (f) f.focus({ preventScroll: true });
  };
  ta.addEventListener('input', () => { l.text = ta.value; mpQueue(); });
  ta.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); } });
  ta.addEventListener('blur', () => finish(true));
}

/* ---------- tools on the map ---------- */
function mpStageDown(e, stage) {
  if (e.button !== 0) return;
  const tool = MP.tool;
  if (tool === 'select') {
    const hit = e.target.closest && e.target.closest('.mphit');
    if (hit) { e.preventDefault(); return mpPickSet('edge', hit.dataset.edge); }
    if (e.target === stage || e.target.closest('svg.mplines')) { if (MP.editing) mpCommit(); if (MP.pick) { MP.pick = null; drawMap(); } }
    return;
  }
  if (tool === 'connector') { if (MP.linkFrom && !e.target.closest('.mpnode')) { MP.linkFrom = null; drawMap(); } return; }
  e.preventDefault(); if (MP.editing) mpCommit(false);
  const at = mpAt(e), doc = MP.doc;
  if (tool === 'node') {
    const id = uid(), n = { text: '' }; if (MP.shape !== 'rounded') n.shape = MP.shape; const b = mpBox(n);
    mpPush(); mpPinAll(); n.x = Math.round(at.x - b.w / 2); n.y = Math.round(at.y - b.h / 2); doc.nodes[id] = n; if (!doc.rootId) doc.rootId = id;
    MP.sel = id; MP.tool = 'select'; mpQueue(); drawMap(); return mpEdit(id, { fresh: true });
  }
  if (tool === 'label') {
    const id = uid(); mpPush(); mpPinAll(); (doc.labels = doc.labels || []).push({ id, text: '', x: Math.round(at.x), y: Math.round(at.y - 12) });
    MP.tool = 'select'; MP.pick = { t: 'label', id }; MP.sel = null; drawMap(); return mpLabelEdit(id, true);
  }
  if (tool === 'pen' || tool === 'group') return mpDrag(e, stage, at);
}
/** Pen strokes and the rectangle of a new group box. */
function mpDrag(e, stage, start) {
  const pen = MP.tool === 'pen', pts = [start], live = sv('svg', { class: 'mplive', width: stage.style.width, height: stage.style.height });
  const toStage = p => ({ x: p.x - MP.L.x0 + MP_PAD, y: p.y - MP.L.y0 + MP_PAD });
  const shape = pen ? sv('polyline', { fill: 'none', stroke: MP.pen.color, 'stroke-width': MP.pen.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) : sv('rect', { class: 'mpband' });
  live.append(shape); stage.append(live); stage.setPointerCapture && stage.setPointerCapture(e.pointerId);
  const draw = () => {
    if (pen) shape.setAttribute('points', pts.map(p => { const s = toStage(p); return s.x + ',' + s.y; }).join(' '));
    else { const a = toStage(pts[0]), b = toStage(pts[pts.length - 1]); shape.setAttribute('x', Math.min(a.x, b.x)); shape.setAttribute('y', Math.min(a.y, b.y)); shape.setAttribute('width', Math.abs(a.x - b.x)); shape.setAttribute('height', Math.abs(a.y - b.y)); }
  };
  const move = ev => { const p = mpAt(ev), q = pts[pts.length - 1]; if (pen ? Math.hypot(p.x - q.x, p.y - q.y) < 2 : false) return; if (pen) pts.push(p); else pts[1] = p; draw(); };
  const up = () => {
    stage.removeEventListener('pointermove', move); stage.removeEventListener('pointerup', up); stage.removeEventListener('pointercancel', up); live.remove();
    const doc = MP.doc;
    if (pen) {
      if (pts.length < 2) return;
      const pad = MP.pen.width / 2 + 1, xs = pts.map(p => p.x), ys = pts.map(p => p.y), x = Math.min(...xs) - pad, y = Math.min(...ys) - pad, w = Math.max(...xs) + pad - x, hh = Math.max(...ys) + pad - y;
      const flat = []; for (const p of pts.slice(0, 2000)) flat.push(Math.round((p.x - x) / w * 1000), Math.round((p.y - y) / hh * 1000));
      return mpChange(() => { mpPinAll(); (doc.ink = doc.ink || []).push({ id: uid(), x: Math.round(x), y: Math.round(y), w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(hh)), points: flat, color: MP.pen.color, width: MP.pen.width }); });
    }
    const a = pts[0], b = pts[pts.length - 1], x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
    const members = [...MP.L.pos].filter(([, p]) => { const cx = p.x + MP.L.x0 + p.w / 2, cy = p.y + MP.L.y0 + p.h / 2; return cx >= x1 && cx <= x2 && cy >= y1 && cy <= y2; }).map(([k]) => k);
    if (!members.length) return toast('Drag around the ideas you want in the group.');
    const id = uid(); MP.tool = 'select';
    mpChange(() => { (doc.groups = doc.groups || []).push({ id, label: 'Group', members }); MP.pick = { t: 'group', id }; MP.sel = null; });
    const f = MP.root.querySelector('.mpside input'); if (f) { f.focus(); f.select(); }
  };
  stage.addEventListener('pointermove', move); stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
}
/** Connector: drag from one idea to another, or click one and then the other. */
function mpConnectFrom(e, id) {
  e.preventDefault(); e.stopPropagation();
  const doc = MP.doc, join = (a, b) => {
    MP.linkFrom = null;
    if (a === b) return drawMap();
    if (doc.edges.some(x => x.from === a && x.to === b)) { toast('These ideas are already joined.'); return drawMap(); }
    const ed = { id: uid(), from: a, to: b }; if (MP.curve !== 'curved') ed.style = { curve: MP.curve };
    mpChange(() => { doc.edges.push(ed); });
  };
  if (MP.linkFrom && MP.linkFrom !== id) return join(MP.linkFrom, id);
  const stage = MP.root.querySelector('.mpstage'), p = MP.L.pos.get(id); if (!p) return;
  const from = { x: p.x + MP_PAD + p.w / 2, y: p.y + MP_PAD + p.h / 2 }, live = sv('svg', { class: 'mplive', width: stage.style.width, height: stage.style.height }), ln = sv('line', { x1: from.x, y1: from.y, x2: from.x, y2: from.y, class: 'mpliveline' });
  live.append(ln); stage.append(live); let moved = false;
  const el = e.currentTarget || e.target.closest('.mpnode'); el.setPointerCapture && el.setPointerCapture(e.pointerId);
  const move = ev => { const a = mpAt(ev); moved = true; ln.setAttribute('x2', a.x - MP.L.x0 + MP_PAD); ln.setAttribute('y2', a.y - MP.L.y0 + MP_PAD); };
  const up = ev => {
    el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); live.remove();
    const over = document.elementsFromPoint(ev.clientX, ev.clientY).map(x => x.closest && x.closest('.mpnode')).find(Boolean), to = over && over.dataset.id;
    if (to && to !== id) return join(id, to);
    if (!moved || to === id) { MP.linkFrom = id; drawMap(); MP.root.querySelector(`.mpnode[data-id="${CSS.escape(id)}"]`)?.classList.add('linkfrom'); toast('Now click the idea to join it to.'); }
  };
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

/* ---------- the side panel for picked objects, the pen, and an idea's shape ---------- */
function mpSwatches(list, cur, label, onPick, extra = []) {
  return h('div', { class: 'dkswatches', role: 'radiogroup', 'aria-label': label }, ...[...extra, ...list].map(([c, name]) => h('button', { class: 'dksw' + ((cur || '') === c ? ' on' : ''), type: 'button', role: 'radio', 'aria-checked': String((cur || '') === c), style: `--sw:${c || 'var(--paper,#fff)'}`, title: name || c, 'aria-label': (name || c), onclick: () => onPick(c) })));
}
const INK_SW = () => INK_COLORS.map(c => [c, c]);
function mpRange(label, min, max, val, onSet) {
  const r = h('input', { type: 'range', min, max, step: 1, value: val, 'aria-label': label });
  r.addEventListener('pointerdown', () => mpPush()); r.addEventListener('keydown', () => mpTyping());
  r.addEventListener('input', () => { onSet(+r.value); mpQueue(); mpRedrawSoon(); });
  return h('label', { class: 'dklab' }, label, r);
}
function mpPickSide() {
  const p = MP.pick, o = mpPickObj(p), doc = MP.doc, side = h('aside', { class: 'mpside', 'aria-label': 'Selected ' + p.t });
  const del = (text) => h('div', { class: 'dkbtns' }, h('button', { class: 'btn', type: 'button', onclick: () => mpTrash() }, text));
  const keep = () => { MP.pick = p; };
  if (p.t === 'edge') {
    const a = doc.nodes[o.from], b = doc.nodes[o.to], st = o.style || {}, setSt = f => mpChange(() => { o.style = { ...(o.style || {}) }; f(o.style); for (const k of Object.keys(o.style)) if (o.style[k] === undefined || o.style[k] === false || (k === 'curve' && o.style[k] === 'curved')) delete o.style[k]; if (!Object.keys(o.style).length) delete o.style; keep(); });
    const lab = h('input', { class: 'inp', value: o.label || '', maxLength: 200, placeholder: 'Label', 'aria-label': 'Line label' });
    lab.addEventListener('input', () => { mpTyping(); if (lab.value) o.label = lab.value; else delete o.label; mpQueue(); mpRedrawSoon(); });
    const dash = h('input', { type: 'checkbox', checked: !!st.dash }); dash.addEventListener('change', () => setSt(s => { s.dash = dash.checked || undefined; }));
    side.append(h('div', { class: 'mhead' }, 'Line'), h('p', { class: 'tvblurb' }, `${(a && a.text || 'New idea').split('\n')[0].slice(0, 30)} → ${(b && b.text || 'New idea').split('\n')[0].slice(0, 30)}`),
      h('label', { class: 'dklab' }, 'Label', lab),
      h('div', { class: 'dklab' }, 'Style', h('div', { class: 'seg', role: 'group', 'aria-label': 'Line style' }, ...MAP_CURVES_UI.map(([k, name]) => h('button', { class: 'vbtn' + ((st.curve || 'curved') === k ? ' on' : ''), type: 'button', 'aria-pressed': String((st.curve || 'curved') === k), onclick: () => setSt(s => { s.curve = k; }) }, name)))),
      h('div', { class: 'dklab' }, 'Colour', mpSwatches(INK_SW(), st.color, 'Line colour', c => setSt(s => { s.color = c || undefined; }), [['', 'Default']])),
      mpRange('Thickness', 1, 8, st.width || 2, v => { o.style = { ...(o.style || {}), width: v }; keep(); }),
      h('label', { class: 'dklab', style: 'flex-direction:row;align-items:center;gap:8px' }, dash, 'Dashed'), del(il('trash', 'Delete line')));
  } else if (p.t === 'group') {
    const lab = h('input', { class: 'inp', value: o.label || '', maxLength: 200, placeholder: 'Group', 'aria-label': 'Group name' });
    lab.addEventListener('input', () => { mpTyping(); if (lab.value) o.label = lab.value; else delete o.label; mpQueue(); mpRedrawSoon(); });
    side.append(h('div', { class: 'mhead' }, 'Group box'), h('p', { class: 'tvblurb' }, plural(o.members.length, 'idea') + ' inside. It follows them when they move; drag its name to move them all.'),
      h('label', { class: 'dklab' }, 'Name', lab),
      h('div', { class: 'dklab' }, 'Colour', mpSwatches(MP_COLORS.filter(c => c[0]), o.color, 'Group colour', c => mpChange(() => { if (c) o.color = c; else delete o.color; keep(); }), [['', 'Plain']])),
      del('Remove the box (keep the ideas)'));
  } else if (p.t === 'label') {
    const ta = h('textarea', { class: 'inp', rows: 3, maxLength: 500, 'aria-label': 'Label text' }); ta.value = o.text || '';
    ta.addEventListener('input', () => { mpTyping(); o.text = ta.value; mpQueue(); mpRedrawSoon(); });
    side.append(h('div', { class: 'mhead' }, 'Label'), h('label', { class: 'dklab' }, 'Text', ta),
      mpRange('Size', 10, 96, o.size || 18, v => { o.size = v; keep(); }),
      h('div', { class: 'dklab' }, 'Colour', mpSwatches(INK_SW(), o.color, 'Label colour', c => mpChange(() => { if (c) o.color = c; else delete o.color; keep(); }), [['', 'Default']])), del(il('trash', 'Delete label')));
  } else if (p.t === 'ink') {
    side.append(h('div', { class: 'mhead' }, 'Pen stroke'), h('p', { class: 'tvblurb' }, 'Drag to move it, or the corner to resize it. Arrow keys nudge it.'),
      h('div', { class: 'dklab' }, 'Colour', mpSwatches(INK_SW(), o.color || '#F15A24', 'Stroke colour', c => mpChange(() => { o.color = c; keep(); }))),
      mpRange('Thickness', 1, 24, o.width || 4, v => { o.width = v; keep(); }), del(il('trash', 'Delete stroke')));
  }
  return side;
}
function mpPenSide() {
  const side = h('aside', { class: 'mpside', 'aria-label': 'Pen' }), set = () => { const s = MP.root.querySelector('.mpside'); if (s) s.replaceWith(mpPenSide()); };
  const r = h('input', { type: 'range', min: 1, max: 24, step: 1, value: MP.pen.width, 'aria-label': 'Thickness' }); r.addEventListener('input', () => { MP.pen.width = +r.value; });
  side.append(h('div', { class: 'mhead' }, 'Pen'), h('p', { class: 'tvblurb' }, 'Draw anywhere on the map. Esc goes back to Select; a stroke can then be moved, resized or deleted.'),
    h('div', { class: 'dklab' }, 'Colour', mpSwatches(INK_SW(), MP.pen.color, 'Pen colour', c => { MP.pen.color = c; set(); })), h('label', { class: 'dklab' }, 'Thickness', r));
  return side;
}
function mpShapeRow(n, id) {
  return h('div', { class: 'dklab' }, 'Shape', h('div', { class: 'mpshapes', role: 'radiogroup', 'aria-label': 'Shape' }, ...MAP_SHAPES_UI.map(([k, name, d]) => {
    const on = (n.shape || 'rounded') === k;
    return h('button', { class: 'btn mpshb' + (on ? ' on' : ''), type: 'button', role: 'radio', 'aria-checked': String(on), 'aria-label': name, title: name, onclick: () => mpChange(() => { if (k === 'rounded') delete n.shape; else n.shape = k; }, id) }, ic(d));
  })));
}
