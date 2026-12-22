// Ideaspace — the Slides tool's rail and top strip (step 2.10). Same look as the Board's rail (56 px, rounded,
// ember for the active tool, Trash last under a divider); every tool has its shortcut in its tooltip, and tools that
// can't be used now stay visible and say why. Shapes and pen / highlighter strokes are slide items like any other:
// selectable, movable, resizable and deletable (points on a 0–1000 grid of the item's box, drawn as SVG).
// Loaded as a classic script after slides.js.
const SVGNS = 'http://www.w3.org/2000/svg';
const ic = d => { const s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '20'); s.setAttribute('height', '20'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  for (const part of d.split('|')) { const p = document.createElementNS(SVGNS, 'path'); p.setAttribute('d', part); s.append(p); } return s; };
const RAIL_ICONS = {
  select: 'M5 3l13 8-6 1.5L9 19z', heading: 'M6 4v16|M18 4v16|M6 12h12', text: 'M5 5h14|M12 5v14|M9 19h6', picture: 'M4 5h16v14H4z|M4 16l5-5 4 4 3-3 4 4|M15 9.5h.01',
  shape: 'M4 4h9v9H4z|M15.5 13a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z', pen: 'M4 20l4-1L19 8l-3-3L5 16z|M14 7l3 3', highlight: 'M9 15l-4 4h6|M8 14l7-11 5 3-7 11z', eraser: 'M8 20h12|M4 15l9-10 7 7-8 8H8z|M9 9l7 7',
  sticky: 'M5 4h14v10l-6 6H5z|M13 20v-6h6', sources: 'M4 6h7v5H4z|M13 13h7v5h-7z|M11 8.5h2.5a2 2 0 0 1 2 2V13', background: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.5-4-8-9-8z|M7.5 11h.01|M10 7h.01|M15 7.5h.01',
  trash: 'M4 7h16|M9 7V4h6v3|M6 7l1 13h10l1-13',
};
const SHAPE_KINDS_DK = [['rect', 'Rectangle', 'M4 6h16v12H4z'], ['ellipse', 'Circle', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z'], ['line', 'Line', 'M5 19L19 5'], ['arrow', 'Arrow', 'M5 19L19 5|M10 5h9v9']];
const INK_COLORS = ['#14110F', '#F15A24', '#2E6E64', '#3D63C9', '#B3392F', '#F7F1E5'];
const MARK_COLORS = ['#FFE14D', '#8FE388', '#7FD3F7', '#FF9CC8', '#FFB570'];
const SLIDE_BGS = ['#F7F1E5', '#FFFFFF', '#14110F', '#2B2420', '#1F3B36', '#23314F', '#F15A24', '#FFE9B8'];
Object.assign(DK, { tool: 'select', shape: 'rect', pen: { color: '#14110F', width: 4 }, mark: { color: '#FFE14D', width: 22 }, panel: null });

/* ---------- drawing shapes and strokes (also used by Present, thumbnails and export through ownBody) ---------- */
function inkSvg(o) {
  const s = document.createElementNS(SVGNS, 'svg'), st = o.style || {}, pts = o.points || [];
  s.setAttribute('viewBox', '0 0 1000 1000'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('class', 'dkink'); s.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(SVGNS, 'polyline');
  line.setAttribute('points', pts.reduce((a, v, i) => a + (i % 2 ? ',' : ' ') + v, '').trim());
  const hl = o.kind === 'highlight';
  line.setAttribute('fill', 'none'); line.setAttribute('stroke', st.color || (hl ? '#FFE14D' : '#14110F')); line.setAttribute('stroke-width', String(st.width || (hl ? 22 : 4)));
  line.setAttribute('stroke-linecap', hl ? 'square' : 'round'); line.setAttribute('stroke-linejoin', 'round'); line.setAttribute('vector-effect', 'non-scaling-stroke');
  if (hl) line.setAttribute('stroke-opacity', '0.45');
  s.append(line); return s;
}
function shapeSvgDk(o) {
  const s = document.createElementNS(SVGNS, 'svg'), st = o.style || {}, stroke = st.color || '#14110F', w = String(st.width || 3);
  s.setAttribute('viewBox', '0 0 1000 1000'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('class', 'dkshape'); s.setAttribute('aria-hidden', 'true'); s.style.overflow = 'visible';
  const el = (tag, at) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); e.setAttribute('vector-effect', 'non-scaling-stroke'); s.append(e); return e; };
  if (o.kind === 'line' || o.kind === 'arrow') {
    const [x1, y1, x2, y2] = o.points && o.points.length >= 4 ? o.points : [0, 1000, 1000, 0];
    el('line', { x1, y1, x2, y2, stroke, 'stroke-width': w, 'stroke-linecap': 'round' });
    if (o.kind === 'arrow') { // the head is drawn in pixels-ish units of the 0–1000 grid; good enough at slide sizes
      const a = Math.atan2(y2 - y1, x2 - x1), L = 60, sp = 0.45;
      el('polyline', { points: `${x2 - L * Math.cos(a - sp)},${y2 - L * Math.sin(a - sp)} ${x2},${y2} ${x2 - L * Math.cos(a + sp)},${y2 - L * Math.sin(a + sp)}`, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    }
  } else if (o.kind === 'ellipse') el('ellipse', { cx: 500, cy: 500, rx: 497, ry: 497, fill: st.fill || 'none', stroke, 'stroke-width': w });
  else el('rect', { x: 3, y: 3, width: 994, height: 994, rx: 12, fill: st.fill || 'none', stroke, 'stroke-width': w });
  return s;
}

/* ---------- the rail ---------- */
/** #125: what a rail tooltip says: the tool and its key; when the tool is off, its short name, key and the reason. */
const railTip = (label, key, off) => off ? `${label.split(' — ')[0]} (${key}) — ${off}` : `${label} (${key})`;
function railState() {
  const d = DK.deck, slide = d && deckSlide(), frozen = d && d.frozen, sel = slide && DK.sel && slide.items.find(x => x.id === DK.sel);
  const why = frozen ? 'The deck is frozen — unfreeze it to change it' : !slide ? 'Add a slide first' : '';
  return { why, sel, slide };
}
function deckRail() {
  const { why, sel } = railState();
  const btn = (id, label, key, onclick, { on = false, off = '', cls = '', popup = false } = {}) => {
    const tip = railTip(label, key, off);
    const b = h('button', { class: 'tool dkt-' + id + (on ? ' on' : '') + (cls ? ' ' + cls : ''), type: 'button', 'aria-label': tip, 'aria-keyshortcuts': key.replace(/^Del.*/, 'Delete'), 'aria-pressed': popup ? null : String(on), 'aria-disabled': off ? 'true' : null, 'aria-haspopup': popup ? 'true' : null, 'data-tool': id },
      h('span', { class: 'ic' }, ic(RAIL_ICONS[id])));
    b.addEventListener('click', e => { if (off) { toast(off + '.'); return; } onclick(e, b); });
    return b;
  };
  const tool = t => () => { DK.tool = DK.tool === t ? 'select' : t; DK.sel = null; drawDeck(); };
  const [CW] = DECK_PX[(DK.deck && DK.deck.size) || '16:9'] || DECK_PX['16:9'];
  return h('aside', { class: 'trail dkrail', role: 'toolbar', 'aria-label': 'Slide tools', 'aria-orientation': 'vertical' },
    btn('select', 'Select', 'V', () => { DK.tool = 'select'; drawDeck(); }, { on: DK.tool === 'select', cls: 'sel' }),
    btn('heading', 'Heading', 'H', () => addOwn({ type: 'heading', text: '', style: { size: 48 } }, 80, 60, Math.min(800, CW - 160), 90), { off: why }),
    btn('text', 'Text', 'T', () => addOwn({ type: 'text', text: '', style: { size: 24 } }, 80, 180, 520, 160), { off: why }),
    btn('picture', 'Picture', 'I', () => pickPicture(), { off: why }),
    btn('shape', 'Shape — rectangle, circle, line, arrow', 'S', (e, b) => openShapeMenu(b), { on: DK.tool === 'shape', off: why, popup: true }),
    btn('pen', 'Pen', 'P', tool('pen'), { on: DK.tool === 'pen', off: why }),
    btn('highlight', 'Highlighter', 'M', tool('highlight'), { on: DK.tool === 'highlight', off: why }),
    btn('eraser', 'Eraser — removes pen and highlighter strokes', 'E', tool('eraser'), { on: DK.tool === 'eraser', off: why }),
    btn('sticky', 'Sticky', 'N', () => addOwn({ type: 'sticky', text: '', style: { size: 22, fill: '#FFE38A' } }, 120, 120, 260, 220), { off: why }),
    btn('sources', 'Sources — what comes from boards, maps, outlines and pages', 'O', () => { DK.panel = DK.panel === 'sources' ? null : 'sources'; DK.sel = null; drawDeck(); }, { on: DK.panel === 'sources', off: DK.deck && DK.deck.slides.length ? '' : 'Add a slide first' }),
    btn('background', 'Slide background', 'B', (e, b) => openBgMenu(b), { off: why, popup: true }),
    h('span', { class: 'rdiv', role: 'separator' }),
    btn('trash', sel ? 'Delete the selected item' : 'Delete', 'Del', () => removeItem(sel), { off: why || (sel ? '' : 'Select something on the slide first'), cls: 'trash' }));
}
function railPop(anchor, content, label, { below = false } = {}) {
  document.querySelectorAll('.dkpop').forEach(x => x.remove());
  const pop = h('div', { class: 'pop float dkpop', role: 'dialog', 'aria-label': label }, content);
  document.body.append(pop);
  placePop(pop, anchor.getBoundingClientRect(), below ? 'below' : 'right');
  growFrom(pop, anchor.getBoundingClientRect()); fadeOnClose(pop); // #69
  const close = e => { if (!pop.isConnected) { removeEventListener('pointerdown', close, true); removeEventListener('keydown', close, true); return; } // closed by picking an option: let the key through
    if (e && e.type === 'keydown' && e.key !== 'Escape') return; if (e && e.type === 'pointerdown' && (pop.contains(e.target) || anchor.contains(e.target))) return; pop.remove(); removeEventListener('pointerdown', close, true); removeEventListener('keydown', close, true); if (e && e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); anchor.focus(); } };
  setTimeout(() => { addEventListener('pointerdown', close, true); addEventListener('keydown', close, true); });
  const f = pop.querySelector('.dkopt.on, button, input'); if (f) f.focus();
  pop.addEventListener('keydown', e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; const all = [...pop.querySelectorAll('button')], i = all.indexOf(document.activeElement); if (!all.length) return; e.preventDefault(); all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus(); });
  return pop;
}
function openShapeMenu(anchor) {
  railPop(anchor, h('div', { class: 'dkpopgrid' }, ...SHAPE_KINDS_DK.map(([k, label, d]) => h('button', { class: 'btn dkshapeb' + (DK.tool === 'shape' && DK.shape === k ? ' on' : ''), type: 'button', title: label + ({ rect: ' (R)', line: ' (L)' }[k] || '') + ' — drag on the slide, or click it', 'aria-label': label, 'aria-keyshortcuts': { rect: 'R', line: 'L' }[k] || null,
    onclick: () => { document.querySelectorAll('.dkpop').forEach(x => x.remove()); DK.tool = 'shape'; DK.shape = k; DK.sel = null; drawDeck(); toast(label + ': drag on the slide (or click it).'); } }, ic(d), h('span', {}, label)))), 'Shapes');
}
function openBgMenu(anchor) {
  const slide = deckSlide(); if (!slide) return;
  const set = v => { commit(() => { if (v) slide.background = v; else delete slide.background; }); };
  const custom = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(slide.background || '') ? slide.background : '#F7F1E5', 'aria-label': 'Any colour' });
  custom.addEventListener('change', () => set(custom.value));
  railPop(anchor, h('div', {}, h('div', { class: 'mhead' }, 'Slide background'),
    h('div', { class: 'dkswatches' }, ...SLIDE_BGS.map(c => h('button', { class: 'dksw' + (slide.background === c ? ' on' : ''), type: 'button', style: `--sw:${c}`, title: c, 'aria-label': 'Background ' + c, onclick: () => set(c) }))),
    h('div', { class: 'dkbtns', style: 'margin-top:8px' }, h('label', { class: 'dklab', style: 'flex-direction:row;align-items:center;gap:8px' }, custom, 'Any colour'),
      h('button', { class: 'btn', type: 'button', onclick: () => set(null) }, 'Default'),
      h('button', { class: 'btn', type: 'button', title: 'Use this background on every slide', onclick: () => commit(d => { for (const s of d.slides) { if (slide.background) s.background = slide.background; else delete s.background; } }) }, 'Use on all slides'))), 'Slide background');
}

