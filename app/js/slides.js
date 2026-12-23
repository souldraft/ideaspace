// Ideaspace — the Slides tool (step 2.4): decks of slides, made from references to cards on boards (with a stored
// snapshot) and from the deck's own text and pictures. Never updated by itself: an item whose card changed says
// "Source changed" and waits for "Update from source". Detach makes an item the deck's own; Freeze deck stops all
// checks. Loaded as a classic script after toolhost.js. Text from documents only goes into textContent / values.
let SLIDES_TOOL = false;     // true once slides live in the Slides tool (storage v3: the browser's, or tools.json in the Windows app)
let slidesMovedN = 0;        // slides moved at start-up (said once, after start)
const DECK_PX = { '16:9': [960, 540], '4:3': [800, 600], '1:1': [700, 700], A4: [842, 595] };
const FX = [['none', 'None'], ['fade', 'Fade'], ['slide', 'Slide'], ['zoom', 'Zoom']];

/* ---------------- moving slides off boards (2.2's migrateToV3) ---------------- */
/** Move any slides on boards into decks. reload: S is read again from storage when something moved. Returns how many slides moved. */
async function moveSlides({ reload = false } = {}) {
  const st = store.tools; if (!st || typeof st.migrateToV3 !== 'function') return 0;
  let n = 0;
  try {
    const r = await st.migrateToV3();
    n = (r.report || []).reduce((s, x) => s + x.slides, 0);
    SLIDES_TOOL = true;
  } catch (e) {
    console.warn('Slides move:', e);
    try { SLIDES_TOOL = ((await st.meta()).schemaVersion || 0) >= 3; } catch {}
    if (started) toast(e.message || 'Your slides could not be moved to Slides, so they stay on their boards.');
  }
  document.body.classList.toggle('v3', SLIDES_TOOL);
  if (n && reload) { S = migrate((await store.load()) || S); await startEngine(); resetUndo(); route(true); if (bc) bc.postMessage('changed'); }
  return n;
}
/** After an import or a restore replaced the boards: slides that came back move to Slides again. */
async function afterBoardsReplaced() {
  if (!SLIDES_TOOL) return;
  await saveNow(); await saveChain;
  const n = await moveSlides({ reload: true });
  if (n) toast(`${n} slide${n === 1 ? '' : 's'} moved to the Slides tool`, 'Open Slides', () => setTool('slides'), 8000);
}
function slidesStartNote() {
  if (!slidesMovedN) return;
  toast(`Your ${slidesMovedN} slide${slidesMovedN === 1 ? '' : 's'} moved to the new Slides tool — your boards look the same.`, 'Open Slides', () => setTool('slides'), 10000);
  slidesMovedN = 0;
}
/** The deck made from this board (by the move, or by Send to Slides later), if there is one with slides. */
async function deckForBoard(boardId) {
  const st = store.tools; if (!SLIDES_TOOL || !st) return null;
  const ids = new Set((await st.links()).filter(l => l.from.tool === 'board' && l.from.doc === boardId && l.to.tool === 'slides').map(l => l.to.doc));
  const decks = (await st.toolDocs('decks')).filter(d => ids.has(d.id) && d.slides.length).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return decks[0] || null;
}
/** ▶ Present on a board: its deck when it has one, otherwise the board itself (as before). */
async function presentBoard() {
  const d = await deckForBoard(cur);
  if (d) return presentDeck(d, 0);
  present();
}