/* ---------- the top strip ---------- */
const DK_LAYOUTS = [
  ['title', 'Title slide', (CW, CH) => [[{ type: 'heading', text: 'Title', style: { size: 64, align: 'center' } }, 80, CH / 2 - 90, CW - 160, 100], [{ type: 'text', text: 'Subtitle', style: { size: 28, align: 'center' } }, 120, CH / 2 + 20, CW - 240, 60]]],
  ['title-text', 'Title and text', (CW, CH) => [[{ type: 'heading', text: 'Title', style: { size: 48 } }, 80, 50, CW - 160, 80], [{ type: 'text', text: 'Text', style: { size: 24 } }, 80, 160, CW - 160, CH - 220]]],
  ['two', 'Two columns', (CW, CH) => [[{ type: 'heading', text: 'Title', style: { size: 48 } }, 80, 50, CW - 160, 80], [{ type: 'text', text: 'Left', style: { size: 24 } }, 80, 160, (CW - 200) / 2, CH - 220], [{ type: 'text', text: 'Right', style: { size: 24 } }, 120 + (CW - 200) / 2, 160, (CW - 200) / 2, CH - 220]]],
  ['section', 'Section header', (CW, CH) => [[{ type: 'heading', text: 'Section', style: { size: 72 } }, 80, CH - 220, CW - 160, 110], [{ type: 'shape', kind: 'line', points: [0, 500, 1000, 500], style: { color: '#F15A24', width: 4 } }, 80, CH - 100, 240, 10]]],
];
/* #96: the layouts a new deck can start from (thumbnails are real slides, drawn small), and the deck themes */
const DK_START = [['title', 'Title'], ['title-text', 'Title and text'], ['two', 'Two columns'], ['picture-text', 'Picture and text'], ['blank', 'Blank']];
const DK_PICTEXT = (CW, CH) => [[{ type: 'heading', text: 'Title', style: { size: 48 } }, 80, 50, CW - 160, 80], [{ type: 'shape', kind: 'rect', style: { fill: '#EDE5D3', color: '#B9B0A2', width: 2 } }, 80, 160, (CW - 200) / 2, CH - 220], [{ type: 'text', text: 'Text', style: { size: 24 } }, 120 + (CW - 200) / 2, 160, (CW - 200) / 2, CH - 220]];
function dkLayoutItems(k, CW, CH) {
  if (k === 'blank') return [];
  const f = k === 'picture-text' ? DK_PICTEXT : (DK_LAYOUTS.find(x => x[0] === k) || [])[2];
  return f ? f(CW, CH).map(([own, x, y, w, hh]) => ({ id: uid(), x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(hh), own: structuredClone(own) })) : [];
}
function deckStart(deck) {
  const [CW, CH] = DECK_PX[deck.size] || DECK_PX['16:9'], k = 152 / CW;
  const pick = key => { if (deck.frozen) return toast('The deck is frozen — unfreeze it to change it.');
    commit(d => { d.slides.push({ id: uid(), title: '', items: dkLayoutItems(key, CW, CH) }); DK.slide = 0; DK.sel = null; }); };
  return h('div', { class: 'tvempty dkstart' }, typeof emptyArt === 'function' ? emptyArt('slides') : null,
    h('b', {}, 'No slides yet'), h('p', {}, 'A deck is a set of slides. Start with a layout.'),
    h('div', { class: 'dklayouts', role: 'group', 'aria-label': 'Layouts' }, ...DK_START.map(([key, label]) => {
      const thumb = slideCanvas(deck, { id: 'preview', items: dkLayoutItems(key, CW, CH) }); thumb.style.transform = `scale(${k})`; thumb.style.transformOrigin = '0 0'; thumb.setAttribute('aria-hidden', 'true');
      return h('button', { class: 'dklayoutb dkl-' + key, type: 'button', 'aria-label': 'Start with: ' + label, title: label, onclick: () => pick(key) },
        h('span', { class: 'dklthumb', style: `width:${Math.round(CW * k)}px;height:${Math.round(CH * k)}px` }, thumb), h('span', { class: 'dklname' }, label)); })));
}
const DK_THEMES = { paper: 'Paper', walnut: 'Walnut', plain: 'Plain' };
function openThemeMenu(anchor) {
  const now = DK_THEMES[DK.deck.theme] ? DK.deck.theme : 'paper';
  railPop(anchor, h('div', { role: 'menu', 'aria-label': 'Theme' }, h('div', { class: 'dkcap' }, 'The look of every slide'), ...Object.entries(DK_THEMES).map(([k, label]) => h('button', { class: 'dkopt' + (k === now ? ' on' : ''), type: 'button', role: 'menuitemradio', 'aria-checked': String(k === now), onclick: () => {
    document.querySelectorAll('.dkpop').forEach(x => x.remove());
    commit(d => { if (k === 'paper') delete d.theme; else d.theme = k; });
  } }, h('span', { class: 'dkthsw dkth-' + k, 'aria-hidden': 'true' }), h('span', {}, label)))), 'Theme', { below: true });
}
function openLayoutMenu(anchor) {
  const icon = { title: 'title', 'title-text': 'titletext', two: 'two', section: 'section' };
  railPop(anchor, h('div', { role: 'menu', 'aria-label': 'Layout' }, h('div', { class: 'dkcap' }, 'Adds its boxes to this slide'), ...DK_LAYOUTS.map(([k, label, f]) => h('button', { class: 'dkopt', type: 'button', role: 'menuitem', onclick: () => {
    document.querySelectorAll('.dkpop').forEach(x => x.remove());
    const [CW, CH] = DECK_PX[DK.deck.size] || DECK_PX['16:9'];
    commit(() => { const s = deckSlide(); for (const [own, x, y, w, hh] of f(CW, CH)) s.items.push({ id: uid(), x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(hh), own }); DK.sel = null; });
  } }, lic(icon[k]), h('span', {}, label)))), 'Layout', { below: true });
}
function deckStrip() {
  const d = DK.deck, slide = deckSlide(), { why } = railState(), noSlide = !d.slides.length, cur = (slide && slide.transition) || 'none';
  // every button has an icon and its words; when the strip is too narrow the words hide (never cut), the tooltip stays
  const b = (cls, icon, text, title, onclick, more = {}) => h('button', { class: 'btn dksb ' + cls, type: 'button', title: title || text, 'aria-label': text, onclick, ...more }, lic(icon), h('span', { class: 'dksl' }, text));
  const curName = (FX.find(f => f[0] === cur) || FX[0])[1];
  const layout = b('dklayout', 'layout', 'Layout', why || 'Layout: title slide, title and text, two columns, section header', e => openLayoutMenu(e.currentTarget), { 'aria-haspopup': 'true', disabled: !!why });
  const fx = b('dkfxb', 'transition', 'Transition: ' + curName, why || 'Transition into this slide', e => openFxMenu(e.currentTarget), { 'aria-haspopup': 'true', disabled: !!why });
  const bar = h('div', { class: 'dktools dkstripbar', role: 'toolbar', 'aria-label': 'Deck' },
    b('dknew', 'plus', 'New slide', d.frozen ? 'The deck is frozen' : 'New slide after this one', () => addSlide(), { disabled: d.frozen }),
    b('dkdup', 'duplicate', 'Duplicate', why || 'Duplicate this slide', () => duplicateDeckSlide(), { disabled: !!why }),
    layout, fx,
    h('span', { class: 'dkgap' }),
    b('dktheme', 'palette', 'Theme', 'Theme: ' + (DK_THEMES[d.theme] || 'Paper'), e => openThemeMenu(e.currentTarget), { 'aria-haspopup': 'true', disabled: d.frozen }),
    b('dkfreeze', 'snow', d.frozen ? 'Unfreeze deck' : 'Freeze deck', d.frozen ? 'Check sources again' : 'Keep this deck exactly as it is: sources are no longer checked', () => commit(dd => { dd.frozen = !dd.frozen; }), { 'aria-pressed': String(!!d.frozen) }),
    b('dkexport', 'download', 'Export', noSlide ? 'Add a slide to export' : 'PDF or web page', async () => { if (DK.saveT) await saveDeck(); openDeckExport(DK.deck); }, { disabled: noSlide }),
    b('pri dkplay', 'play', 'Present', noSlide ? 'Add a slide to present' : 'Present from this slide', () => presentDeck(d, DK.slide), { disabled: noSlide }));
  dkFitStrip(bar);
  return bar;
}
/** Icon-only buttons (tooltips keep the words) when the words don't fit; checked again when the window changes size. */
function dkFitStrip(bar) {
  const fit = () => { if (!bar.isConnected) return; bar.classList.remove('compact'); if (bar.scrollWidth > bar.clientWidth + 1) bar.classList.add('compact'); };
  requestAnimationFrame(fit);
  if (!dkFitStrip.on) { dkFitStrip.on = true; addEventListener('resize', () => { const s = document.querySelector('.dkstripbar'); if (s) { s.classList.remove('compact'); if (s.scrollWidth > s.clientWidth + 1) s.classList.add('compact'); } }); }
}
/* #77: a small looping preview of a transition: the next slide (ember) arriving over this one (grey).
   With reduced motion every transition plays as a fade, so the preview fades too. */