/* ---------------- drawing a slide item (static: used by the editor, the strip and Present) ---------------- */
let DK_ASSETS = new Map();
const assetSrc = v => { if (typeof v !== 'string') return null; if (v.startsWith('data:image/')) return v; const k = v.replace(/^asset:/, ''), a = DK_ASSETS.get(v) || DK_ASSETS.get(k) || (ENGINE && ENGINE.model && ENGINE.model.assets.get(k)); return a && a.data || null; };
const inkOn = bg => { const m = /^#?([0-9a-f]{6})$/i.exec(bg || ''); if (!m) return '#14110F'; const n = parseInt(m[1], 16), l = (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; return l < 0.5 ? '#F7F1E5' : '#14110F'; };
// #124: a web address is never loaded here, so it stays a plain "Picture" box; a picture that isn't on this device says so
const slidePicture = (v, alt) => /^https?:/i.test(v || '') ? h('div', { class: 'dkmiss' }, 'Picture') : pictureEl(v, src => h('img', { src, alt: alt || '' }), alt);
function snapshotBody(s) {
  const c = s.content || {}, st = s.style || {}, el = h('div', { class: 'dkc dk-' + (s.type || 'note') });
  const txt = (cls, v) => v ? h('div', { class: cls }, String(v)) : null;
  if (s.type === 'note' || s.type === 'text') {
    const bg = s.type === 'note' ? (NOTE_COLORS[st.color] || st.color || NOTE_COLORS.white) : 'transparent';
    el.style.background = bg; el.style.color = st.textColor || (s.type === 'note' ? inkOn(bg) : 'inherit');
    if (st.fontSize) el.style.fontSize = st.fontSize + 'px';
    el.append(...[txt('dkh', c.heading), txt('dks', c.sub), txt('dkt', c.text)].filter(Boolean));
  } else if (s.type === 'link') {
    el.append(...[txt('dkh', c.heading || c.pageTitle || c.url), txt('dku', c.url), txt('dkt', c.desc), txt('dkt', c.note)].filter(Boolean));
  } else if (s.type === 'todo') {
    el.append(...[txt('dkh', c.title), h('ul', { class: 'dkl' }, ...(c.items || []).map(i => h('li', { class: i.done ? 'done' : '' }, (i.done ? '☑ ' : '☐ ') + (i.text || ''))))].filter(Boolean));
  } else if (s.type === 'image') {
    const alt = c.caption || c.heading || '';
    el.append(...[slidePicture(c.image, alt), txt('dkh', c.heading), txt('dkt', c.caption)].filter(Boolean));
  } else if (s.type === 'shape') {
    el.style.background = st.fill && st.fill !== 'none' ? st.fill : 'transparent'; el.style.borderColor = st.stroke || '#5d5953';
    if (c.kind === 'ellipse') el.style.borderRadius = '50%';
    el.append(...[txt('dkt', c.text)].filter(Boolean));
  } else if (s.type === 'draw' && Array.isArray(c.points)) {
    const svg = sv('svg', { viewBox: `0 0 ${c.vw || 100} ${c.vh || 100}`, width: '100%', height: '100%', preserveAspectRatio: 'none' });
    try { svg.append(sv('path', { d: smoothPath(c.points), stroke: st.color || '#14110F', 'stroke-width': st.size || 3, fill: 'none', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' })); } catch {}
    el.append(svg);
  } else if (s.type === 'outline') {
    el.classList.add('dk-outline');
    el.append(h('ul', { class: 'dkol' }, ...(c.items || []).map((x, i) => h('li', { class: 'k-' + (x.kind || 'text') + (x.done ? ' done' : '') + (i === 0 ? ' top' : ''), style: `margin-left:${Math.min(x.depth || 0, 8) * 28}px` }, (x.kind === 'todo' ? (x.done ? '☑ ' : '☐ ') : x.kind === 'heading' || i === 0 ? '' : x.num ? x.num + '. ' : '• ') + (x.text || '')))));
  } else if (s.type === 'map' && typeof mpSnapshotEl === 'function') {
    el.classList.add('dk-mapwrap'); el.append(mpSnapshotEl(c, s.w || 600, s.h || 400));
  } else if (s.type === 'page' && typeof pgStaticEl === 'function') {
    el.classList.add('dk-page'); el.append(pgStaticEl(c.blocks));
  } else if (s.type === 'board') {
    el.append(h('div', { class: 'dkh' }, '▦ Board'));
  } else {
    el.append(txt('dkh', c.title || c.heading || c.text || s.type) || h('span'));
  }
  return el;
}
/* #94: the four board fonts, spelled out (the board's 'sans' is 'inherit', which would keep a heading's title font) */
const DK_FONTS = { hand: FONTS.hand, sans: 'var(--font-ui)', serif: FONTS.serif, mono: FONTS.mono, code: FONTS.mono };
const DK_SIZES = [14, 18, 24, 32, 44, 60], DK_LH = [1, 1.2, 1.5, 2];
function ownBody(o) {
  const st = o.style || {}, el = h('div', { class: 'dkc dko dko-' + o.type });
  if (st.color) el.style.color = st.color;
  if (st.fill) el.style.background = st.fill;
  if (st.size) el.style.fontSize = st.size + 'px';
  if (st.align) el.style.textAlign = st.align;
  // #94: optional text styling (old decks have none of these and render as before)
  if (st.font && DK_FONTS[st.font]) el.style.fontFamily = DK_FONTS[st.font];
  if (st.b) el.style.fontWeight = '700';
  if (st.i) el.style.fontStyle = 'italic';
  if (st.u) el.style.textDecoration = 'underline';
  if (st.lh && [1, 1.2, 1.5, 2].includes(+st.lh)) el.style.lineHeight = String(+st.lh);
  if ((o.type === 'text' || o.type === 'heading') && (st.list === 'bullet' || st.list === 'number')) {
    const lines = String(o.text || '').split('\n').filter(t => t.trim());
    el.append(h(st.list === 'number' ? 'ol' : 'ul', { class: 'dktl' }, ...lines.map(t => h('li', {}, t)))); return el;
  }
  if (o.type === 'ink') { el.append(inkSvg(o)); el.style.background = ''; return el; }
  if (o.type === 'shape' && o.kind) { el.style.background = ''; el.style.color = ''; el.append(shapeSvgDk(o)); return el; }
  if (o.type === 'image') el.append(slidePicture(o.src));
  else if (o.type === 'list') el.append(h('ul', { class: 'dkl' }, ...(o.items || []).map(t => h('li', {}, t))));
  else el.textContent = o.text || '';
  return el;
}
/** One item, positioned on the slide canvas. Ref items keep the source card's own width and are scaled to fit. */
function itemEl(it) {
  const el = h('div', { class: 'dki', 'data-id': it.id, style: `left:${it.x}px;top:${it.y}px;width:${it.w}px;height:${it.h}px` });
  if (it.ref) {
    const s = it.ref.snapshot || { type: 'note', w: it.w, content: { text: '' } }, W = s.w || it.w, k = it.w / W;
    const body = snapshotBody(s); body.style.width = W + 'px'; body.style.height = Math.round(it.h / k) + 'px'; body.style.transform = `scale(${k})`;
    el.append(body);
  } else if (it.own) el.append(ownBody(it.own));
  return el;
}
function slideCanvas(deck, slide, { cls = '' } = {}) {
  const [CW, CH] = DECK_PX[deck.size] || DECK_PX['16:9'];
  const c = h('div', { class: 'dkcanvas ' + cls + (DK_THEMES[deck.theme] && deck.theme !== 'paper' ? ' dkth-' + deck.theme : ''), style: `width:${CW}px;height:${CH}px` }); // #96: the deck's theme
  if (slide.background) { c.style.backgroundColor = slide.background; c.style.color = inkOn(slide.background); paintToolBg(c, slide, inkOn(slide.background) === '#F7F1E5' ? 'dark' : 'light'); } // #122: texture
  for (const it of slide.items || []) c.append(itemEl(it));
  return c;
}

/* ---------------- the deck editor ---------------- */
/** A slide's name: its own title, else the first heading on it (top-most), else "Slide n". */
function slideName(s, i) {
  if (s && String(s.title || '').trim()) return s.title.trim();
  const hd = s && (s.items || []).filter(x => x.own && x.own.type === 'heading' && String(x.own.text || '').trim()).sort((a, b) => (a.y || 0) - (b.y || 0))[0];
  return hd ? hd.own.text.trim().split('\n')[0].slice(0, 120) : `Slide ${i + 1}`;
}
const DK = { deck: null, slide: 0, sel: null, undo: [], redo: [], nodes: new Map(), outlines: new Map(), maps: new Map(), pages: new Map(), boards: new Map(), saveT: 0, root: null, k: 1 };
const deckSlide = () => DK.deck.slides[DK.slide];
const srcOf = it => {
  if (!it.ref) return null;
  if (it.ref.tool === 'outline') { const d = DK.outlines.get(it.ref.doc), snap = d && olSnapshot(d, it.ref.part); return snap ? { rev: olRev(snap), exact: true, snap } : null; }
  if (it.ref.tool === 'page') { const d = DK.pages.get(it.ref.doc), snap = d && typeof pgSnapshot === 'function' && pgSnapshot(d, it.ref.part); return snap ? { rev: pgRev(snap), exact: true, snap } : null; }
  if (it.ref.tool === 'map') { const d = DK.maps.get(it.ref.doc), snap = d && typeof mpSnapshot === 'function' && mpSnapshot(d, it.ref.part); return snap ? { rev: mpRev(snap), exact: true, snap } : null; }
  if (it.ref.tool !== 'board') return null;
  const n = DK.nodes.get(it.ref.part); return n ? { rev: n.updatedAt || 0, exact: !!store.desktop, deletedAt: n.deletedAt || (S.cards[n.id] && S.cards[n.id].trashed) } : null;
};
function statusOf(it) {
  if (!it.ref) return 'own';
  if (DK.deck.frozen) return 'frozen';
  const s = srcOf(it); if (!s || s.deletedAt) return 'missing';
  return (s.exact ? s.rev !== (it.ref.srcRev || 0) : s.rev > (it.ref.srcRev || 0)) ? 'changed' : 'up-to-date';
}
const STATUS_TEXT = { 'up-to-date': 'Up to date', changed: 'Source changed', missing: 'Source missing', frozen: 'Frozen', own: 'Made here' };

async function renderDeck(wrap, d) {
  const st = store.tools; if (!st) return;
  DK.deck = structuredClone(d); DK.slide = Math.min(DK.slide, Math.max(0, d.slides.length - 1)); if (DK.deckId !== d.id) { DK.slide = 0; DK.undo = []; DK.redo = []; DK.sel = null; DK.deckId = d.id; }
  const [nodes, assets, outlines, maps, pages] = await Promise.all([st.nodes(), st.allAssets(), st.toolDocs('outlines'), st.toolDocs('maps'), st.toolDocs('pages')]);
  DK.nodes = new Map(nodes.map(n => [n.id, n])); DK_ASSETS = assets; DK.outlines = new Map(outlines.map(o => [o.id, o])); DK.maps = new Map(maps.map(m => [m.id, m])); DK.pages = new Map(pages.map(p => [p.id, p]));
  DK.boards = new Map(Object.values(S.cards).filter(c => c.type === 'board').map(c => [c.id, c.title || 'Untitled board']));
  wrap.classList.add('dkwrap'); wrap.innerHTML = ''; DK.root = wrap;
  drawDeck();
}
function drawDeck() {
  const wrap = DK.root, deck = DK.deck; if (!wrap || !deck) return;
  const keepStrip = wrap.querySelector('.dkstrip'), stripTop = keepStrip ? keepStrip.scrollTop : 0;
  wrap.innerHTML = '';
  const all = deck.slides.flatMap(s => s.items), changed = all.filter(i => statusOf(i) === 'changed').length, missing = all.filter(i => statusOf(i) === 'missing').length;
  const title = h('input', { class: 'dktitle', value: deck.title || '', placeholder: 'Untitled deck', maxLength: 200, 'aria-label': 'Deck title' });
  title.addEventListener('input', () => { deck.title = title.value; queueDeckSave(); });
  title.addEventListener('keydown', e => { if (e.key === 'Enter') title.blur(); });
  const head = h('div', { class: 'dkhead' },
    h('button', { class: 'tvback', type: 'button', onclick: () => leaveDeck() }, ...il('arrowL', 'All decks')),
    title,
    h('div', { class: 'dkhbtns' },
      deck.frozen ? h('span', { class: 'dkpill frozen', title: 'Frozen: no source is checked and nothing can be updated' }, '❄ Frozen')
        : changed ? h('button', { class: 'btn dkupall', type: 'button', onclick: () => updateItems(all.filter(i => statusOf(i) === 'changed')) }, `↻ Update ${changed} changed`) : null,
      missing && !deck.frozen ? h('span', { class: 'dkpill missing' }, `${missing} source${missing === 1 ? '' : 's'} missing`) : null,
      null));
  if (!deck.slides.length) { // #96: no slide yet: no tool rail; pick a layout to make the first slide
    wrap.append(head, deckStrip(), deckStart(deck));
    return;
  }
  wrap.append(head, deckRail());
  // strip of slides
  const strip = h('div', { class: 'dkstrip', role: 'listbox', 'aria-label': 'Slides' }, ...deck.slides.map((s, i) => {
    const thumb = h('div', { class: 'dkthumb' }, slideCanvas(deck, s));
    const b = h('button', { class: 'dkslide' + (i === DK.slide ? ' on' : ''), type: 'button', role: 'option', 'aria-selected': String(i === DK.slide), title: slideName(s, i), onclick: () => { DK.slide = i; DK.sel = null; drawDeck(); } },
      h('span', { class: 'dkno' }, String(i + 1)), thumb, h('span', { class: 'dkst' }, slideName(s, i)),
      s.items.some(x => statusOf(x) === 'changed') ? h('i', { class: 'dkdot changed', title: 'Something on this slide changed at its source' }) : s.items.some(x => statusOf(x) === 'missing') ? h('i', { class: 'dkdot missing', title: 'Something on this slide lost its source' }) : null);
    return b;
  }), h('button', { class: 'btn dkadd', type: 'button', onclick: () => addSlide() }, '＋ New slide'));
  // the slide itself
  const slide = deckSlide();
  const canvas = slideCanvas(deck, slide, { cls: 'edit' }), selIds = dkSelIds(), many = selIds.length > 1;
  canvas.querySelectorAll('.dki').forEach(el => {
    const it = slide.items.find(x => x.id === el.dataset.id), stt = statusOf(it);
    if (stt === 'changed' || stt === 'missing') el.append(h('span', { class: 'dkbadge ' + stt }, STATUS_TEXT[stt]));
    if (it.locked) { el.classList.add('locked'); el.title = 'Locked: unlock it to move'; }
    if (selIds.includes(it.id)) { el.classList.add('sel'); if (many) el.classList.add('msel'); else if (!it.locked) el.append(h('span', { class: 'dkrz', title: 'Drag to resize' })); }
    if (it.own && (it.own.type === 'text' || it.own.type === 'heading' || it.own.type === 'sticky') && it.id === DK.sel && !many && !deck.frozen) {
      const ta = h('textarea', { class: 'dkedit', 'aria-label': 'Text', placeholder: 'Type here' }); ta.value = it.own.text || '';
      const body = el.querySelector('.dkc'); ta.style.cssText = body.style.cssText; body.replaceWith(ta);
      ta.addEventListener('input', () => { it.own.text = ta.value; queueDeckSave();
        if (it.own.type === 'heading') { const sb = DK.root && DK.root.querySelector('.dkslide.on'), nm = slideName(slide, DK.slide); if (sb) { sb.title = nm; const st = sb.querySelector('.dkst'); if (st) st.textContent = nm; } const ti = DK.root && DK.root.querySelector('input[aria-label="Slide title"]'); if (ti) ti.placeholder = nm; } }); // the slide's name in the strip follows its heading
      ta.addEventListener('focus', () => { if (DK.refocus) { DK.refocus = false; return; } pushUndo(); });
      ta.addEventListener('keydown', e => { // #94: Ctrl+B / Ctrl+I while editing
        if (!(e.ctrlKey || e.metaKey) || e.altKey || !['b', 'i', 'u'].includes(e.key.toLowerCase())) return;
        e.preventDefault(); e.stopPropagation(); const k = e.key.toLowerCase(); dkSetStyle(it, k, !(it.own.style || {})[k], true);
      });
    }
  });
  canvas.addEventListener('pointerdown', e => stagePointer(e, canvas));
  if (DK.tool !== 'select') canvas.classList.add('drawing', 'dk-' + DK.tool);
  const tools = deckStrip();
  const box = h('div', { class: 'dkstagebox' }, canvas);
  const stage = h('div', { class: 'dkstage' }, tools, box);
  wrap.append(h('div', { class: 'dkbody' }, strip, stage, sidePanel(slide)));
  strip.scrollTop = stripTop;
  const selIt = DK.sel && slide.items.find(x => x.id === DK.sel);
  if (selIt && !deck.frozen && DK.tool === 'select') box.append(many ? dkMultiBar() : dkItemBar(selIt));
  fitStage();
}
/** #93/#94: the slim bar over the selected slide item. Text and headings get: colour ▾ | Aa ▾ (font, size) B I U
 *  align ▾ list ▾ (bullets, numbering, line spacing) | Bring to front | ··· (update, detach, open source, Remove last). */
function dkSetStyle(it, k, v, keepTyping) {
  const ta = keepTyping && DK.root && DK.root.querySelector('.dkedit'), pos = ta ? [ta.selectionStart, ta.selectionEnd] : null;
  commit(() => { const st = { ...(it.own.style || {}) }; if (v == null || v === '' || v === false) delete st[k]; else st[k] = v; it.own.style = st; });
  if (pos) { const n = DK.root && DK.root.querySelector('.dkedit'); if (n) { DK.refocus = true; n.focus({ preventScroll: true }); n.setSelectionRange(pos[0], pos[1]); } }
}
function dkTextControls(it) {
  const st = it.own.style || {}, caret = () => h('span', { class: 'tbcaret', 'aria-hidden': 'true' }, lic('caret'));
  const pop = (anchor, label, ...rows) => { const p = popover(anchor, h('div', { class: 'menu ctbpop', role: 'group', 'aria-label': label }, ...rows)); const f = p.querySelector('button.on, button'); f && f.focus({ preventScroll: true }); return p; };
  const row = (lab, ...els) => h('div', { class: 'dotrow' }, lab ? h('span', { class: 'dlab' }, lab) : null, ...els);
  const pick = (on, txt, label, fn, style) => h('button', { type: 'button', class: on ? 'on' : '', title: label, 'aria-label': label, 'aria-pressed': String(!!on), style: style || null, onclick: e => { const p = e.currentTarget.closest('.pop'); if (p) p.remove(); fn(); } }, txt);
  const tog = (k, txt, label, key) => h('button', { type: 'button', class: st[k] ? 'on' : '', title: label + ' (' + key + ')', 'aria-label': label, 'aria-pressed': String(!!st[k]), onclick: () => dkSetStyle(it, k, !st[k]) }, txt);
  const size = st.size || (it.own.type === 'heading' ? 48 : 24), font = st.font || '';
  const aa = h('button', { type: 'button', class: 'dkaa', title: 'Font and size', 'aria-label': 'Font and size', 'aria-haspopup': 'true' }, 'Aa', caret());
  aa.onclick = () => { const num = h('input', { class: 'inp', type: 'number', min: 8, max: 200, value: size, 'aria-label': 'Text size' });
    num.addEventListener('change', () => { const p = num.closest('.pop'); if (p) p.remove(); dkSetStyle(it, 'size', Math.max(8, Math.min(200, +num.value || size))); });
    pop(aa, 'Font and size',
      row('Font', ...[['hand', 'Hand-drawn'], ['sans', 'Sans'], ['serif', 'Serif'], ['mono', 'Code']].map(([k, n]) => pick(font === k, k === 'mono' ? '</>' : 'Aa', 'Font: ' + n, () => dkSetStyle(it, 'font', k), 'font-family:' + DK_FONTS[k]))),
      row('Size', ...DK_SIZES.map(v => pick(size === v, String(v), 'Text size ' + v, () => dkSetStyle(it, 'size', v))), num)); };
  const AL = [['left', 'alignL', 'Left'], ['center', 'alignC', 'Centre'], ['right', 'alignR', 'Right']], a0 = AL.find(x => x[0] === (st.align || 'left')) || AL[0];
  const al = h('button', { type: 'button', title: 'Align: ' + a0[2], 'aria-label': 'Align text: ' + a0[2], 'aria-haspopup': 'true' }, lic(a0[1]), caret());
  al.onclick = () => pop(al, 'Align', row(null, ...AL.map(([v, ic, n]) => pick((st.align || 'left') === v, lic(ic), 'Align ' + n, () => dkSetStyle(it, 'align', v === 'left' ? null : v)))));
  const ls = h('button', { type: 'button', title: 'Lists and line spacing', 'aria-label': 'Lists and line spacing', 'aria-haspopup': 'true' }, lic('list'), caret());
  ls.onclick = () => pop(ls, 'Lists and line spacing',
    row('List', pick(!st.list, '¶', 'No list', () => dkSetStyle(it, 'list', null)), pick(st.list === 'bullet', '•', 'Bullets', () => dkSetStyle(it, 'list', 'bullet')), pick(st.list === 'number', '1.', 'Numbering', () => dkSetStyle(it, 'list', 'number'))),
    row('Spacing', ...DK_LH.map(v => pick((+st.lh || 0) === v, v.toFixed(1), 'Line spacing ' + v.toFixed(1), () => dkSetStyle(it, 'lh', v)))));
  return { colour: { title: 'Text colour', cur: st.color || '', list: TEXT_COLORS, pick: v => dkSetStyle(it, 'color', v || null) },
    main: [aa, tog('b', h('b', {}, 'B'), 'Bold', 'Ctrl+B'), tog('i', h('i', {}, 'I'), 'Italic', 'Ctrl+I'), tog('u', h('u', {}, 'U'), 'Underline', 'Ctrl+U'), al, ls] };
}
function dkItemBar(it) {
  const stt = statusOf(it), text = it.own && (it.own.type === 'text' || it.own.type === 'heading'), tc = text ? dkTextControls(it) : null;
  return slimBar({ label: text ? 'Text' : 'Slide item', cls: 'dknbar' + (text ? ' dktbar' : ''), colour: tc ? tc.colour : null,
    main: [...(tc ? tc.main : []), h('button', { type: 'button', title: 'Bring to front', 'aria-label': 'Bring to front', onclick: () => commit(() => { const s = deckSlide(), i = s.items.indexOf(it); s.items.splice(i, 1); s.items.push(it); }) }, lic('front'))],
    more: () => [
      it.ref && stt === 'changed' ? ['refresh', 'Update from source', () => updateItems([it])] : null,
      it.ref ? ['link', 'Open the source', () => openSource(it)] : null,
      it.ref ? ['edit', 'Detach (make it this deck’s own)', () => detachItem(it)] : null,
      ['layout', 'Arrange…', () => dkArrangeMenu()], ['duplicate', 'Duplicate  (Ctrl+D)', () => dkDuplicate()],
      'hr', ['trash', 'Remove from slide', () => removeItem(it), { danger: true }]] });
}
function dkPlaceBar() {
  const box = DK.root && DK.root.querySelector('.dkstagebox'), bar = box && box.querySelector(':scope > .dknbar'), el = box && box.querySelector('.dki.sel');
  if (bar && el) placeSlimBar(bar, el, box);
}
function fitStage() {
  const box = DK.root && DK.root.querySelector('.dkstagebox'), c = box && box.querySelector('.dkcanvas'); if (!c) return;
  const [CW, CH] = DECK_PX[DK.deck.size] || DECK_PX['16:9'];
  const k = Math.min((box.clientWidth || CW) / CW, 1.4); DK.k = k > 0 ? k : 1;
  c.style.transform = `scale(${DK.k})`; box.style.height = Math.round(CH * DK.k) + 'px'; requestAnimationFrame(dkPlaceBar);
  DK.root.querySelectorAll('.dkthumb').forEach(t => { const cc = t.firstChild; const kk = t.clientWidth / CW; cc.style.transform = `scale(${kk})`; t.style.height = Math.round(CH * kk) + 'px'; });
}
window.addEventListener('resize', () => { if (document.body.classList.contains('toolmode') && DK.root && DK.root.isConnected) fitStage(); });

function sidePanel(slide) {
  const it = DK.sel && slide.items.find(x => x.id === DK.sel);
  const extra = railSide(slide, it); if (extra && extra.tagName === 'ASIDE') return extra;
  // #114: the shared inspector (Content, Look, Arrange, Links, Danger); ✕ / Esc closes it, "Details" opens it again
  const redraw = () => drawDeck();
  if (INSP_CLOSED.slides) return inspectorTab({ tool: 'slides', cls: 'dkside-off', onOpen: redraw });
  if (it) {
    const stt = statusOf(it), content = [], look = [];
    const src = it.ref ? ({ outline: 'From an outline', map: 'From a map', page: 'From a page' }[it.ref.tool] || 'From a board') : 'Made here';
    const side = { append: (...k) => content.push(...k) };
    if (it.ref) {
      const isOl = it.ref.tool === 'outline', od = isOl && DK.outlines.get(it.ref.doc), isMp = it.ref.tool === 'map', md = isMp && DK.maps.get(it.ref.doc), isPg = it.ref.tool === 'page', pd = isPg && DK.pages.get(it.ref.doc);
      const n = isOl ? (od && od.items.find(x => x.id === it.ref.part)) : isMp ? (md && md.nodes[it.ref.part]) : isPg ? (pd && pd.blocks.find(x => x.id === it.ref.part)) : DK.nodes.get(it.ref.part), bname = (typeof boardTitle === 'function' && boardTitle(it.ref.doc)) || DK.boards.get(it.ref.doc) || 'a board';
      side.append(h('p', { class: 'dksrc' }, isOl ? `Point in the outline “${(od && od.title) || 'Untitled outline'}”` : isMp ? `Branch of the map “${(md && md.title) || 'Untitled map'}”` : isPg ? `Part of the page “${(pd && pd.title) || 'Untitled page'}”` : `Card on “${bname}”`),
        h('p', { class: 'dkstat ' + stt }, STATUS_TEXT[stt] + (stt === 'missing' ? (isPg ? ' — the block was deleted; the last copy is kept.' : isMp ? ' — the idea was deleted; the last copy is kept.' : isOl ? ' — the point was deleted; the last copy is kept.' : ' — the card was deleted; the last copy is kept.') : stt === 'changed' ? (isPg ? ' — that part was changed in the page.' : isMp ? ' — that branch was changed in the map.' : isOl ? ' — those lines were changed in the outline.' : ' — the card was edited on its board.') : '')),
        h('div', { class: 'dkbtns' },
          h('button', { class: 'btn' + (stt === 'changed' ? ' pri' : ''), type: 'button', disabled: stt !== 'changed', onclick: () => updateItems([it]) }, ...il('refresh', 'Update from source')),
          h('button', { class: 'btn', type: 'button', title: 'Make it this deck’s own copy; it no longer follows the card', onclick: () => detachItem(it) }, 'Detach'),
          n && (isOl || isMp || isPg || (!n.deletedAt && S.cards[n.id])) ? h('button', { class: 'btn', type: 'button', onclick: () => openSource(it) }, isOl ? 'Open in Outline' : isMp ? 'Open in Map' : isPg ? 'Open in Page' : 'Open on board') : null));
    }
    if (it.own && (it.own.type === 'text' || it.own.type === 'heading')) {
      const size = h('input', { class: 'inp', type: 'number', min: 8, max: 200, value: (it.own.style && it.own.style.size) || 24, 'aria-label': 'Text size' });
      size.addEventListener('change', () => commit(() => { it.own.style = { ...(it.own.style || {}), size: Math.max(8, Math.min(200, +size.value || 24)) }; }));
      look.push(h('label', { class: 'dklab' }, 'Text size', size));
    }
    if (extra) look.push(extra);
    return inspector({ tool: 'slides', cls: 'dkside', title: 'Selected item', sub: src, onClose: redraw, sections: {
      Content: content, Look: look,
      Arrange: [h('div', { class: 'dkbtns' }, h('button', { class: 'btn', type: 'button', onclick: () => commit(() => { const s = deckSlide(), i = s.items.indexOf(it); s.items.splice(i, 1); s.items.push(it); }) }, 'Bring to front'))],
      Danger: [h('div', { class: 'dkbtns' }, h('button', { class: 'btn danger', type: 'button', onclick: () => removeItem(it) }, il('trash', 'Remove from slide')))] } });
  }
  const t = h('input', { class: 'inp', value: slide.title || '', maxLength: 200, 'aria-label': 'Slide title', placeholder: slideName({ items: slide.items }, DK.slide) });
  t.addEventListener('focus', () => pushUndo()); t.addEventListener('input', () => { slide.title = t.value; queueDeckSave(); });
  t.addEventListener('change', () => drawDeck());
  const notes = h('textarea', { class: 'inp dknotes', rows: 6, placeholder: 'What you want to say (only you see this while presenting)', 'aria-label': 'Speaker notes' }); notes.value = slide.notes || '';
  notes.addEventListener('focus', () => pushUndo()); notes.addEventListener('input', () => { slide.notes = notes.value; queueDeckSave(); });
  const last = DK.deck.slides.length - 1;
  return inspector({ tool: 'slides', cls: 'dkside', title: 'This slide', onClose: redraw, sections: {
    Content: [h('label', { class: 'dklab' }, 'Title', t), h('label', { class: 'dklab' }, 'Speaker notes', notes)],
    Arrange: [h('div', { class: 'dkbtns' },
      h('button', { class: 'btn', type: 'button', disabled: DK.slide === 0, onclick: () => moveSlide(-1) }, ...il('arrowU', 'Earlier')),
      h('button', { class: 'btn', type: 'button', disabled: DK.slide === last, onclick: () => moveSlide(1) }, ...il('arrowD', 'Later')))],
    Danger: [h('div', { class: 'dkbtns' }, h('button', { class: 'btn danger', type: 'button', onclick: () => deleteDeckSlide() }, il('trash', 'Delete slide')))] } });
}

/* --- changes: each is one undo step; saved a moment later (the deck's rev goes up) --- */
function pushUndo() { DK.undo.push(JSON.stringify(DK.deck)); if (DK.undo.length > 80) DK.undo.shift(); DK.redo.length = 0; }
function commit(fn) { pushUndo(); fn(DK.deck); queueDeckSave(); drawDeck(); }
function queueDeckSave() { clearTimeout(DK.saveT); DK.saveT = setTimeout(saveDeck, 400); }
async function saveDeck() {
  clearTimeout(DK.saveT); DK.saveT = 0; const st = store.tools; if (!st || !DK.deck) return;
  const n = await st.putToolDoc('decks', DK.deck);
  if (!n) return toast('This deck could not be saved.');
  DK.deck.rev = n.rev; DK.deck.updatedAt = n.updatedAt;
}
function deckHistory(which) {
  const from = which === 'undo' ? DK.undo : DK.redo, to = which === 'undo' ? DK.redo : DK.undo, prev = from.pop(); if (!prev) return;
  to.push(JSON.stringify(DK.deck)); DK.deck = JSON.parse(prev); DK.slide = Math.min(DK.slide, Math.max(0, DK.deck.slides.length - 1));
  if (DK.sel && !deckSlide()?.items.some(i => i.id === DK.sel)) DK.sel = null;
  queueDeckSave(); drawDeck();
}
async function leaveDeck() { if (DK.saveT) await saveDeck(); DK.root = null; toolDocOpen = null; renderTool(); }

function addSlide() {
  commit(d => { const s = { id: uid(), title: '', items: [] }; d.slides.splice(d.slides.length ? DK.slide + 1 : 0, 0, s); DK.slide = d.slides.length === 1 ? 0 : DK.slide + 1; DK.sel = null; });
}
function duplicateDeckSlide() {
  commit(d => { const s = structuredClone(deckSlide()); s.id = uid(); s.items.forEach(i => { i.id = uid(); }); s.title = s.title ? s.title + ' (copy)' : ''; d.slides.splice(DK.slide + 1, 0, s); DK.slide++; DK.sel = null; });
}
function deleteDeckSlide() {
  commit(d => { d.slides.splice(DK.slide, 1); DK.slide = Math.max(0, Math.min(DK.slide, d.slides.length - 1)); DK.sel = null; });
  toast('Slide deleted', 'Undo', () => deckHistory('undo'), 8000);
}
function moveSlide(dir) {
  const j = DK.slide + dir; if (j < 0 || j >= DK.deck.slides.length) return;
  commit(d => { const [s] = d.slides.splice(DK.slide, 1); d.slides.splice(j, 0, s); DK.slide = j; });
}
function addOwn(own, x, y, w, hh) {
  if (!DK.deck.slides.length) return;
  const it = { id: uid(), x, y, w, h: hh, own };
  commit(() => { deckSlide().items.push(it); DK.sel = it.id; });
  const ta = DK.root.querySelector('.dkedit'); if (ta) ta.focus();
}
function pickPicture() {
  choosePicture(src => { const img = new Image(); img.onload = () => { const [CW, CH] = DECK_PX[DK.deck.size]; const k = Math.min(1, (CW * 0.6) / img.width, (CH * 0.6) / img.height);
    addOwn({ type: 'image', src }, Math.round((CW - img.width * k) / 2), Math.round((CH - img.height * k) / 2), Math.round(img.width * k), Math.round(img.height * k)); }; img.src = src; });
}
function removeItem(it) {
  commit(() => { const s = deckSlide(); s.items = s.items.filter(x => x !== it); DK.sel = null; });
  dropLinksFor([it]);
}
const snapOf = n => { const s = { type: n.type, w: n.w || 200, content: structuredClone(n.content || {}), style: structuredClone(n.style || {}) }; if (n.h) s.h = n.h; return s; };
function updateItems(items) {
  if (DK.deck.frozen) return;
  const now = Date.now(); let n = 0;
  commit(() => { for (const it of items) {
    if (!it.ref || statusOf(it) !== 'changed') continue;
    if (it.ref.tool === 'outline' || it.ref.tool === 'map' || it.ref.tool === 'page') { const s = srcOf(it); if (!s) continue; it.ref.snapshot = s.snap; it.ref.srcRev = s.rev; it.ref.takenAt = now; n++; continue; }
    const src = DK.nodes.get(it.ref.part); if (!src) continue; it.ref.snapshot = snapOf(src); it.ref.srcRev = src.updatedAt || 0; it.ref.takenAt = now; n++; } });
  toast(n === 1 ? 'Updated from its source' : `${n} items updated from their sources`);
}
function detachItem(it) {
  const s = it.ref.snapshot || {}, c = s.content || {};
  let own;
  if (s.type === 'image' && (assetSrc(c.image) || isPicRef(c.image))) own = { type: 'image', src: assetSrc(c.image) || c.image };
  else if (s.type === 'todo') own = { type: 'list', items: (c.items || []).map(i => (i.done ? '☑ ' : '☐ ') + (i.text || '')) };
  else if (s.type === 'page') own = { type: 'text', text: (c.blocks || []).map(b => Array.isArray(b.items) ? b.items.map(i => typeof i === 'string' ? '• ' + i : (i.d ? '☑ ' : '☐ ') + (i.t || '')).join('\n') : Array.isArray(b.rows) ? b.rows.map(r => r.join(' | ')).join('\n') : (b.text || b.caption || '')).filter(Boolean).join('\n') };
  else if (s.type === 'map') own = { type: 'list', items: (c.nodes || []).map(x => (x.top ? '' : '• ') + (Array.isArray(x.lines) ? x.lines.join(' ') : '')) };
  else if (s.type === 'outline') own = { type: 'list', items: (c.items || []).map(x => '\u2003'.repeat(Math.min(x.depth || 0, 8)) + (x.kind === 'todo' ? (x.done ? '☑ ' : '☐ ') : x.num ? x.num + '. ' : '') + (x.text || '')) };
  else { const parts = [c.heading, c.title, c.pageTitle, c.sub, c.text, c.url, c.desc, c.note, c.caption].filter(v => typeof v === 'string' && v); own = { type: 'text', text: parts.join('\n') }; }
  const k = it.w / (s.w || it.w);
  if (own.type !== 'image') own.style = { size: Math.max(10, Math.round(16 * k)), ...(s.type === 'note' ? { fill: NOTE_COLORS[(s.style || {}).color] || NOTE_COLORS.white, color: '#14110F' } : {}) };
  commit(() => { delete it.ref; it.own = own; });
  dropLinksFor([it]);
  toast('Detached — it is this deck’s own now', 'Undo', () => deckHistory('undo'), 8000);
}
async function dropLinksFor(items) {
  const st = store.tools; if (!st) return; const ids = new Set(items.map(i => i.id));
  for (const l of await st.links()) if (l.to.tool === 'slides' && l.to.doc === DK.deck.id && ids.has(l.to.part)) await st.deleteLink(l.id);
}
async function openSource(it) {
  if (DK.saveT) await saveDeck();
  if (it.ref.tool === 'outline') { await setTool('outline'); OL.focusId = it.ref.part; toolDocOpen = it.ref.doc; return renderTool(); }
  if (it.ref.tool === 'page') { await setTool('page'); PG.focusId = it.ref.part; toolDocOpen = it.ref.doc; return renderTool(); }
  if (it.ref.tool === 'map') { await setTool('map'); MP.sel = it.ref.part; toolDocOpen = it.ref.doc; return renderTool(); }
  await setTool('board'); const c = S.cards[it.ref.part]; if (!c) return; goToCard(c); setTimeout(() => select(c.id), 120);
}

/* --- #95 arrange: multi-select, align, distribute, order, group, lock, duplicate, smart guides --- */
/** The selected ids, the primary (DK.sel, the one the bar and typing follow) first. DK.multi only counts while DK.sel is the
 *  item it was made with, so code that sets DK.sel directly (add, undo, …) gets a plain single selection. */
function dkSelIds() {
  if (!DK.sel) return [];
  return DK.multiFor === DK.sel && DK.multi ? [DK.sel, ...DK.multi.filter(x => x !== DK.sel)] : [DK.sel];
}
function dkSelItems(slide = deckSlide()) { const ids = new Set(dkSelIds()); return slide ? slide.items.filter(x => ids.has(x.id)) : []; }
function dkSelect(ids) { ids = [...new Set(ids)]; DK.sel = ids.length ? ids[ids.length - 1] : null; DK.multi = ids.filter(x => x !== DK.sel); DK.multiFor = DK.sel; }
/** ids plus every item grouped with one of them (the clicked ones last, so the last stays the primary). */
function dkWithGroup(slide, ids) {
  const gs = new Set(slide.items.filter(x => ids.includes(x.id) && x.group).map(x => x.group));
  return [...slide.items.filter(x => x.group && gs.has(x.group) && !ids.includes(x.id)).map(x => x.id), ...ids];
}
const dkBox = its => { const l = Math.min(...its.map(i => i.x)), t = Math.min(...its.map(i => i.y)); return { x: l, y: t, w: Math.max(...its.map(i => i.x + i.w)) - l, h: Math.max(...its.map(i => i.y + i.h)) - t }; };
/** One arrange action on the selection: a single undo step. Locked items stay where they are (they still count as anchors). */
function dkArrange(what) {
  const slide = deckSlide(), its = dkSelItems(slide); if (!slide || !its.length || DK.deck.frozen) return;
  const mv = its.filter(x => !x.locked), [CW, CH] = DECK_PX[DK.deck.size] || DECK_PX['16:9'];
  const b = its.length > 1 ? dkBox(its) : { x: 0, y: 0, w: CW, h: CH }; // one item lines up with the slide
  const sel = new Set(its);
  const acts = {
    left: () => mv.forEach(i => { i.x = b.x; }), hcentre: () => mv.forEach(i => { i.x = Math.round(b.x + (b.w - i.w) / 2); }), right: () => mv.forEach(i => { i.x = b.x + b.w - i.w; }),
    top: () => mv.forEach(i => { i.y = b.y; }), middle: () => mv.forEach(i => { i.y = Math.round(b.y + (b.h - i.h) / 2); }), bottom: () => mv.forEach(i => { i.y = b.y + b.h - i.h; }),
    dh: () => dkSpread(its, 'x', 'w'), dv: () => dkSpread(its, 'y', 'h'),
    front: () => { slide.items = [...slide.items.filter(x => !sel.has(x)), ...slide.items.filter(x => sel.has(x))]; },
    back: () => { slide.items = [...slide.items.filter(x => sel.has(x)), ...slide.items.filter(x => !sel.has(x))]; },
    forward: () => { const a = slide.items; for (let i = a.length - 2; i >= 0; i--) if (sel.has(a[i]) && !sel.has(a[i + 1])) [a[i], a[i + 1]] = [a[i + 1], a[i]]; },
    backward: () => { const a = slide.items; for (let i = 1; i < a.length; i++) if (sel.has(a[i]) && !sel.has(a[i - 1])) [a[i], a[i - 1]] = [a[i - 1], a[i]]; },
    group: () => { const g = uid(); its.forEach(i => { i.group = g; }); },
    ungroup: () => its.forEach(i => { delete i.group; }),
    lock: () => its.forEach(i => { i.locked = true; }),
    unlock: () => its.forEach(i => { delete i.locked; })
  };
  if (!acts[what]) return;
  if (what === 'group' && its.length < 2) return;
  if ((what === 'dh' || what === 'dv') && its.length < 3) return;
  const ids = dkSelIds();
  commit(() => { acts[what](); dkSelect([...ids].reverse()); });
  const say = { group: 'Grouped.', ungroup: 'Ungrouped.', lock: its.length > 1 ? 'Locked: they stay put.' : 'Locked: it stays put.', unlock: 'Unlocked.' }[what];
  if (say) toast(say);
}
/** Equal gaps between 3+ items along one axis: the first and last stay, the rest are spread (rounded, so gaps differ by ≤ 1px). */
function dkSpread(its, p, s) {
  const a = [...its].sort((m, n) => m[p] - n[p]); if (a.length < 3) return;
  const first = a[0], last = a[a.length - 1], room = (last[p] + last[s]) - first[p] - a.reduce((t, i) => t + i[s], 0), gap = room / (a.length - 1);
  let at = first[p] + first[s] + gap;
  for (const i of a.slice(1, -1)) { if (!i.locked) i[p] = Math.round(at); at += i[s] + gap; }
}
function dkDuplicate() {
  const slide = deckSlide(), its = dkSelItems(slide); if (!its.length || DK.deck.frozen) return;
  const gmap = new Map(), copies = its.map(i => { const c = structuredClone(i); c.id = uid(); c.x += 16; c.y += 16; delete c.locked;
    if (c.group) { if (!gmap.has(c.group)) gmap.set(c.group, uid()); c.group = gmap.get(c.group); } return c; });
  commit(() => { slide.items.push(...copies); dkSelect(copies.map(c => c.id)); });
}
function dkRemoveSel() {
  const its = dkSelItems(); if (!its.length) return; const gone = new Set(its);
  commit(() => { const s = deckSlide(); s.items = s.items.filter(x => !gone.has(x)); DK.sel = null; });
  dropLinksFor(its); toast(its.length > 1 ? `Removed ${its.length} items. Ctrl+Z brings them back.` : 'Removed. Ctrl+Z brings it back.');
}
function dkArrangeList() {
  const its = dkSelItems(), n = its.length, one = n === 1;
  const grouped = its.some(i => i.group), locked = its.some(i => i.locked), a = w => () => dkArrange(w);
  return [
    ['alignL', one ? 'Align left (to the slide)' : 'Align left', a('left')], ['alignC', one ? 'Centre across the slide' : 'Align centre', a('hcentre')], ['alignR', one ? 'Align right (to the slide)' : 'Align right', a('right')],
    ['alignL', one ? 'Align top (to the slide)' : 'Align top', a('top'), { cls: 'dkrot' }], ['alignC', one ? 'Centre down the slide' : 'Align middle', a('middle'), { cls: 'dkrot' }], ['alignR', one ? 'Align bottom (to the slide)' : 'Align bottom', a('bottom'), { cls: 'dkrot' }],
    'hr',
    ['layout', 'Distribute horizontally', a('dh'), { off: n < 3 }], ['layout', 'Distribute vertically', a('dv'), { off: n < 3, cls: 'dkrot' }],
    'hr',
    ['front', 'Bring forward', a('forward')], ['back', 'Send backward', a('backward')], ['front', 'Bring to front', a('front')], ['back', 'Send to back', a('back')],
    'hr',
    n > 1 ? ['layout', 'Group  (Ctrl+G)', a('group')] : null, grouped ? ['layout', 'Ungroup  (Ctrl+Shift+G)', a('ungroup')] : null,
    locked ? ['lock', 'Unlock', a('unlock')] : ['lock', 'Lock (stops moving)', a('lock')],
    ['duplicate', 'Duplicate  (Ctrl+D)', () => dkDuplicate()]];
}
function dkArrangeMenu() {
  const b = DK.root && (DK.root.querySelector('.dkstagebox > .dknbar .tbarr') || DK.root.querySelector('.dkstagebox > .dknbar .tbmore')); if (!b) return;
  const p = slimMenu(b, dkArrangeList()); const m = p && (p.querySelector ? p.querySelector('.menu') || p : null); if (m && m.setAttribute) m.setAttribute('aria-label', 'Arrange');
}
/** The bar for two or more selected items: Arrange ▾ up front, and the same list plus Remove under ···. */
function dkMultiBar() {
  const n = dkSelIds().length;
  const arr = h('button', { type: 'button', class: 'tbarr', title: 'Arrange', 'aria-label': 'Arrange', 'aria-haspopup': 'menu', onclick: () => dkArrangeMenu() }, lic('layout'));
  return slimBar({ label: `${n} items`, cls: 'dknbar dkmbar', main: [h('span', { class: 'dkmcount', 'aria-hidden': 'true' }, String(n)), arr],
    more: () => [...dkArrangeList(), 'hr', ['trash', `Remove ${n} items`, () => dkRemoveSel(), { danger: true }]] });
}
const DK_SNAP = 6; // slide pixels
/** Lines things can snap to: the slide's edges and centre, and every other item's edges and centre. */
function dkSnapLines(slide, skip) {
  const [CW, CH] = DECK_PX[DK.deck.size] || DECK_PX['16:9'], xs = [0, CW / 2, CW], ys = [0, CH / 2, CH];
  for (const i of slide.items) { if (skip.has(i)) continue; xs.push(i.x, i.x + i.w / 2, i.x + i.w); ys.push(i.y, i.y + i.h / 2, i.y + i.h); }
  return { xs, ys };
}
/** The nudge (≤ 6px) that lines one of [a, a+s/2, a+s] up with a line, and the lines it then meets. */
function dkSnap1(a, s, lines) {
  let best = null; for (const e of [a, a + s / 2, a + s]) for (const l of lines) { const d = l - e; if (Math.abs(d) <= DK_SNAP && (best === null || Math.abs(d) < Math.abs(best))) best = d; }
  if (best === null) return { d: 0, hits: [] };
  const n = a + best, hits = [...new Set(lines.filter(l => [n, n + s / 2, n + s].some(e => Math.abs(l - e) < 0.5)))];
  return { d: best, hits };
}
function dkGuides(canvas, xs, ys) {
  canvas.querySelectorAll('.dkguide').forEach(g => g.remove()); const t = Math.max(1, 1 / (DK.k || 1)) + 'px';
  for (const x of xs) canvas.append(h('i', { class: 'dkguide v', 'aria-hidden': 'true', style: `left:${x}px;width:${t}` }));
  for (const y of ys) canvas.append(h('i', { class: 'dkguide h', 'aria-hidden': 'true', style: `top:${y}px;height:${t}` }));
}
/** Drag on empty slide: a box that selects what it touches (Shift adds to the selection). */
function dkMarquee(e, canvas) {
  const r = canvas.getBoundingClientRect(), at = ev => [(ev.clientX - r.left) / DK.k, (ev.clientY - r.top) / DK.k], [x0, y0] = at(e), add = e.shiftKey, before = add ? dkSelIds() : [];
  e.preventDefault(); let box = null, x1 = x0, y1 = y0;
  const mv = ev => { [x1, y1] = at(ev); if (!box && Math.abs(x1 - x0) + Math.abs(y1 - y0) < 4) return;
    if (!box) { box = h('i', { class: 'dkmarq', 'aria-hidden': 'true' }); canvas.append(box); }
    box.style.cssText = `left:${Math.min(x0, x1)}px;top:${Math.min(y0, y1)}px;width:${Math.abs(x1 - x0)}px;height:${Math.abs(y1 - y0)}px`; };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
    if (!box) { if (DK.sel && !add) { DK.sel = null; drawDeck(); } return; }
    box.remove(); const l = Math.min(x0, x1), t = Math.min(y0, y1), rr = Math.max(x0, x1), b = Math.max(y0, y1), slide = deckSlide();
    const hit = slide.items.filter(i => i.x < rr && i.x + i.w > l && i.y < b && i.y + i.h > t).map(i => i.id);
    dkSelect(dkWithGroup(slide, [...before, ...hit.filter(x => !before.includes(x))])); drawDeck(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
}

/* --- pointer: select, move, resize (in slide pixels) --- */
function stagePointer(e, canvas) {
  if (e.button !== 0 || e.target.closest('textarea')) return;
  if (railPointer(e, canvas)) return;
  const el = e.target.closest('.dki'), slide = deckSlide();
  if (!el) { if (DK.tool === 'select' && !DK.deck.frozen && slide) return dkMarquee(e, canvas); if (DK.sel) { DK.sel = null; drawDeck(); } return; }
  const it = slide.items.find(x => x.id === el.dataset.id); if (!it) return;
  const resize = e.target.classList.contains('dkrz');
  if (e.shiftKey && !resize) { // #95: Shift-click adds or takes away (with its group)
    e.preventDefault(); const ids = dkSelIds(), mates = dkWithGroup(slide, [it.id]);
    dkSelect(ids.includes(it.id) ? ids.filter(x => !mates.includes(x)).reverse() : [...ids.filter(x => !mates.includes(x)).reverse(), ...mates]); drawDeck(); return;
  }
  const wasIn = dkSelIds().includes(it.id);
  if (!wasIn) { dkSelect(dkWithGroup(slide, [it.id])); drawDeck(); }
  e.preventDefault();
  const sel = dkSelItems(slide), movers = resize ? [it] : sel.filter(x => !x.locked), skip = new Set(sel);
  const liveOf = i => DK.root.querySelector(`.dkcanvas.edit .dki[data-id="${CSS.escape(i.id)}"]`);
  const lives = new Map(movers.map(i => [i, liveOf(i) || el])), live = lives.get(it) || el;
  const sx = e.clientX, sy = e.clientY, o = { x: it.x, y: it.y, w: it.w, h: it.h }, [CW, CH] = DECK_PX[DK.deck.size];
  const orig = new Map(movers.map(i => [i, { x: i.x, y: i.y }])), B = movers.length ? dkBox(movers) : null, lines = dkSnapLines(slide, skip);
  const cv = DK.root.querySelector('.dkcanvas.edit');
  let moved = false, snap = null;
  const mv = ev => {
    let dx = (ev.clientX - sx) / DK.k, dy = (ev.clientY - sy) / DK.k;
    if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return;
    if (!movers.length) return; // locked: it stays put
    if (!moved) { moved = true; snap = JSON.stringify(DK.deck); }
    if (resize) { const r = o.w / o.h; it.w = Math.max(20, Math.round(o.w + dx)); it.h = it.ref || (it.own && it.own.type === 'image') ? Math.round(it.w / r) : Math.max(20, Math.round(o.h + dy));
      live.style.width = it.w + 'px'; live.style.height = it.h + 'px'; return; }
    let gx = [], gy = [];
    if (!ev.altKey) { const sxn = dkSnap1(B.x + dx, B.w, lines.xs), syn = dkSnap1(B.y + dy, B.h, lines.ys); dx += sxn.d; dy += syn.d; gx = sxn.hits; gy = syn.hits; } // hold Alt: no snapping
    if (cv) dkGuides(cv, gx, gy);
    for (const i of movers) { const q = orig.get(i), l = lives.get(i);
      i.x = Math.round(Math.max(-i.w + 20, Math.min(CW - 20, q.x + dx))); i.y = Math.round(Math.max(-i.h + 20, Math.min(CH - 20, q.y + dy)));
      if (l) { l.style.left = i.x + 'px'; l.style.top = i.y + 'px'; } }
  };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (cv) cv.querySelectorAll('.dkguide').forEach(g => g.remove());
    if (moved) { DK.undo.push(snap); DK.redo.length = 0; queueDeckSave(); drawDeck(); return; }
    // a plain click on one item of a bigger selection (not its own group) picks just that item
    if (wasIn && dkSelIds().length > 1 && dkWithGroup(slide, [it.id]).length < dkSelIds().length) { dkSelect(dkWithGroup(slide, [it.id])); drawDeck(); }
    if (dkSelIds().length > 1) return;
    // a click (no drag) on a text, heading or sticky types in it, so the next keys are text, not tool shortcuts
    if (!resize && it.own && ['text', 'heading', 'sticky'].includes(it.own.type) && !DK.deck.frozen) { const ta = DK.root.querySelector('.dkedit'); if (ta) { ta.focus({ preventScroll: true }); const n = ta.value.length; ta.setSelectionRange(n, n); } } };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
}
/** Keys inside the deck editor (called by toolhost's key handler). Returns true when handled. */
function deckKey(e) {
  if (!DK.root || !DK.root.isConnected) return false;
  const typing = isTypingTarget(e.target), mod = e.ctrlKey || e.metaKey, k = (e.key || '').toLowerCase();
  if (mod && !typing && (k === 'z' || k === 'y')) { e.preventDefault(); deckHistory(k === 'y' || e.shiftKey ? 'redo' : 'undo'); return true; }
  if (typing && e.key === 'Escape' && e.target.classList.contains('dkedit')) { e.preventDefault(); e.target.blur(); DK.sel = null; drawDeck(); return true; } // done typing on the slide
  if (typing) return false;
  const slide = deckSlide(), it = DK.sel && slide && slide.items.find(x => x.id === DK.sel);
  if (!mod && !e.altKey && k.length === 1) { // the rail's shortcuts
    const shape = { r: 'rect', l: 'line' }[k]; // #125: straight to a shape (O stays Sources)
    if (shape && !e.shiftKey) { e.preventDefault(); const { why } = railState(); if (why) toast(why + '.'); else { DK.tool = 'shape'; DK.shape = shape; DK.sel = null; drawDeck(); } return true; }
    const b = DK.root.querySelector(`.dkrail [data-tool="${{ v: 'select', h: 'heading', t: 'text', i: 'picture', s: 'shape', p: 'pen', m: 'highlight', e: 'eraser', n: 'sticky', o: 'sources', b: 'background' }[k] || ''}"]`);
    if (b) { e.preventDefault(); b.click(); return true; }
  }
  if (e.key === 'Escape' && DK.tool !== 'select') { DK.tool = 'select'; drawDeck(); return true; }
  if (e.key === 'Escape' && DK.sel) { DK.sel = null; drawDeck(); return true; }
  if (it && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); if (dkSelIds().length > 1) dkRemoveSel(); else removeItem(it); return true; }
  if (it && e.key.startsWith('Arrow')) { e.preventDefault(); const st = e.shiftKey ? 10 : 1, mv = dkSelItems().filter(x => !x.locked); // #95: locked items stay put
    if (mv.length) commit(() => mv.forEach(x => { if (e.key === 'ArrowLeft') x.x -= st; if (e.key === 'ArrowRight') x.x += st; if (e.key === 'ArrowUp') x.y -= st; if (e.key === 'ArrowDown') x.y += st; }));
    else toast('Locked: unlock it to move.'); return true; }
  if (mod && !e.altKey && slide && !DK.deck.frozen) { // #95: Ctrl+D duplicate, Ctrl+G group, Ctrl+Shift+G ungroup, Ctrl+A everything on the slide
    if (k === 'd' && it) { e.preventDefault(); dkDuplicate(); return true; }
    if (k === 'g' && it) { e.preventDefault(); dkArrange(e.shiftKey ? 'ungroup' : 'group'); return true; }
    if (k === 'a' && slide.items.length) { e.preventDefault(); dkSelect(slide.items.map(x => x.id)); drawDeck(); return true; }
  }
  if (!it && slide && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'PageDown' || e.key === 'PageUp')) { e.preventDefault(); DK.slide = Math.max(0, Math.min(DK.deck.slides.length - 1, DK.slide + (e.key === 'ArrowDown' || e.key === 'PageDown' ? 1 : -1))); drawDeck(); return true; }
  return false;
}

/* ---------------- presenting a deck ---------------- */
async function presentDeck(deck, from = 0) {
  if (!deck || !deck.slides.length) return toast('This deck has no slides yet.');
  if (DK.saveT) await saveDeck();
  if (!DK_ASSETS.size && store.tools) DK_ASSETS = await store.tools.allAssets();
  document.querySelectorAll('#dkpresent').forEach(x => x.remove());
  const [CW, CH] = DECK_PX[deck.size] || DECK_PX['16:9'], calm = !motionOK();
  let i = Math.max(0, Math.min(from, deck.slides.length - 1));
  const stage = h('div', { class: 'dkpstage' }), count = h('span', { class: 'dkpcount', 'aria-live': 'polite' });
  const notes = h('div', { class: 'dkpnotes', hidden: localStorage.getItem('ideaspace.presenter') !== '1', 'aria-label': 'Speaker notes' });
  const back = document.activeElement;
  const ov = h('div', { id: 'dkpresent', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Presenting ' + (deck.title || 'deck'), tabindex: '-1' }, stage, notes,
    h('div', { class: 'dkpbar' },
      h('button', { type: 'button', title: 'Previous (←)', 'aria-label': 'Previous slide', onclick: () => show(i - 1) }, '‹'), count,
      h('button', { type: 'button', title: 'Next (→ or Space)', 'aria-label': 'Next slide', onclick: () => show(i + 1) }, '›'),
      h('button', { type: 'button', title: 'Speaker notes (S)', onclick: () => toggleNotes() }, ...il('note', 'Notes')),
      h('button', { type: 'button', title: 'Stop presenting (Esc)', onclick: () => close() }, ...il('close', 'Exit'))));
  const fit = () => { const c = stage.querySelector('.dkcanvas'); if (!c) return; const k = Math.min(stage.clientWidth / CW, stage.clientHeight / CH); c.style.transform = `translate(-50%,-50%) scale(${k})`; };
  function show(n, first) {
    if (n < 0 || n >= deck.slides.length) return; const dir = n >= i ? 1 : -1; i = n;
    const s = deck.slides[i], c = slideCanvas(deck, s, { cls: 'show' });
    stage.querySelectorAll('.dkcanvas').forEach(x => x.remove()); stage.append(c); fit();
    const fx = first || !s.transition || s.transition === 'none' ? 'none' : calm ? 'fade' : s.transition; // #77: with reduced motion every transition is a fade
    if (fx !== 'none') { c.classList.add('fx-' + fx); c.style.setProperty('--dir', dir); requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('in'))); }
    count.textContent = `${i + 1} / ${deck.slides.length}`;
    notes.innerHTML = ''; notes.append(h('b', {}, slideName(s, i)), h('p', {}, s.notes || 'No notes for this slide.'),
      deck.slides[i + 1] ? h('p', { class: 'dkpnext' }, 'Next: ' + slideName(deck.slides[i + 1], i + 1)) : h('p', { class: 'dkpnext' }, 'Last slide'));
  }
  function toggleNotes() { notes.hidden = !notes.hidden; try { localStorage.setItem('ideaspace.presenter', notes.hidden ? '0' : '1'); } catch {} fit(); }
  const key = e => {
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); show(i + 1); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); show(i - 1); }
    else if (e.key === 'Home') show(0); else if (e.key === 'End') show(deck.slides.length - 1);
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if ((e.key || '').toLowerCase() === 's') toggleNotes();
    e.stopPropagation();
  };
  function close() { removeEventListener('keydown', key, true); removeEventListener('resize', fit); ov.remove(); if (back && back.focus) back.focus(); }
  stage.addEventListener('click', () => show(i + 1));
  addEventListener('keydown', key, true); addEventListener('resize', fit);
  document.body.append(ov); ov.focus(); show(i, true);
}