function fxPreview(box, v) {
  box.getAnimations({ subtree: true }).forEach(a => a.cancel());
  const b = box.querySelector('.b'), calm = typeof motionOK === 'function' && !motionOK(), fx = v === 'none' ? 'none' : calm ? 'fade' : v;
  const from = { fade: { opacity: 0 }, slide: { opacity: 0, transform: 'translateX(60%)' }, zoom: { opacity: 0, transform: 'scale(.85)' }, none: { opacity: 0 } }[fx] || { opacity: 0 };
  const to = { opacity: 1, transform: 'none' }; if (!from.transform) delete to.transform;
  const ease = getComputedStyle(document.documentElement).getPropertyValue('--ease-in-out').trim() || 'ease-in-out';
  const run = fx === 'none' ? .001 : .4; // a cut for None
  b.animate([{ ...from, offset: 0 }, { ...from, offset: .2, easing: ease }, { ...to, offset: .2 + run }, { ...to, offset: .85 }, { ...from, offset: 1 }], { duration: 1800, iterations: Infinity });
}
function openFxMenu(anchor) {
  const slide = deckSlide(); if (!slide) return;
  const cur = slide.transition || 'none', calm = typeof motionOK === 'function' && !motionOK();
  const prev = h('div', { class: 'dkfxprev', 'aria-hidden': 'true' }, h('i', { class: 'a' }), h('i', { class: 'b' }));
  railPop(anchor, h('div', { role: 'menu', 'aria-label': 'Transition' }, h('div', { class: 'dkcap' }, 'Transition into this slide'), prev,
    calm ? h('p', { class: 'dkfxnote' }, 'Reduced motion is on: every transition plays as a fade.') : null,
    ...FX.map(([v, l]) => h('button', { class: 'dkopt' + (v === cur ? ' on' : ''), type: 'button', role: 'menuitemradio', 'aria-checked': String(v === cur), 'data-fx': v, onmouseenter: () => fxPreview(prev, v), onfocus: () => fxPreview(prev, v), onclick: () => { document.querySelectorAll('.dkpop').forEach(x => x.remove()); commit(() => { deckSlide().transition = v; }); } },
      lic(v === cur ? 'check' : 'transition'), h('span', {}, l)))), 'Transition', { below: true });
  fxPreview(prev, cur);
}

/* ---------- drawing on the slide: shapes, pen, highlighter, eraser ---------- */
/** Called by stagePointer for the drawing tools. Returns true when it took the pointer. */
function railPointer(e, canvas) {
  const t = DK.tool; if (t === 'select' || DK.deck.frozen) return false;
  const r = canvas.getBoundingClientRect(), at = ev => [Math.round((ev.clientX - r.left) / DK.k), Math.round((ev.clientY - r.top) / DK.k)];
  e.preventDefault();
  if (t === 'eraser') {
    const snap = JSON.stringify(DK.deck), gone = new Set();
    // strokes under the pointer: measured (items don't take the pointer while a drawing tool is on)
    const near = (it, x, y) => { const w = (it.own.style && it.own.style.width) || 4, R = w / 2 + 8, p = it.own.points;
      if (x < it.x - R || x > it.x + it.w + R || y < it.y - R || y > it.y + it.h + R) return false;
      const P = i => [it.x + p[i] / 1000 * it.w, it.y + p[i + 1] / 1000 * it.h];
      for (let i = 0; i + 3 < p.length || i === 0; i += 2) { const [ax, ay] = P(i), [bx, by] = i + 3 < p.length ? P(i + 2) : [ax, ay], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
        if (Math.hypot(x - ax - t * dx, y - ay - t * dy) <= R) return true; if (i + 3 >= p.length) break; }
      return false; };
    const hit = ev => { const [x, y] = at(ev); for (const it of deckSlide().items) if (it.own && it.own.type === 'ink' && !gone.has(it.id) && near(it, x, y)) { gone.add(it.id); const d = canvas.querySelector(`.dki[data-id="${CSS.escape(it.id)}"]`); if (d) d.remove(); } };
    hit(e);
    const up = () => { removeEventListener('pointermove', hit); removeEventListener('pointerup', up); if (gone.size) { DK.undo.push(snap); DK.redo.length = 0; const s = deckSlide(); s.items = s.items.filter(x => !gone.has(x.id)); queueDeckSave(); } drawDeck(); };
    addEventListener('pointermove', hit); addEventListener('pointerup', up);
    return true;
  }
  const start = at(e), pts = [start];
  const live = document.createElementNS(SVGNS, 'svg'); live.setAttribute('class', 'dklive'); const [CW, CH] = DECK_PX[DK.deck.size] || DECK_PX['16:9'];
  live.setAttribute('viewBox', `0 0 ${CW} ${CH}`); live.setAttribute('width', CW); live.setAttribute('height', CH);
  const pen = t === 'pen' ? DK.pen : DK.mark, sk = DK.shape;
  const ln = document.createElementNS(SVGNS, t === 'shape' && (sk === 'rect') ? 'rect' : t === 'shape' && sk === 'ellipse' ? 'ellipse' : t === 'shape' ? 'line' : 'polyline');
  ln.setAttribute('fill', 'none'); ln.setAttribute('stroke', t === 'shape' ? '#F15A24' : pen.color); ln.setAttribute('stroke-width', t === 'shape' ? 2 : pen.width); ln.setAttribute('stroke-linecap', 'round'); ln.setAttribute('stroke-linejoin', 'round');
  if (t === 'highlight') ln.setAttribute('stroke-opacity', '0.45'); if (t === 'shape') ln.setAttribute('stroke-dasharray', '6 4');
  live.append(ln); canvas.append(live);
  const drawLive = () => {
    const [x0, y0] = start, [x1, y1] = pts[pts.length - 1];
    if (t === 'shape' && sk === 'rect') { ln.setAttribute('x', Math.min(x0, x1)); ln.setAttribute('y', Math.min(y0, y1)); ln.setAttribute('width', Math.abs(x1 - x0)); ln.setAttribute('height', Math.abs(y1 - y0)); }
    else if (t === 'shape' && sk === 'ellipse') { ln.setAttribute('cx', (x0 + x1) / 2); ln.setAttribute('cy', (y0 + y1) / 2); ln.setAttribute('rx', Math.abs(x1 - x0) / 2); ln.setAttribute('ry', Math.abs(y1 - y0) / 2); }
    else if (t === 'shape') { ln.setAttribute('x1', x0); ln.setAttribute('y1', y0); ln.setAttribute('x2', x1); ln.setAttribute('y2', y1); }
    else ln.setAttribute('points', pts.map(p => p.join(',')).join(' '));
  };
  const mv = ev => { const p = at(ev), q = pts[pts.length - 1]; if (t === 'shape') { pts[1] = p; if (pts.length > 2) pts.length = 2; } else if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) >= 2) pts.push(p); drawLive(); };
  const up = () => {
    removeEventListener('pointermove', mv); removeEventListener('pointerup', up); live.remove();
    if (t === 'shape') {
      let [x0, y0] = start, [x1, y1] = pts[1] || start;
      if (Math.abs(x1 - x0) + Math.abs(y1 - y0) < 6) { x1 = x0 + 220; y1 = y0 + (sk === 'line' || sk === 'arrow' ? 0 : 140); } // a click: a default size
      const line = sk === 'line' || sk === 'arrow', pad = line ? 8 : 0;
      const bx = Math.min(x0, x1) - pad, by = Math.min(y0, y1) - pad, bw = Math.max(line ? 16 : 20, Math.abs(x1 - x0) + 2 * pad), bh = Math.max(line ? 16 : 20, Math.abs(y1 - y0) + 2 * pad);
      const g = (x, y) => [Math.round((x - bx) / bw * 1000), Math.round((y - by) / bh * 1000)];
      const own = { type: 'shape', kind: sk, style: { color: '#14110F', width: 3 } };
      if (line) own.points = [...g(x0, y0), ...g(x1, y1)].map(v => Math.max(0, Math.min(1000, v)));
      addOwn(own, bx, by, bw, bh); DK.tool = 'select'; drawDeck();
      return;
    }
    if (pts.length < 2) pts.push([start[0] + 1, start[1] + 1]);
    const pad = Math.ceil(pen.width / 2) + 2, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const bx = Math.min(...xs) - pad, by = Math.min(...ys) - pad, bw = Math.max(4, Math.max(...xs) - Math.min(...xs) + 2 * pad), bh = Math.max(4, Math.max(...ys) - Math.min(...ys) + 2 * pad);
    const points = pts.slice(0, 2000).flatMap(([x, y]) => [Math.round((x - bx) / bw * 1000), Math.round((y - by) / bh * 1000)]);
    const it = { id: uid(), x: bx, y: by, w: bw, h: bh, own: { type: 'ink', kind: t === 'pen' ? 'pen' : 'highlight', points, style: { color: pen.color, width: pen.width } } };
    commit(() => { deckSlide().items.push(it); }); // the pen stays on: draw again
  };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
  return true;
}