/* ---------------- Send to Slides (step 2.5): a group or a selection on a board -> a new slide ---------------- */
/** The cards a send takes: a group's cards (centre inside it), or the selected cards (a selected group brings its cards). */
function sendCards(ids) {
  const inside = g => children(g.board).filter(k => k.type !== 'frame' && !k.trashed && (r => { const gr = rectOf(g.id), cx = r.x + r.w / 2, cy = r.y + r.h / 2; return cx > gr.x && cx < gr.x + gr.w && cy > gr.y && cy < gr.y + gr.h; })(rectOf(k.id)));
  const out = new Map();
  for (const id of ids) { const c = S.cards[id]; if (!c || c.trashed) continue; if (c.type === 'frame') inside(c).forEach(k => out.set(k.id, k)); else out.set(c.id, c); }
  return [...out.values()].sort((a, b) => (a.z || 0) - (b.z || 0));
}
async function openSendToSlides(ids, { groupId } = {}) {
  const st = store.tools; if (!SLIDES_TOOL || !st) return;
  const cards = sendCards(ids); if (!cards.length) return toast('There is nothing in it to send yet.');
  const g = groupId && S.cards[groupId], decks = (await st.toolDocs('decks')).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const mine = await deckForBoard(cur), pre = mine ? mine.id : '';
  const title = h('input', { class: 'inp', value: (g && g.title) || '', placeholder: 'Slide title', maxLength: 200, 'aria-label': 'Slide title' });
  const newName = h('input', { class: 'inp', value: `${boardTitle(cur)} — slides`, maxLength: 200, 'aria-label': 'Name of the new deck' });
  const pick = h('select', { class: 'inp', 'aria-label': 'Deck' }, h('option', { value: '', selected: !pre }, '＋ A new deck'), ...decks.map(d => h('option', { value: d.id, selected: d.id === pre }, `${d.title || 'Untitled deck'} (${plural(d.slides.length, 'slide')})`)));
  const nameRow = h('label', { class: 'dklab' }, 'New deck name', newName); nameRow.hidden = !!pre;
  pick.addEventListener('change', () => { nameRow.hidden = !!pick.value; });
  const go = h('button', { class: 'btn pri', type: 'button' }, il('slides', 'Send'));
  const close = modal('Send to Slides', h('div', { class: 'sendbox' },
    h('p', { style: 'margin-top:0' }, `${plural(cards.length, 'card')} become one new slide at the end of the deck. The slide keeps a copy of each card: when you edit a card here, the slide says “Source changed” until you update it.`),
    h('label', { class: 'dklab' }, 'Deck', pick), nameRow, h('label', { class: 'dklab' }, 'Slide title', title)),
    [h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), go]);
  go.onclick = async () => { go.disabled = true; const r = await sendToSlides(cards, { deckId: pick.value, deckTitle: newName.value, title: title.value, groupId }); close(); if (r) toast(`Sent to “${r.deck.title || 'Untitled deck'}” as slide ${r.index + 1}`, 'Open', () => openDeckAt(r.deck.id, r.index), 8000); };
  setTimeout(() => go.focus(), 0);
}
/** Make the slide. One write to the deck (its own undo), one link per item (and one for the group). Returns { deck, index }. */
async function sendToSlides(cards, { deckId = '', deckTitle = '', title = '', groupId = null } = {}) {
  const st = store.tools; if (!st) return null;
  await saveNow(); await saveChain; // the cards as stored now: the copies and "Source changed" are measured from these
  const nodes = new Map((await st.nodes()).map(n => [n.id, n])), now = Date.now();
  let deck = deckId ? await st.toolDoc('decks', deckId) : null;
  if (!deck || deck.deletedAt) deck = { id: uid(), title: deckTitle || `${boardTitle(cur)} — slides`, spaceId: null, tags: [], size: '16:9', frozen: false, slides: [] };
  const [CW, CH] = DECK_PX[deck.size] || DECK_PX['16:9'];
  const g = groupId && S.cards[groupId];
  const rects = cards.map(c => rectOf(c.id));
  const box = g ? rectOf(g.id) : rects.reduce((b, r) => ({ x: Math.min(b.x, r.x), y: Math.min(b.y, r.y), r: Math.max(b.r, r.x + r.w), b: Math.max(b.b, r.y + r.h) }), { x: Infinity, y: Infinity, r: -Infinity, b: -Infinity });
  const bw = g ? box.w : box.r - box.x, bh = g ? box.h : box.b - box.y;
  const k = Math.min(CW * 0.9 / bw, CH * 0.9 / bh, 2), ox = (CW - bw * k) / 2, oy = (CH - bh * k) / 2;
  const items = [], links = [];
  cards.forEach((c, i) => {
    const n = nodes.get(c.id); if (!n) return; const r = rects[i], itemId = uid();
    items.push({ id: itemId, x: Math.round(ox + (r.x - box.x) * k), y: Math.round(oy + (r.y - box.y) * k), w: Math.max(20, Math.round(r.w * k)), h: Math.max(20, Math.round(r.h * k)),
      ref: { tool: 'board', doc: c.board, part: c.id, snapshot: snapOf(n), srcRev: n.updatedAt || 0, takenAt: now } });
    links.push({ id: 'ln-' + uid(), from: { tool: 'board', doc: c.board, part: c.id }, to: { tool: 'slides', doc: deck.id, part: itemId }, mode: 'send', at: now });
  });
  if (!items.length) { toast('Those cards could not be read yet — try again in a moment.'); return null; }
  const slide = { id: uid(), title: (title || (g && g.title) || '').slice(0, 200), items };
  deck.slides = [...deck.slides, slide];
  const saved = await st.putToolDoc('decks', deck); if (!saved) { toast('The slide could not be made.'); return null; }
  if (g) links.push({ id: 'ln-' + uid(), from: { tool: 'board', doc: g.board, part: g.id }, to: { tool: 'slides', doc: saved.id, part: slide.id }, mode: 'send', at: now });
  for (const l of links) await st.putLink(l);
  await refreshBacklinks(); if (selected) rerender(selected);
  return { deck: saved, index: saved.slides.length - 1 };
}
async function openDeckAt(deckId, i = 0) {
  await setTool('slides'); DK.deckId = deckId; DK.slide = i; DK.sel = null; DK.undo = []; DK.redo = []; toolDocOpen = deckId; await renderTool();
}

/* ---------------- backlinks: which decks use a card ---------------- */
let BACKLINKS = new Map(); // card id -> [{ deckId, deckTitle, slide, slideTitle }]
async function refreshBacklinks() {
  const st = store.tools; if (!SLIDES_TOOL || !st) return;
  const [links, decks] = await Promise.all([st.links(), st.toolDocs('decks')]);
  const byId = new Map(decks.map(d => [d.id, d])), m = new Map();
  for (const l of links) {
    if (!['board', 'outline', 'map', 'page'].includes(l.from.tool) || l.to.tool !== 'slides') continue;
    const d = byId.get(l.to.doc); if (!d) continue; // the deck is gone or in the Trash
    const si = d.slides.findIndex(s => s.id === l.to.part || s.items.some(x => x.id === l.to.part && x.ref)); if (si < 0) continue; // removed or detached
    const arr = m.get(l.from.part) || [];
    if (!arr.some(x => x.deckId === d.id && x.slide === si)) arr.push({ deckId: d.id, deckTitle: d.title || 'Untitled deck', slide: si, slideTitle: slideName(d.slides[si], si) });
    m.set(l.from.part, arr);
  }
  BACKLINKS = m;
}
function backlinkChip(cardId) {
  const uses = BACKLINKS.get(cardId); if (!uses || !uses.length) return null;
  const n = new Set(uses.map(u => u.deckId)).size;
  const b = h('button', { class: 'blchip', title: 'Where this is used', 'aria-label': `Used in ${plural(n, 'deck')}` }, `🎞 In ${plural(n, 'deck')}`);
  b.onclick = e => { e.stopPropagation();
    const pop = popover(b, h('div', { class: 'menu blmenu', role: 'menu' }, h('div', { class: 'mhead' }, 'Used in'),
      ...uses.map(u => h('button', { class: 'mitem', role: 'menuitem', onclick: () => { pop.remove(); openDeckAt(u.deckId, u.slide); } }, `${u.deckTitle} — ${u.slideTitle}`))));
    const f = pop.querySelector('.mitem'); f && f.focus(); };
  return b;
}