/* ---------- the right panel: the Sources list, and options for the pen, highlighter and drawn items ---------- */
function railSide(slide, it) {
  const sw = (colors, cur, pick, label) => h('div', { class: 'dkswatches', role: 'group', 'aria-label': label }, ...colors.map(c => h('button', { class: 'dksw' + (cur === c ? ' on' : ''), type: 'button', style: `--sw:${c}`, 'aria-label': `${label} ${c}`, 'aria-pressed': String(cur === c), onclick: () => pick(c) })));
  const range = (min, max, val, label, on) => { const r = h('input', { type: 'range', min, max, value: val, 'aria-label': label }); r.addEventListener('change', () => on(+r.value)); return h('label', { class: 'dklab' }, label, r); };
  if (DK.panel === 'sources') {
    const rows = [];
    DK.deck.slides.forEach((s, si) => s.items.forEach(x => { if (x.ref) rows.push([si, x]); }));
    const changed = rows.filter(([, x]) => statusOf(x) === 'changed').map(([, x]) => x);
    const name = x => x.ref.tool === 'outline' ? '☰ ' + ((DK.outlines.get(x.ref.doc) || {}).title || 'Outline') : x.ref.tool === 'map' ? '🧠 ' + ((DK.maps.get(x.ref.doc) || {}).title || 'Map') : x.ref.tool === 'page' ? '📄 ' + ((DK.pages.get(x.ref.doc) || {}).title || 'Page') : '▦ ' + ((typeof boardTitle === 'function' && boardTitle(x.ref.doc)) || 'Board');
    return h('aside', { class: 'dkside dksources', 'aria-label': 'Sources' }, h('div', { class: 'mhead' }, 'Sources in this deck'),
      rows.length ? null : h('p', { class: 'dksrc' }, 'Nothing here comes from another tool yet. Use Send to Slides on a board, map, outline or page.'),
      changed.length && !DK.deck.frozen ? h('button', { class: 'btn pri', type: 'button', onclick: () => updateItems(changed) }, `↻ Update ${changed.length} changed`) : null,
      ...rows.map(([si, x]) => { const stt = statusOf(x); return h('div', { class: 'dksrcrow' },
        h('button', { class: 'dksrcgo', type: 'button', title: 'Go to this item', onclick: () => { DK.slide = si; DK.sel = x.id; DK.panel = null; drawDeck(); } }, h('b', {}, name(x)), h('small', {}, `Slide ${si + 1} · ${STATUS_TEXT[stt]}`)),
        h('i', { class: 'dkdot ' + (stt === 'up-to-date' ? 'ok' : stt) })); }),
      h('button', { class: 'btn', type: 'button', onclick: () => { DK.panel = null; drawDeck(); } }, 'Close'));
  }
  if (!it && (DK.tool === 'pen' || DK.tool === 'highlight')) {
    const p = DK.tool === 'pen' ? DK.pen : DK.mark;
    return h('aside', { class: 'dkside', 'aria-label': DK.tool === 'pen' ? 'Pen' : 'Highlighter' }, h('div', { class: 'mhead' }, DK.tool === 'pen' ? 'Pen' : 'Highlighter'),
      h('p', { class: 'dksrc' }, 'Draw on the slide. Each stroke is its own item: switch to Select (V) to move, resize or delete it.'),
      sw(DK.tool === 'pen' ? INK_COLORS : MARK_COLORS, p.color, c => { p.color = c; drawDeck(); }, 'Colour'),
      range(DK.tool === 'pen' ? 1 : 8, DK.tool === 'pen' ? 20 : 48, p.width, 'Thickness', v => { p.width = v; }));
  }
  if (!it && DK.tool === 'eraser') return h('aside', { class: 'dkside', 'aria-label': 'Eraser' }, h('div', { class: 'mhead' }, 'Eraser'), h('p', { class: 'dksrc' }, 'Drag over pen and highlighter strokes to remove them (one undo step). Other items are not erased: select them and press Delete.'));
  if (it && it.own && (it.own.type === 'ink' || it.own.type === 'shape' || it.own.type === 'sticky')) {
    const st = () => (it.own.style = it.own.style || {});
    const box = h('div', {});
    if (it.own.type === 'sticky') box.append(sw(['#FFE38A', '#FFC9A8', '#C9F0C2', '#BFE4FF', '#E5D4FF', '#FFFFFF'], (it.own.style || {}).fill, c => commit(() => { st().fill = c; }), 'Sticky colour'));
    else {
      box.append(h('div', { class: 'dklab' }, 'Colour'), sw(it.own.kind === 'highlight' ? MARK_COLORS : INK_COLORS, (it.own.style || {}).color, c => commit(() => { st().color = c; }), 'Colour'));
      if (it.own.type === 'shape' && (it.own.kind === 'rect' || it.own.kind === 'ellipse' || !it.own.kind))
        box.append(h('div', { class: 'dklab' }, 'Fill'), sw(['none', '#F7F1E5', '#FFE38A', '#F15A24', '#2E6E64', '#3D63C9'], (it.own.style || {}).fill || 'none', c => commit(() => { if (c === 'none') delete st().fill; else st().fill = c; }), 'Fill'));
      box.append(range(1, it.own.kind === 'highlight' ? 48 : 20, (it.own.style || {}).width || (it.own.kind === 'highlight' ? 22 : 3), 'Thickness', v => commit(() => { st().width = v; })));
    }
    return box;
  }
  return null;
}
