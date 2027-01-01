// Ideaspace — page view, find, commands, tags, arrange, minimap, style, themes, history, sharing. Loaded as a classic script, in order, by index.html (all files share one global scope).
/* ======================= 2.9.0: page view, find, commands, tags, arrange, minimap, style, themes, history, sharing ======================= */
/*
 * Brings a part of the board into view WITHOUT changing the zoom (zoom only changes when you zoom: wheel, pinch,
 * + / −, Fit). Centred when it fits at this zoom, otherwise its top-left corner is shown.
 */
function showRect(r, margin = 40) { if (r) glideView(() => showRectNow(r, margin)); } // #70
function showRectNow(r, margin = 40) {
  if (!r) return; const w = $('#wrap'); sizeCanvas();
  const vw = w.clientWidth, vh = w.clientHeight;
  const left = r.w * zoom + margin * 2 <= vw ? (r.x + r.w / 2) * zoom - vw / 2 : r.x * zoom - margin;
  const top = r.h * zoom + margin * 2 <= vh ? (r.y + r.h / 2) * zoom - vh / 2 : r.y * zoom - margin;
  camTo(Math.max(0, Math.round(left)), Math.max(0, Math.round(top)), w);
}
const goToRect = r => showRect(r); // older name: card links, search hits and Arrange now only pan
// the rectangle around some cards (on the open board), or null
function rectOfIds(ids) { const rs = ids.map(rectOf).filter(Boolean); if (!rs.length) return null; const x = Math.min(...rs.map(r => r.x)), y = Math.min(...rs.map(r => r.y)); return { x, y, w: Math.max(...rs.map(r => r.x + r.w)) - x, h: Math.max(...rs.map(r => r.y + r.h)) - y }; }
const showContent = () => showRect(contentBounds());
const cardText = c => [c.heading, c.sub, c.title, c.text, c.url, c.desc, ...(c.items || []).map(i => i.t)].filter(Boolean).join(' ');

/* --- Theme and canvas background --- */
const BG = { paper: '#F3ECDF', white: '#ffffff', grey: '#eceef1', blue: '#eef4fb', green: '#eef7ee', yellow: '#fbf8ea', pink: '#fbf1ef' };
const BG_DARK = '#14110F';
if (localStorage.getItem('ideaspace.theme') !== 'light') document.body.classList.add('dark'); // dark is the default; light is chosen in Settings
function toggleTheme(on = !document.body.classList.contains('dark')) {
  document.body.classList.toggle('dark', on); try { localStorage.setItem('ideaspace.theme', on ? 'dark' : 'light'); } catch {}
  const b = $('#themeBtn'); if (b) b.textContent = on ? '☀️' : '🌙';
  applyCanvasBg(); drawConns(); drawMinimap();
}
/** #81: Light ↔ Dark from a button: the new theme spreads from it in a circle (a crossfade when motion is reduced). */
function themeSwitch(on = !document.body.classList.contains('dark'), from) {
  if (on === document.body.classList.contains('dark')) return Promise.resolve();
  return revealChange(() => toggleTheme(on), from);
}
const BG_PATS = [['dots', 'Dots'], ['grid', 'Grid'], ['lines', 'Lines'], ['plain', 'Plain'], ['paper', 'Paper'], ['grain', 'Grain']];
/** Canvas colours: one set for dark boards, one for light boards (the same position in each set "matches"). */
const BG_COLOURS = {
  dark: [['Ink', '#14110F'], ['Walnut', '#2A231C'], ['Midnight', '#10151C'], ['Forest', '#0F1A16'], ['Plum', '#1A1220']],
  light: [['Paper', '#F7F1E5'], ['Cream', '#EFE6D4'], ['Sand', '#E6DAC3'], ['Sage', '#E3E8DC'], ['Sky', '#E1E8EE']],
};
/** "#abc", "abc", "#aabbcc" -> "#AABBCC"; anything else -> null. */
function hexColour(v) {
  v = String(v || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(v)) v = [...v].map(c => c + c).join('');
  return /^[0-9a-f]{6}$/i.test(v) ? '#' + v.toUpperCase() : null;
}
function luminance(hex) { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
/** Too light for a dark board, or too dark for a light one (paper cards, dots and the board chrome stop reading well). */
const lowContrastBg = (hex, tone) => tone === 'dark' ? luminance(hex) > 0.08 : luminance(hex) < 0.45;
/** #122: dark or light, from the colour itself: decides the ink and the texture's tint, whatever the app's theme is. */
const toneOf = hex => mpDarkBg(hex) ? 'dark' : 'light';
/** Only what the picker itself writes: anything else in a stored or imported background is ignored. */
function cleanBg(v) {
  const o = {}; if (!v || typeof v !== 'object' || Array.isArray(v)) return o;
  if (typeof v.color === 'string' && Object.hasOwn(BG, v.color)) o.color = v.color; // a colour name from before 2.10
  if (v.pat === 'none' || BG_PATS.some(([k]) => k === v.pat)) o.pat = v.pat;
  if (v.tone === 'dark' || v.tone === 'light') o.tone = v.tone;
  if (typeof v.colour === 'string' && hexColour(v.colour)) o.colour = hexColour(v.colour);
  return o;
}
/** This board's background: its own choice, else the workspace default, else dots in the app's theme.
    tone: the set it was picked for; ink: dark or light, as the colour really is; set: someone picked it. */
function canvasBgOf(id) {
  const b = cleanBg((S.boardBg || {})[id]), d = cleanBg(S.bgDefault), dark = document.body.classList.contains('dark');
  const own = !!(b.pat || b.tone || b.colour), src = own ? b : d;
  let pat = src.pat || 'dots'; if (pat === 'none') pat = 'plain';
  const tone = src.tone || (dark ? 'dark' : 'light');
  let colour = src.colour;
  if (!colour && own && tone === 'light' && b.color && b.color !== 'paper') colour = hexColour(BG[b.color]); // a colour picked before 2.10
  colour = colour || BG_COLOURS[tone][0][1];
  return { pat, tone, colour, own, ink: toneOf(colour), set: own || !!(d.pat || d.tone || d.colour) };
}
/** #122: the one place a background reaches the page: the texture's tint and the ink on it follow data-tone / data-ink. */
function paintBg(el, { colour, pat, ink }, inkToo = true) {
  el.dataset.tone = ink; el.style.setProperty('--cbg', colour); el.dataset.pat = pat;
  if (inkToo) el.dataset.ink = ink; else delete el.dataset.ink;
}
function applyCanvasBg() {
  const bg = canvasBgOf(cur), cv = canvas(), m = $('#main');
  cv.style.backgroundColor = ''; m.style.backgroundColor = '';
  paintBg(m, bg, (bg.ink === 'dark') !== document.body.classList.contains('dark')); // the ink changes only when the board and the theme differ
  cv.dataset.pat = bg.pat; delete m.dataset.pat; m.toggleAttribute('data-picked', bg.set);
  const seen = bg.colour + bg.set; if (seen !== BG_SEEN) { BG_SEEN = seen; if (mmOn) drawMinimap(); }
  if (BG_OPEN && BG_OPEN.sig && BG_OPEN.pop.isConnected && BG_OPEN.sig !== JSON.stringify(bg)) BG_OPEN.refresh(); // Undo with the picker open: show what is there now
}
let BG_OPEN = null, BG_SEEN = ''; // the open picker; the colour the minimap was last drawn on
/** What the picker changes on the Board. Map, Page and Slides give their own (toolBgTarget). */
const boardBgTarget = () => {
  const put = o => { checkpoint(); S.boardBg = S.boardBg || {}; S.boardBg[cur] = o; save(); applyCanvasBg(); };
  return { what: 'board', title: 'Canvas', get: () => canvasBgOf(cur), set: put,
    reset: () => { const o = Object.assign({}, S.boardBg && S.boardBg[cur]); delete o.pat; delete o.tone; delete o.colour; delete o.color; put(o); },
    note: bg => bg.own ? 'Saved on this board' : 'Workspace default',
    all: { label: 'Use for all boards', done: 'Used for all boards', title: 'New boards, and boards without their own choice, use this',
      is: bg => { const d = cleanBg(S.bgDefault); return d.pat === bg.pat && d.tone === bg.tone && d.colour === bg.colour; },
      run: bg => { checkpoint(); S.bgDefault = { pat: bg.pat, tone: bg.tone, colour: bg.colour }; save(); applyCanvasBg(); toast('Default canvas for all boards saved'); } } };
};
/** #122: the picker for a map, a page or a slide: { colour, texture } live on the document as background + texture.
    get() -> that object; change(fn) edits it (undoable) and redraws, so the button is looked up again afterwards. */
function toolBgTarget({ what, title, get, change: edit, button, base, all, extra }) {
  const change = fn => { edit(fn); toolBarState(); }; // Undo in the top bar is ready at once
  return { what, title, extra, anchor: () => document.querySelector(button),
    get: () => { const o = get(), own = hexColour(o.background), dark = document.body.classList.contains('dark'), colour = own || (base ? base() : BG_COLOURS[dark ? 'dark' : 'light'][0][1]), ink = toneOf(colour);
      return { colour, ink, tone: ink, pat: BG_PATS.some(([k]) => k === o.texture) ? o.texture : 'plain', own: !!own }; },
    set: ({ colour, pat }) => change(() => { const o = get(); o.background = colour; if (pat === 'plain') delete o.texture; else o.texture = pat; }),
    reset: () => change(() => { const o = get(); delete o.background; delete o.texture; }),
    note: bg => bg.own ? 'Saved on this ' + what : 'Not set', all };
}
/** A map's, page's or slide's saved background on its own surface (nothing when none is set, as before). */
function paintToolBg(el, o, ink) {
  const c = hexColour(o.background); if (!c) return;
  const pat = BG_PATS.some(([k]) => k === o.texture) ? o.texture : null, tone = ink || toneOf(c);
  el.dataset.tone = tone; el.dataset.ink = tone; el.style.setProperty('--cbg', c); if (pat) el.dataset.pat = pat;
}
/** The background picker: COLOUR (five dark, five light, the set that fits first, and Custom), TEXTURE (six, drawn in
    the colour), for all / reset, and the app's theme. Used by Board, Map, Page and Slides. */
function openBgPicker(anchor, { target = boardBgTarget(), customOpen = false, focus = null, again = false } = {}) {
  if (again && target.anchor) anchor = target.anchor() || anchor;
  const bg = target.get(); BG_OPEN = null;
  const reopen = opts => { if (!pop.isConnected || pop.classList.contains('closing')) return; POP_REMOVE.call(pop); openBgPicker(anchor, { target, customOpen, ...opts, again: true }); }; // redraw in place, no motion
  const change = (ch, opts) => { BG_OPEN = null; target.set({ pat: bg.pat, tone: bg.tone, colour: bg.colour, ...ch }); reopen(opts); };
  const shown = bg.own || target.what === 'board', isCustom = shown && !BG_COLOURS[bg.tone].some(([, c]) => c === bg.colour);
  const first = bg.tone, second = first === 'dark' ? 'light' : 'dark'; // the set that fits the board comes first
  const swatch = tone => ([name, c]) => { const on = shown && c === bg.colour && tone === bg.tone;
    return h('button', { class: 'bgcol' + (on ? ' on' : ''), type: 'button', dataset: { set: tone }, style: `--sw:${c}`, title: name, 'aria-label': 'Colour: ' + name, 'aria-pressed': String(on), onclick: () => change({ colour: c, tone }, { customOpen: false, focus: 'c:' + name }) }); };
  const customBtn = h('button', { class: 'bgcol custom' + (isCustom ? ' on' : ''), type: 'button', style: isCustom ? `--sw:${bg.colour}` : '', title: 'Custom colour', 'aria-label': 'Custom colour', 'aria-expanded': String(customOpen), 'aria-pressed': String(isCustom), onclick: () => reopen({ customOpen: !customOpen, focus: customOpen ? 'c:Custom colour' : 'hex' }) });
  // custom: a colour wheel and a hex box; checked before saving; a hint (not a block) when it fights the board's tone
  let custom = null;
  if (customOpen) {
    const hint = h('span', { class: 'bghint', role: 'status' });
    const wheel = h('input', { type: 'color', value: bg.colour.toLowerCase(), 'aria-label': 'Pick a colour' });
    const hex = h('input', { class: 'bghex', type: 'text', value: bg.colour, maxLength: 7, spellcheck: false, autocomplete: 'off', 'aria-label': 'Hex colour, like #2A231C' });
    const check = () => { const c = hexColour(hex.value); hex.classList.toggle('bad', !c); hex.setAttribute('aria-invalid', String(!c)); hint.textContent = !c ? 'Use a hex colour like #2A231C' : lowContrastBg(c, bg.tone) ? `Low contrast for a ${bg.tone} ${target.what}` : ''; return c; };
    wheel.addEventListener('input', () => { hex.value = wheel.value.toUpperCase(); check(); });
    hex.addEventListener('input', () => { const c = check(); if (c) wheel.value = c.toLowerCase(); });
    const apply = () => { const c = check(); if (!c) return hex.focus(); change({ colour: c }, { customOpen: true, focus: 'hex' }); };
    hex.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
    custom = h('div', { class: 'bgcustom' }, wheel, hex, h('button', { class: 'pbtn', type: 'button', onclick: apply }, 'Use'), hint);
    check();
  }
  const tile = ([pat, name]) => { const on = bg.pat === pat;
    return h('button', { class: 'bgsw' + (on ? ' on' : ''), dataset: { pat, tone: bg.ink }, style: `--cbg:${bg.colour}`, type: 'button', title: name, 'aria-label': 'Texture: ' + name, 'aria-pressed': String(on), onclick: () => change({ pat }, { focus: 't:' + pat }) }, h('span', {}, name)); };
  const all = target.all, isAll = all && all.is(bg), dark = document.body.classList.contains('dark');
  const theme = on => h('button', { class: 'pbtn' + (dark === on ? ' on' : ''), type: 'button', 'aria-pressed': String(dark === on), onclick: e => { const k = 'theme:' + (on ? 'Dark' : 'Light'); themeSwitch(on, e.currentTarget).then(() => { const o = BG_OPEN; if (o && o.pop.isConnected) o.refresh({ focus: k }); }); } }, on ? 'Dark' : 'Light');
  const pop = popover(anchor, h('div', { class: 'bgpick', role: 'dialog', 'aria-label': target.what === 'board' ? 'Canvas background' : target.title },
    h('div', { class: 'bghead' }, h('b', {}, target.title), h('span', {}, target.note(bg))),
    h('div', { class: 'bglab' }, 'Colour'),
    h('div', { class: 'bgcols', role: 'group', 'aria-label': 'Colour' }, ...BG_COLOURS[first].map(swatch(first)), customBtn, ...BG_COLOURS[second].map(swatch(second))),
    custom,
    h('div', { class: 'bglab' }, 'Texture'),
    h('div', { class: 'bgrow', role: 'group', 'aria-label': 'Texture' }, ...BG_PATS.map(tile)),
    target.extra ? target.extra() : null,
    h('div', { class: 'bgfoot' },
      all ? h('button', { class: 'pbtn', type: 'button', title: all.title, onclick: () => { BG_OPEN = null; all.run(bg); reopen({ focus: 'all' }); } }, ...(isAll ? il('check', all.done) : [all.label])) : null,
      h('button', { class: 'pbtn bgreset', type: 'button', disabled: !bg.own, title: target.what === 'board' ? 'Go back to the workspace default' : 'Remove the background', onclick: () => { BG_OPEN = null; target.reset(); reopen({ customOpen: false, focus: 'reset' }); } }, 'Reset ' + target.what)),
    h('div', { class: 'bgtheme' }, h('span', {}, 'App theme'), theme(true), theme(false))), { instant: again, sheet: true });
  BG_OPEN = { pop, sig: target.what === 'board' ? JSON.stringify(bg) : null, refresh: reopen };
  // arrow keys walk the swatches (six in a row) and the textures; one of each is in the Tab order
  const groups = [...pop.querySelectorAll('.bgcols, .bgrow')].map(g => [...g.children]);
  for (const g of groups) { const at = g.find(b => b.classList.contains('on')) || g[0]; g.forEach(b => { b.tabIndex = b === at ? 0 : -1; b.addEventListener('focus', () => g.forEach(x => { x.tabIndex = x === b ? 0 : -1; })); }); }
  const btns = [...pop.querySelectorAll('.pbtn')], [kind, val] = (focus || '').split(':');
  const to = kind === 'hex' ? pop.querySelector('.bghex') : kind === 'c' ? groups[0].find(b => b.title === val) : kind === 't' ? groups[1].find(b => b.dataset.pat === val) : kind === 'theme' ? btns.find(b => b.textContent === val)
    : kind === 'all' ? pop.querySelector('.bgfoot .pbtn') : kind === 'keep' ? null : groups[0].find(b => b.classList.contains('on')) || groups[0][0];
  if (to) to.focus();
  pop.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pop.remove(); const a = target.anchor && target.anchor() || anchor; a && a.focus && a.focus(); return; }
    const g = groups.find(x => x.includes(document.activeElement)); if (!g || e.ctrlKey || e.metaKey || e.altKey) return;
    const i = g.indexOf(document.activeElement), n = g.length, mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 6, ArrowUp: -6 }[e.key];
    let j = null; if (e.key === 'Home') j = 0; else if (e.key === 'End') j = n - 1; else if (mv && Math.abs(mv) === 1) j = (i + mv + n) % n; else if (mv) j = i + mv >= 0 && i + mv < n ? i + mv : i;
    if (j != null) { e.preventDefault(); e.stopPropagation(); g[j].focus(); }
  });
  return pop;
}
/**
 * Place a popover or menu inside the viewport next to an anchor rectangle: 'below' (flips above when there is more room
 * there) or 'right' (beside a rail button). Its height is capped to the room available and it scrolls inside, so the
 * first row (and a search box) is never cut off.
 */
function placePop(pop, r, side = 'below', { alignRight = false } = {}) {
  const M = 8, gap = 8; pop.style.maxHeight = ''; pop.style.overflowY = '';
  let w = pop.offsetWidth, ht = pop.offsetHeight, x, y;
  if (side === 'right' && innerWidth > 720) {
    const room = innerHeight - 2 * M; if (ht > room) { pop.style.maxHeight = room + 'px'; pop.style.overflowY = 'auto'; ht = room; }
    x = r.right + 12; if (x + w > innerWidth - M) x = Math.max(M, r.left - 12 - w);
    y = Math.max(M, Math.min(innerHeight - ht - M, r.top));
  } else {
    const down = innerHeight - r.bottom - gap - M, up = r.top - gap - M, useUp = ht > down && up > down, room = useUp ? up : down;
    if (ht > room) { pop.style.maxHeight = Math.max(120, room) + 'px'; pop.style.overflowY = 'auto'; ht = Math.max(120, room); }
    y = useUp ? r.top - gap - ht : r.bottom + gap; y = Math.max(M, Math.min(innerHeight - ht - M, y));
    x = alignRight ? r.right - w : r.left; x = Math.max(M, Math.min(innerWidth - w - M, x));
  }
  pop.style.left = Math.round(x) + 'px'; pop.style.top = Math.round(y) + 'px';
  const m = pop.firstElementChild; if (m && m.classList.contains('menu')) m.style.maxHeight = pop.style.maxHeight; // a menu scrolls inside its own box
}
/* #63: a panel opened from a rail button sits next to that button with a small pointer to it: 8px right of a rail on
   the left, or 8px above a rail along the bottom (narrow windows), always inside the window (it flips up rather than
   run off the bottom; the content scrolls inside when there is not room). No scrim: these panels preview live. It
   scales from .96 and fades in from the pointer, and fades out on Esc, a click outside or its button again. */
function placeRailPop(pop, anchor) {
  const M = 8, rail = anchor.closest('#tools, .trail').getBoundingClientRect(), r = anchor.getBoundingClientRect();
  const body = pop.firstElementChild; pop.style.maxHeight = ''; if (body) { body.style.maxHeight = ''; body.style.overflowY = ''; }
  const vertical = rail.height > rail.width; let w = pop.offsetWidth, ht = pop.offsetHeight, x, y;
  const room = vertical ? innerHeight - 2 * M : rail.top - 8 - M;
  if (ht > room && body) { const extra = ht - body.offsetHeight; body.style.maxHeight = Math.max(120, room - extra) + 'px'; body.style.overflowY = 'auto'; ht = pop.offsetHeight; }
  if (vertical) {
    const cy = r.top + r.height / 2; x = rail.right + 8;
    y = cy - 22; if (y + ht > innerHeight - M) y = cy + 22 - ht; y = Math.max(M, Math.min(innerHeight - ht - M, y));
    pop.dataset.ptr = 'left'; pop.style.setProperty('--ptr', Math.round(Math.max(14, Math.min(ht - 14, cy - y))) + 'px');
    pop.style.transformOrigin = `0 ${Math.round(cy - y)}px`;
  } else {
    const cx = r.left + r.width / 2; y = rail.top - 8 - ht; y = Math.max(M, y);
    x = Math.max(M, Math.min(innerWidth - w - M, cx - w / 2));
    pop.dataset.ptr = 'down'; pop.style.setProperty('--ptr', Math.round(Math.max(14, Math.min(w - 14, cx - x))) + 'px');
    pop.style.transformOrigin = `${Math.round(cx - x)}px 100%`;
  }
  pop.style.left = Math.round(x) + 'px'; pop.style.top = Math.round(y) + 'px';
}
const POP_REMOVE = Element.prototype.remove;
/** #63 / #69: pop.remove() fades it out (--dur-2) and then takes it off the page; a second close while fading does
 *  nothing, and nothing can be clicked on it while it fades. */
function fadeOnClose(pop) {
  pop.remove = () => {
    if (pop.classList.contains('closing') || !pop.isConnected) return; pop.classList.add('closing');
    const a = shrinkOut(pop); (a ? a.finished : Promise.resolve()).then(() => POP_REMOVE.call(pop), () => POP_REMOVE.call(pop));
  };
}
function popover(anchor, content, { instant = false, sheet = false } = {}) { // sheet: on a phone this one is a bottom sheet too, also from a rail
  document.querySelectorAll('.pop').forEach(p => POP_REMOVE.call(p)); // a new popover replaces the old one at once
  const pop = h('div', { class: 'pop float' }, content); document.body.append(pop);
  const r = anchor ? anchor.getBoundingClientRect() : { left: innerWidth / 2, right: innerWidth / 2, top: innerHeight / 2, bottom: innerHeight / 2 };
  const onRail = !!(anchor && anchor.closest && anchor.closest('#tools, .trail'));
  pop._anchor = anchor || null; pop._side = onRail ? 'right' : 'below';
  // #103: on a phone or tablet a menu (···, Arrange, line options…) is a bottom sheet, only as tall as its content
  if ((sheet && matchMedia('(max-width: 480px)').matches) || (!onRail && matchMedia('(max-width: 800px)').matches && pop.querySelector('[role="menu"], .mitem, .addmenu'))) {
    pop.classList.add('sheetpop'); pop._side = 'sheet';
    if (!instant && typeof enter === 'function') enter(pop, { from: 'up', dur: 3 });
  } else if (onRail) {
    pop.classList.add('railpop'); placeRailPop(pop, anchor);
    if (!instant && typeof enter === 'function') { const eo = getComputedStyle(document.documentElement).getPropertyValue('--ease-out').trim() || 'ease-out'; enter(pop, { from: 'scale', dur: 3, ease: eo }); }
  } else {
    placePop(pop, r, pop._side, { alignRight: (r.right - r.left) < 320 && r.left > innerWidth / 2 }); // grows towards the middle of the screen; a wide anchor (a line of text) lines up with its left edge
    if (!instant) growFrom(pop, r); // #69: from the button, or from the pointer for a right-click menu
  }
  fadeOnClose(pop);
  setTimeout(() => { const off = e => { if (!pop.contains(e.target) && !(anchor && anchor.contains(e.target))) { pop.remove(); document.removeEventListener('pointerdown', off, true); } }; document.addEventListener('pointerdown', off, true); });
  return pop;
}

/* --- Style panel (font, size, alignment, opacity, layers, actions) --- */
const FONTS = { hand: 'var(--hand)', sans: 'inherit', mono: "ui-monospace,'Cascadia Code',Consolas,monospace", serif: "Georgia,'Times New Roman',serif" };
// The style popover opens only from the palette button on the card's bar, for that card; it closes when the
// selection changes, on Esc or with its ✕.
let styleRail = false; // #172: opened from the rail, so it stands beside the rail
let styleFor = null, styleFull = false; // #92: compact by default; "More options" shows the old full panel
function syncPaletteBtn() { document.querySelectorAll('.ctb .tbstyle, #cardRail .tbstyle').forEach(b => { const card = b.closest('.card, #cardRail'), on = !!styleFor && !!card && card.dataset.id === styleFor; b.classList.toggle('on', on); b.setAttribute('aria-expanded', String(on)); }); }
function openStyle(id) { styleFor = id || selected; renderStyle(); syncPaletteBtn(); const f = $('#stylePanel .stbody button'); f && f.focus({ preventScroll: true }); }
function closeStyle(backToButton) {
  if (!styleFor) return; const id = styleFor; styleFor = null; styleFull = false; styleRail = false; renderStyle(); syncPaletteBtn();
  if (backToButton) { const b = canvas().querySelector(`.card[data-id="${CSS.escape(id)}"] > .ctb .tbstyle`); b && b.focus({ preventScroll: true }); }
}
function toggleStyle() { if (styleFor && styleFor === selected) closeStyle(); else if (selected) openStyle(selected); }
window.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#stylePanel') && !document.querySelector('.modal-bg, .pop:not(.closing)')) { e.preventDefault(); e.stopImmediatePropagation(); closeStyle(true); } }, true);
const TEXT_COLORS = [['', 'Automatic (follows light / dark)'], ['#1f1d1a', 'Black'], ['#ffffff', 'White'], ['#6b6560', 'Grey'], ['#d93a2b', 'Red'], ['#e8661c', 'Orange'], ['#2f8a4c', 'Green'], ['#2563c9', 'Blue'], ['#7b4bc4', 'Purple']];
function styleCard(el, c) {
  if (c.op != null && c.op < 1) el.style.opacity = c.op;
  if (c.tcolor && /^#[0-9a-f]{6}$/i.test(c.tcolor)) { el.style.setProperty('--tc', c.tcolor); el.classList.add('tcol'); }
  if (!c.font && !c.tsize && !c.align && !c.la && !el._al) return;
  el._al = true; if (c.type === 'note') el.classList.toggle('alr', partAlign(c, 'title') === 'right'); // keeps clear of the “Note” tag
  el.querySelectorAll('textarea, .md, input:not([type=checkbox])').forEach(t => {
    if (c.font) t.style.fontFamily = FONTS[c.font] || '';
    if (c.tsize && c.type !== 'shape') t.style.fontSize = c.tsize + 'px';
    if (c.type === 'note') t.style.textAlign = noteAlignOf(c, t) || ''; else if (c.align) t.style.textAlign = c.align;
  });
}
function renderStyle() {
  renderInsp(); // #114
  let p = $('#stylePanel'); const c = selected && S.cards[selected];
  if (!c || styleFor !== c.id || msel.size) { if (p) p.remove(); return; }
  const upd = (k, v) => { c[k] = v; save(); rerender(c.id); renderStyle(); };
  const btn = (on, title, label, fn, cap) => h('button', { class: 'pbtn' + (on ? ' on' : '') + (cap ? ' capd' : ''), title, 'aria-label': title, 'aria-pressed': on ? 'true' : undefined, onclick: fn }, label, cap ? h('span', { class: 'pcap' }, cap) : null);
  const text = ['note', 'shape', 'todo', 'link'].includes(c.type);
  const sizes = c.type === 'shape' ? [['S', 14], ['M', 16], ['L', 24], ['XL', 36]] : [['S', 13], ['M', 15], ['L', 20], ['XL', 28]];
  const curSize = c.type === 'shape' ? (c.fs || 16) : (c.tsize || 15);
  const sib = () => children(cur).filter(k => k.type !== 'frame').sort((a, b) => (a.z || 0) - (b.z || 0));
  const layer = how => { const l = sib(), i = l.indexOf(c);
    if (how === 'back') return cardToBack(c.id);
    if (how === 'front') c.z = ++maxZ;
    else { const j = i + (how === 'up' ? 1 : -1); if (j < 0 || j >= l.length) return; const o = l[j]; [c.z, o.z] = [o.z || 0, c.z || 0]; if (c.z === o.z) c.z += how === 'up' ? 1 : -1; }
    save(); render(); select(c.id); };
  const body = h('div', { class: 'stbody' },
    text ? h('div', { class: 'sts' }, h('label', {}, 'Font'), h('div', { class: 'strow' },
      btn(c.font === 'hand' || (!c.font && c.sketch), 'Font: Hand-drawn', h('span', { class: 'ff', style: 'font-family:' + FONTS.hand }, 'Aa'), () => upd('font', 'hand')), btn(!c.font && !c.sketch || c.font === 'sans', 'Font: Sans', h('span', { class: 'ff', style: 'font-family:Inter,system-ui,sans-serif' }, 'Aa'), () => upd('font', 'sans')),
      btn(c.font === 'serif', 'Font: Serif', h('span', { class: 'ff', style: 'font-family:' + FONTS.serif }, 'Aa'), () => upd('font', 'serif')), btn(c.font === 'mono', 'Font: Code', h('span', { class: 'ff', style: 'font-family:' + FONTS.mono }, '</>'), () => upd('font', 'mono')))) : null,
    text ? h('div', { class: 'sts' }, h('label', {}, 'Size'), h('div', { class: 'strow' }, ...sizes.map(([t, v]) => btn(curSize === v, 'Text size ' + t, t, () => upd(c.type === 'shape' ? 'fs' : 'tsize', v))))) : null,
    text || c.type === 'image' ? h('div', { class: 'sts' }, h('label', {}, 'Colour'), h('div', { class: 'strow tcrow' },
      ...TEXT_COLORS.map(([v, n]) => h('button', { class: 'tcsw' + ((c.tcolor || '') === v ? ' on' : '') + (v ? '' : ' auto'), title: n, 'aria-label': 'Text colour: ' + n, 'aria-pressed': String((c.tcolor || '') === v), style: v ? `--sw:${v}` : '', onclick: () => { if (v) upd('tcolor', v); else { delete c.tcolor; save(); rerender(c.id); renderStyle(); } } }, v ? '' : 'A')))) : null,
    ...(c.type === 'note' ? alignParts(c, null).map(([name, keys]) => h('div', { class: 'sts' }, h('label', {}, name === 'Whole note' ? 'Align' : 'Align: ' + name.toLowerCase()), h('div', { class: 'strow' },
      ...[['left', 'alignL', 'Left'], ['center', 'alignC', 'Centre'], ['right', 'alignR', 'Right']].map(([v, ic, n]) => btn(alignNow(c, keys) === v, name === 'Whole note' ? n : name + ': ' + n, lic(ic), () => { setAlign(c, keys, v); save(); rerender(c.id); renderStyle(); }))))) : []),
    c.type === 'shape' ? h('div', { class: 'sts' }, h('label', {}, 'Align'), h('div', { class: 'strow' },
      ...[['left', lic('alignL'), 'Left'], ['center', lic('alignC'), 'Centre'], ['right', lic('alignR'), 'Right']].map(([v, t, n]) => btn((c.align || (c.type === 'shape' && c.kind !== 'text' ? 'center' : 'left')) === v, n, t, () => upd('align', v))))) : null,
    !styleFull ? null : h('div', { class: 'sts' }, h('label', {}, 'Opacity ', h('span', { class: 'opv' }, Math.round((c.op ?? 1) * 100) + '%')),
      h('input', { type: 'range', min: 10, max: 100, value: Math.round((c.op ?? 1) * 100), oninput(e) { c.op = e.target.value / 100; const el = canvas().querySelector(`.card[data-id="${c.id}"]`); if (el) el.style.opacity = c.op; e.target.previousElementSibling.querySelector('.opv').textContent = e.target.value + '%'; save(); } })),
    styleFull && c.type !== 'frame' ? h('div', { class: 'sts' }, h('label', {}, 'Layers'), h('div', { class: 'strow' },
      btn(false, 'Send to back', '⤓', () => layer('back'), 'Back'), btn(false, 'Send backward (one step)', '↓', () => layer('down'), 'Down'), btn(false, 'Bring forward (one step)', '↑', () => layer('up'), 'Up'), btn(false, 'Bring to front', '⤒', () => layer('front'), 'Front'))) : null,
    !styleFull ? null : h('div', { class: 'sts' }, h('label', {}, 'Actions'), h('div', { class: 'strow' },
      !['board', 'frame'].includes(c.type) ? btn(false, 'Duplicate (Ctrl+D)', lic('duplicate'), () => duplicateCard(c.id), 'Duplicate') : null,
      btn(false, 'Copy a link to this card', lic('link'), () => copyCardLink(c), 'Copy link'),
      btn(c.locked, c.locked ? 'Unlock — let it move and change again' : 'Lock — stop it moving or changing', c.locked ? lic('lockOn') : lic('lock'), () => upd('locked', !c.locked), c.locked ? 'Unlock' : 'Lock')),
      h('div', { class: 'stdiv' }),
      h('button', { class: 'pbtn sdel', title: 'Delete (Delete key) — you can undo it', onclick: () => trashCard(c.id) }, il('trash', 'Delete'))));
  const fresh = h('div', { id: 'stylePanel', class: 'float' + (styleFull ? '' : ' stcompact') + (p ? ' shown' : ''), role: 'dialog', 'aria-label': 'Text style' }, h('div', { class: 'shead' }, h('b', {}, 'Text style'), h('button', { type: 'button', class: 'stinsp', title: 'Details: open the inspector', 'aria-label': 'Open the inspector', onclick: () => { closeStyle(); openInspector(); } }, lic('eye')), styleFull ? null : h('button', { type: 'button', class: 'stmore', title: 'More options (opacity, layers, actions)', 'aria-label': 'More options', onclick: () => { styleFull = true; renderStyle(); } }, lic('more')),
    h('button', { class: 'sx', title: 'Close (Esc)', 'aria-label': 'Close the style panel', onclick: () => closeStyle(true) }, lic('close'))), body);
  fresh.addEventListener('pointerdown', e => e.stopPropagation());
  p ? p.replaceWith(fresh) : $('main').append(fresh);
  placeStylePanel();
}
/** #92: the style popover hangs from the card's Aa (palette) button: below it, or above when there is no room; inside the view. */
function placeStylePanel() {
  const p = $('#stylePanel'), c = selected && S.cards[selected]; if (!p || !c) return;
  if (matchMedia('(max-width: 800px)').matches) { p.style.left = p.style.top = ''; return; } // a bottom sheet there (CSS; #103: tablets too)
  const el = canvas().querySelector(`.card[data-id="${CSS.escape(c.id)}"]`), m = $('#main').getBoundingClientRect(); if (!el) return;
  const rb = styleRail && document.querySelector('#cardRail .tbstyle'), w = p.offsetWidth, ht = p.offsetHeight, gap = 6;
  if (rb) { const r = $('#tools').getBoundingClientRect(), b = rb.getBoundingClientRect(); p.style.left = Math.round(r.right + 8 - m.left) + 'px'; p.style.top = Math.round(Math.max(12, Math.min(m.height - ht - 12, b.top - m.top))) + 'px'; return; }
  const a = (el.querySelector(':scope > .ctb .tbstyle') || el).getBoundingClientRect();
  let x = a.left - m.left; x = Math.max(12, Math.min(m.width - w - 12, x));
  let y = a.bottom + gap - m.top; if (y + ht > m.height - 12) y = a.top - gap - ht - m.top; y = Math.max(12, y);
  p.style.left = Math.round(x) + 'px'; p.style.top = Math.round(y) + 'px';
}
// #92: a click outside the popover (and not on its Aa button) closes it
document.addEventListener('pointerdown', e => { const p = $('#stylePanel'); if (p && !p.contains(e.target) && !e.target.closest('.ctb .tbstyle, #cardRail .tbstyle')) closeStyle(); }, true);
function duplicateCard(id) { return duplicateCards([id]); }
/**
 * Copies of these cards (offset by dx, dy), with fresh ids; lines between copied cards are copied too, lines to
 * other cards are not. Boards are skipped (a board holds a whole tree). Locked cards come out unlocked.
 * One undo step. The copies become the selection. Returns the new ids in the same order.
 */
function duplicateCards(ids, { dx = 24, dy = 24, quiet = false } = {}) {
  const src = ids.map(id => S.cards[id]).filter(c => c && c.type !== 'board');
  if (!src.length) { if (!quiet) toast('Boards can’t be duplicated this way — use Move or a template.'); return []; }
  checkpoint();
  const map = new Map(), now = Date.now();
  for (const c of src) {
    const n = JSON.parse(JSON.stringify(c)); n.id = uid(); n.x = Math.max(0, (c.x || 0) + dx); n.y = Math.max(0, (c.y || 0) + dy);
    n.z = c.type === 'frame' ? c.z : ++maxZ; n.created = now; delete n.locked; delete n.trashed;
    if (c.type === 'frame' && c.kind !== 'group') n.order = Math.max(0, ...framesOf(cur).map(f => f.order || 0)) + 1;
    S.cards[n.id] = n; map.set(c.id, n.id);
  }
  for (const k of Object.values(S.conns)) if (map.has(k.from) && map.has(k.to)) { const n = JSON.parse(JSON.stringify(k)); n.id = uid(); n.from = map.get(k.from); n.to = map.get(k.to); S.conns[n.id] = n; }
  save(); render();
  const out = [...map.values()]; popIn(out); // #68 (none above 40)
  if (out.length === 1) { setMsel([]); select(out[0]); } else { select(null); setMsel(out); }
  if (src.length < ids.length && !quiet) toast('Boards were left out of the copy.');
  return out;
}
function copyCardLink(c) {
  const url = location.href.split('#')[0] + '#b=' + c.board + '&c=' + c.id;
  (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast('Link copied — it opens this card in your Ideaspace on this device.'), () => ask('Copy this link', '', url));
}

/* --- Find on this board (Ctrl+F) --- */
function openFind() {
  let bar = $('#findbar'); if (bar) return bar.querySelector('input').select();
  const inp = h('input', { placeholder: 'Find on this board…' }), cnt = h('span', { class: 'fcnt' }); let hits = [], i = 0;
  const clear = () => canvas().querySelectorAll('.hit, .hitnow').forEach(e => e.classList.remove('hit', 'hitnow'));
  const show = () => {
    cnt.textContent = hits.length ? `${i + 1} of ${hits.length}` : inp.value.trim() ? 'No match' : '';
    canvas().querySelectorAll('.hitnow').forEach(e => e.classList.remove('hitnow')); if (!hits.length) return;
    const el = ensureCardEl(hits[i]); if (el) el.classList.add('hitnow'); goToRect(rectOf(hits[i]), 280, 1);
  };
  const run = () => { clear(); const q = inp.value.trim().toLowerCase();
    hits = q ? children(cur).filter(c => c.type !== 'draw' && (label(c) + ' ' + cardText(c)).toLowerCase().includes(q)).sort((a, b) => Math.round(a.y / 60) - Math.round(b.y / 60) || a.x - b.x).map(c => c.id) : [];
    hits.forEach(id => { const el = canvas().querySelector(`.card[data-id="${id}"]`); if (el) el.classList.add('hit'); }); i = 0; show(); };
  const step = d => { if (hits.length) { i = (i + d + hits.length) % hits.length; show(); } };
  const close = () => { bar.remove(); clear(); };
  inp.addEventListener('input', run);
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); step(e.shiftKey ? -1 : 1); } else if (e.key === 'Escape') close(); });
  bar = h('div', { id: 'findbar', class: 'float' }, h('span', {}, lic('search')), inp, cnt, h('button', { class: 'fbtn', title: 'Previous (Shift+Enter)', onclick: () => step(-1) }, lic('chevU')), h('button', { class: 'fbtn', title: 'Next (Enter)', onclick: () => step(1) }, lic('chevD')), h('button', { class: 'fbtn', title: 'Close (Esc)', onclick: close }, lic('close')));
  $('main').append(bar); inp.focus();
}

/* --- Command palette (Ctrl+K) --- */
function openPalette() {
  if ($('#palette')) return;
  const tool = t => () => { const p = viewCenter(); addCard(t, p.x, p.y, {}, { centre: true }); };
  const cmds = [
    ['note', 'New note', tool('note'), 'N'], ['todo', 'New to-do list', tool('todo')], ['link', 'New link', tool('link')], ['board', 'New board', tool('board')], ['image', 'Add an image', tool('image')],
    ['home', 'Start screen', () => openStart()], ['board', 'New board… (choose where to save it)', () => newBoardDialog()], ['folder', 'Open file… (.ideaspace.json)', () => openBoardFile()], ['save', 'Save to a file…', () => saveBoardAs()], ['download', 'Download this board (.ideaspace.json)', () => downloadBoardFile()],
    ...(SLIDES_TOOL ? [['slides', 'New deck (Slides)', () => setTool('slides').then(() => newToolDoc())], ['present', 'Present', () => presentBoard()]]
      : [['slides', 'New slide', () => newSlide()], ['present', 'Present', () => presentBoard()], ['slides', 'Slides panel', () => toggleSlides()]]),
    ['compass', 'Go to Maps', () => setTool('map')], ['compass', 'Go to Outlines', () => setTool('outline')], ['compass', 'Go to Pages', () => setTool('page')], ['compass', 'Go to Slides', () => setTool('slides')],
    ['page', 'Make a Page from this board', () => pageFromBoard()], ['map', 'Make a Map from this board', () => mapFromBoard()], ['list', 'Make an Outline from this board', () => outlineFromBoard()],
    ['sparkle', 'Paste text to draft… (outline, page, map or board)', () => openDraft()], ['sparkle', 'Copy for AI… (the selected cards, or this board)', () => copyForAI()],
    ['download', 'Export (PDF, PNG, Word, Markdown…)', openExport], ['share', 'Share this board as a link', shareBoard], ['history', 'Version history', openHistory],
    ['group', 'Group the selection', groupSelection, 'Ctrl+G'], ['tree', 'Arrange the mind map (both sides)', () => arrangeSelected('both')], ['arrowR', 'Arrange as a tree, to the right', () => arrangeSelected('right')], ['arrowD', 'Arrange as a tree, downwards', () => arrangeSelected('down')],
    ['moon', 'Dark mode on / off', () => themeSwitch()], ['palette', 'Canvas background', () => { const b = document.querySelector('.toolmode .trail [data-tool=background]'); if (b) b.click(); else openBgPicker($('#bgTool')); }], ['minimap', 'Minimap on / off', () => toggleMinimap()],
    ['brush', 'Style the selected card', () => { if (selected) openStyle(selected); else toast('Select a card first, then press its palette button.'); }],
    ['fit', 'Zoom to fit', zoomFit, 'Z E'], ['fit', 'Zoom to selection', zoomSelection, 'Z S'], ['fit', 'Zoom to 100%', () => glideZoom(1), 'Z R'], ['undo', 'Undo', undo, 'Ctrl+Z'], ['boards', 'All boards', () => { if (!boardsOn) setTool('board').then(() => openBoards()); }], ['sparkle', 'Templates', () => $('#tplTool').click()], ['settings', 'Settings', openSettings], ['help', 'How to use (the 1-minute tour)', () => startTour()], ['tip', 'Tips: how Ideaspace works', openHowTo], ['external', 'My projects on GitHub', openRepos], ['keyboard', 'Keyboard shortcuts', () => openShortcuts(), '?'], ['focus', 'Focus mode (hide the bars)', () => setFocusMode(true), 'Ctrl+.'], ['star', 'Pin or unpin this on Home', () => pinHere()], ['⌂', 'Home: pinned and recent', () => openStart()],
    ['search', 'Find on this board', () => openFind(), 'Ctrl+F'], ['redo', 'Redo', redo, 'Ctrl+Y'], ['search', 'Search everything', () => $('#q').focus()],
  ];
  // #83: one list in three groups — Commands, Go to (boards, spaces, maps, outlines, pages, decks), Cards (what you
  // wrote) — with a small fuzzy match, recent picks first when the box is empty, and rows that are kept and reused
  // (only the highlight moves), so nothing flickers. Decision 007.
  const items = [];
  cmds.forEach(c => items.push({ key: 'cmd:' + c[1], group: 'Commands', icon: c[0], text: c[1], hay: c[1], run: c[2], kbd: c[3] }));
  S.spaces.forEach(sp => {
    items.push({ key: 'b:' + sp.id, group: 'Go to', icon: 'board', text: sp.name, sub: 'Space', hay: 'space board ' + sp.name, run: () => openBoard(sp.id) });
    boardTree(null, sp.id).forEach(bd => items.push({ key: 'b:' + bd.id, group: 'Go to', icon: 'folder', text: bd.title, sub: 'Board · ' + sp.name, hay: 'board ' + bd.title + ' ' + sp.name, run: () => openBoard(bd.id) }));
  });
  const addDocs = () => {
    const d = typeof TS !== 'undefined' && TS.docs; if (!d || items.some(x => x.doc)) return false;
    [['maps', 'map', 'Map'], ['outlines', 'outline', 'Outline'], ['pages', 'page', 'Page'], ['decks', 'slides', 'Deck']].forEach(([k, tool, name]) => (d[k] || []).forEach(doc => {
      const t = doc.title || 'Untitled ' + name.toLowerCase();
      items.push({ key: 'd:' + tool + ':' + doc.id, doc: true, group: 'Go to', icon: TS_LIC[tool], text: t, sub: name, hay: name + ' ' + (tool === 'slides' ? 'slides ' : '') + t, run: () => openToolHit(tool, doc.id, null) });
    }));
    return true;
  };
  addDocs(); if (typeof toolSearchLoad === 'function') { TS.at = 0; toolSearchLoad(); if (TS.loading) TS.loading.then(() => { if (addDocs() && bg.isConnected) draw(); }); }
  const RK = 'ideaspace.paletteRecent', recent = () => { try { return JSON.parse(localStorage.getItem(RK)) || []; } catch { return []; } };
  const remember = key => { try { localStorage.setItem(RK, JSON.stringify([key, ...recent().filter(k => k !== key)].slice(0, 5))); } catch {} };
  /** How well the typed words match: each word must match one word of the item (start 3, inside 2, letters in order 1). */
  const score = (words, hay, loose = true) => {
    const ws = hay.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean); let total = 0;
    for (const w of words) {
      let best = 0;
      for (const x of ws) {
        if (x.startsWith(w)) { best = 3; break; }
        if (best < 2 && x.includes(w)) best = 2;
        else if (loose && best < 1 && w.length > 1 && x[0] === w[0]) { let j = 0; for (const ch of x) if (ch === w[j]) j++; if (j === w.length) best = 1; }
      }
      if (!best) return 0; total += best;
    }
    return total;
  };
  const cardItems = words => {
    const out = [];
    for (const c of Object.values(S.cards)) {
      if (c.trashed || c.type === 'board' || c.kind === 'group' || !alive(c)) continue;
      const t = (cardText(c) || '').replace(/\s+/g, ' ').trim(); if (!t) continue;
      const sc = score(words, t, false); if (!sc) continue;
      out.push({ key: 'c:' + c.id, group: 'Cards', icon: LIC_OF[c.type] || 'card', text: t.length > 70 ? t.slice(0, 70) + '…' : t, sub: boardTitle(c.board), sc, run: () => goToCard(c) });
      if (out.length > 200) break;
    }
    return out.sort((a, b) => b.sc - a.sc).slice(0, 8);
  };
  const inp = h('input', { placeholder: 'Type a command, a board, or words from a card…', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'plist', 'aria-autocomplete': 'list', 'aria-label': 'Command palette' });
  const list = h('div', { class: 'plist', id: 'plist', role: 'listbox' }); let shown = [], at = 0;
  const rows = new Map(), heads = new Map(), none = h('div', { class: 'pnone' }, 'Nothing found');
  const rowOf = it => {
    let r = rows.get(it.key);
    if (!r) {
      const i = rows.size;
      r = h('button', { class: 'pitem2', type: 'button', role: 'option', id: 'popt' + i, tabindex: '-1' }, h('span', { class: 'pi', 'aria-hidden': 'true' }, iconOf(it.icon)), h('span', { class: 'ptx' }, h('span', {}, it.text), it.sub ? h('small', {}, it.sub) : null), it.kbd ? h('kbd', {}, it.kbd) : null);
      r.addEventListener('mousemove', () => { const n = shown.indexOf(r._it); if (n >= 0 && n !== at) { at = n; mark(); } });
      r.addEventListener('click', () => run(shown.indexOf(r._it)));
      rows.set(it.key, r);
    }
    r._it = it; return r;
  };
  const headOf = g => heads.get(g) || (heads.set(g, h('div', { class: 'pgroup', role: 'presentation' }, g)), heads.get(g));
  const mark = () => {
    shown.forEach((it, i) => { const r = rows.get(it.key); r.classList.toggle('on', i === at); r.setAttribute('aria-selected', String(i === at)); });
    const on = shown[at] && rows.get(shown[at].key); if (on) { inp.setAttribute('aria-activedescendant', on.id); on.scrollIntoView({ block: 'nearest' }); } else inp.removeAttribute('aria-activedescendant');
  };
  const draw = () => {
    const words = inp.value.toLowerCase().split(/\s+/).filter(Boolean); let groups;
    if (!words.length) {
      const byKey = new Map(items.map(x => [x.key, x])), rec = recent().map(k => byKey.get(k)).filter(Boolean).map(x => Object.assign({}, x, { group: 'Recent', key: 'r:' + x.key }));
      groups = [['Recent', rec], ['Commands', items.filter(x => x.group === 'Commands')]];
    } else {
      const sc = x => (x.sc = score(words, x.hay)), pick = g => items.filter(x => x.group === g && sc(x)).sort((a, b) => b.sc - a.sc);
      groups = [['Commands', pick('Commands').slice(0, 8)], ['Go to', pick('Go to').slice(0, 10)], ['Cards', cardItems(words)]];
    }
    shown = []; const nodes = [];
    groups.forEach(([g, list_]) => { if (!list_.length) return; nodes.push(headOf(g)); list_.forEach(it => { shown.push(it); nodes.push(rowOf(it)); }); });
    at = Math.min(at, Math.max(0, shown.length - 1));
    list.replaceChildren(...(nodes.length ? nodes : [none])); mark();
  };
  const close = () => bg.remove();
  const run = i => { const it = shown[i]; if (!it) return; remember(it.key.replace(/^r:/, '')); close(); setTimeout(it.run, 10); };
  inp.addEventListener('input', () => { at = 0; draw(); });
  inp.addEventListener('keydown', e => { e.stopPropagation();
    if (e.key === 'ArrowDown') { e.preventDefault(); at = Math.min(shown.length - 1, at + 1); mark(); } else if (e.key === 'ArrowUp') { e.preventDefault(); at = Math.max(0, at - 1); mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(at); } else if (e.key === 'Escape') close(); });
  const box = h('div', { class: 'palette' }, h('div', { class: 'pin' }, '⌘', inp), list, h('div', { class: 'phint' }, ...il('arrowU', '↓ to choose · Enter to run · Esc to close')));
  const bg = h('div', { class: 'modal-bg', id: 'palette', onpointerdown: e => { if (e.target === bg) close(); } }, box);
  document.body.append(bg); draw(); inp.focus();
  // #69's dialog motion (chrome.js) plays its entrance: it watches for every .modal-bg, this one included
}

/* --- Tags: write #idea, #todo… in a card, then filter the board by tag --- */
let tagFilter = null;
const tagsOf = c => [...new Set((cardText(c).match(/(?:^|\s)#[\p{L}\p{N}_-]{1,30}/gu) || []).map(t => t.trim().slice(1).toLowerCase()))];
function applyTagFilter() {
  if (tagFilter && !children(cur).some(c => tagsOf(c).includes(tagFilter))) tagFilter = null;
  canvas().querySelectorAll('.card').forEach(el => { const c = S.cards[el.dataset.id]; el.classList.toggle('dim', !!tagFilter && !!c && c.type !== 'frame' && !tagsOf(c).includes(tagFilter)); });
  const b = $('#tagBtn'); if (b) { b.classList.toggle('on', !!tagFilter); b.querySelector('.t').textContent = tagFilter ? '#' + tagFilter : 'Tags'; }
}
function openTags(anchor) {
  const counts = {}; children(cur).forEach(c => tagsOf(c).forEach(t => counts[t] = (counts[t] || 0) + 1));
  const tags = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (!tags.length) return toast('No tags yet — write #idea, #todo, #later… in a note, then filter the board by them here.');
  const pop = popover(anchor, h('div', { class: 'tagpick' }, h('b', {}, 'Show only cards tagged'),
    h('div', { class: 'tagrow' }, ...tags.map(([t, n]) => h('button', { class: 'tag' + (tagFilter === t ? ' on' : ''), onclick: () => { tagFilter = tagFilter === t ? null : t; applyTagFilter(); pop.remove(); } }, '#' + t, h('small', {}, n)))),
    tagFilter ? h('button', { class: 'pbtn', style: 'margin-top:8px', onclick: () => { tagFilter = null; applyTagFilter(); pop.remove(); } }, 'Show everything') : null));
}

/* --- Arrange: tidy connected ideas into a mind map or a tree --- */
function arrangeSelected(mode) {
  const id = selected || [...msel][0] || (() => { const ids = new Set(children(cur).map(c => c.id)); const k = Object.values(S.conns).find(k => ids.has(k.from) && ids.has(k.to)); return k && k.from; })();
  if (!id) return toast('Connect some ideas first, then Arrange tidies them.');
  arrangeMap(id, mode);
}
function arrangeMap(startId, mode = 'both') {
  checkpoint();
  const ids = new Set(children(cur).filter(c => !['frame', 'draw'].includes(c.type)).map(c => c.id)), nb = {};
  ids.forEach(id => nb[id] = []);
  Object.values(S.conns).forEach(k => { if (ids.has(k.from) && ids.has(k.to)) { nb[k.from].push(k.to); nb[k.to].push(k.from); } });
  if (!nb[startId]) return;
  const comp = new Set([startId]), st = [startId]; while (st.length) { const x = st.pop(); nb[x].forEach(n => { if (!comp.has(n)) { comp.add(n); st.push(n); } }); }
  if (comp.size < 2) return toast('Connect some ideas first (drag a ⊕), then Arrange tidies them into a map.');
  const outs = {}, ins = {}; comp.forEach(id => { outs[id] = 0; ins[id] = 0; });
  Object.values(S.conns).forEach(k => { if (comp.has(k.from) && comp.has(k.to)) { outs[k.from]++; if (k.head !== 'none') ins[k.to]++; } });
  const root = [...comp].sort((a, b) => ins[a] - ins[b] || outs[b] - outs[a] || nb[b].length - nb[a].length)[0];
  const kids = {}, seen = new Set([root]), q = [root];
  while (q.length) { const x = q.shift(); kids[x] = nb[x].filter(n => !seen.has(n)); kids[x].forEach(n => { seen.add(n); q.push(n); }); }
  const R = id => rectOf(id) || { w: S.cards[id].w || 200, h: 60 }, down = mode === 'down';
  Object.keys(kids).forEach(id => kids[id].sort((a, b) => down ? S.cards[a].x - S.cards[b].x : S.cards[a].y - S.cards[b].y));
  const GAP = down ? 40 : 22, STEP = down ? 70 : 90, cross = id => down ? R(id).w : R(id).h, span = {};
  const measure = id => { const ch = kids[id]; const s = ch.reduce((t, k) => t + measure(k), 0) + GAP * Math.max(0, ch.length - 1); return span[id] = Math.max(cross(id), s); };
  const place = (id, main, top, dir) => {
    const c = S.cards[id], r = R(id), ch = kids[id], chSpan = ch.reduce((t, k) => t + span[k], 0) + GAP * Math.max(0, ch.length - 1);
    if (down) { c.x = Math.round(top + span[id] / 2 - r.w / 2); c.y = Math.round(main); } else { c.y = Math.round(top + span[id] / 2 - r.h / 2); c.x = Math.round(dir > 0 ? main : main - r.w); }
    let t = top + (span[id] - chSpan) / 2;
    ch.forEach(k => { place(k, down ? c.y + r.h + STEP : dir > 0 ? c.x + r.w + STEP : c.x - STEP, t, dir); t += span[k] + GAP; });
  };
  const rc = S.cards[root], rr = R(root), cx = rc.x + rr.w / 2, cy = rc.y + rr.h / 2;
  if (mode === 'both') {
    const ch = kids[root]; let left = ch.filter(k => S.cards[k].x + R(k).w / 2 < cx), right = ch.filter(k => !left.includes(k));
    if (!left.length || !right.length) { const all = left.concat(right); right = all.filter((_, i) => i % 2 === 0); left = all.filter((_, i) => i % 2 === 1); }
    [[right, 1], [left, -1]].forEach(([side, dir]) => {
      side.forEach(measure); const total = side.reduce((t, k) => t + span[k], 0) + GAP * Math.max(0, side.length - 1); let t = cy - total / 2;
      side.forEach(k => { place(k, dir > 0 ? rc.x + rr.w + STEP : rc.x - STEP, t, dir); t += span[k] + GAP; });
    });
  } else {
    measure(root); place(root, down ? rc.y : rc.x, (down ? cx : cy) - span[root] / 2, 1);
    if (down) { const dx = cx - (rc.x + rr.w / 2); comp.forEach(id => S.cards[id].x += Math.round(dx)); } else { const dy = cy - (rc.y + rr.h / 2); comp.forEach(id => S.cards[id].y += Math.round(dy)); }
  }
  const minX = Math.min(...[...comp].map(id => S.cards[id].x)), minY = Math.min(...[...comp].map(id => S.cards[id].y));
  if (minX < 20 || minY < 20) comp.forEach(id => { S.cards[id].x += Math.max(0, 20 - minX); S.cards[id].y += Math.max(0, 20 - minY); });
  Object.values(S.conns).forEach(k => { if (comp.has(k.from) && comp.has(k.to)) delete k.bend; });
  save(); render(); select(root);
  const rs = [...comp].map(rectOf).filter(Boolean); goToRect({ x: Math.min(...rs.map(r => r.x)), y: Math.min(...rs.map(r => r.y)), w: Math.max(...rs.map(r => r.x + r.w)) - Math.min(...rs.map(r => r.x)), h: Math.max(...rs.map(r => r.y + r.h)) - Math.min(...rs.map(r => r.y)) }, 60, 1);
  toast(`Arranged ${comp.size} ideas`, 'Undo', () => undo());
}

/* --- Minimap --- */
let mmOn = localStorage.getItem('ideaspace.minimap') !== '0', mmBound = false, mmRaf = 0;
function toggleMinimap(on = !mmOn) { mmOn = on; try { localStorage.setItem('ideaspace.minimap', on ? '1' : '0'); } catch {} const b = $('#mmBtn'); b && b.classList.toggle('on', on); drawMinimap(); }
/* #128: the cards are drawn into a picture that is kept (MM). Moving around the board only copies that picture and draws the
   view box on it (mmView). drawMinimap() reads every card again: it is called for each change (sizeCanvas, theme,
   background), by the watchers below, and once more when the board has rested, so the picture can't stay out of date. */
const MM_REST = 150;
/* #50: the grip on its top left corner sizes it. mmWish: the size you chose (kept on this device); mmW, mmH: the size it
   has now, the wish held inside the limits (mmPlace: when the board's room changes, never while it only scrolls). */
const MM_SIZE = { w: 200, h: 130, minW: 140, minH: 90, maxW: 420, maxH: 280, key: 'ideaspace.minimapSize' };
let mmW = MM_SIZE.w, mmH = MM_SIZE.h, mmWish = mmStored();
function mmStored() {
  let m = null; try { m = /^(\d{2,4})x(\d{2,4})$/.exec(localStorage.getItem(MM_SIZE.key) || ''); } catch {}
  return m ? { w: Math.max(MM_SIZE.minW, Math.min(MM_SIZE.maxW, +m[1])), h: Math.max(MM_SIZE.minH, Math.min(MM_SIZE.maxH, +m[2])) } : { w: MM_SIZE.w, h: MM_SIZE.h };
}
/** The wish held inside the limits: 40% of the board each way, and beside the spaces bar; up: no room there for even the normal size (the side peek is open), so it goes above that bar. */
function mmFit({ w, h }) {
  const v = $('#wrap').getBoundingClientRect(), bar = $('#bottombar').getBoundingClientRect(), L = MM_SIZE;
  const roomW = Math.floor(v.width * .4) - 2, roomH = Math.floor(v.height * .4) - 2, beside = bar.width ? Math.floor(v.right - 16 - bar.right - 12) - 2 : L.maxW; // 2: its border
  const up = beside < L.w, maxW = Math.min(L.maxW, roomW, up ? L.maxW : beside), maxH = Math.min(L.maxH, roomH);
  return { w: Math.max(40, Math.min(maxW, Math.max(L.minW, Math.round(w)))), h: Math.max(40, Math.min(maxH, Math.max(L.minH, Math.round(h)))), up };
}
function mmPlace() {
  const m = $('#minimap'), g = $('#mmGrip'); if (!m || !g || !$('#wrap').clientWidth) return;
  const s = mmFit(mmWish); if (s.w === mmW && s.h === mmH && g._up === s.up) return;
  mmW = s.w; mmH = s.h; g._up = s.up;
  for (const e of [m, g]) { e.style.setProperty('--mm-w', mmW + 'px'); e.style.setProperty('--mm-h', mmH + 'px'); e.style.setProperty('--mm-b', s.up ? '64px' : '16px'); } // on these two only: on #main every card would be styled again
  g.setAttribute('aria-label', `Minimap size, now ${mmW} by ${mmH}. Arrow keys change it, Enter sets the normal size`);
  if (MM && mmOn && mmShown && !mmRaf) mmView();
}
function mmResize(w, h, keep = true) { // keep: remember it (a drag does so once, at its end)
  mmWish = mmFit({ w, h }); mmPlace();
  if (keep) try { localStorage.setItem(MM_SIZE.key, mmWish.w + 'x' + mmWish.h); } catch {}
}
function mmReset() { mmWish = { w: MM_SIZE.w, h: MM_SIZE.h }; mmPlace(); try { localStorage.removeItem(MM_SIZE.key); } catch {} }
function mmGrip() {
  const g = h('button', { id: 'mmGrip', type: 'button', title: 'Drag to resize the minimap, double-click for the normal size' });
  g.addEventListener('pointerdown', e => {
    if (e.button) return; g.setPointerCapture(e.pointerId);
    const x = e.clientX, y = e.clientY, w = mmW, ht = mmH; let moved = false;
    const mv = ev => { if (!moved && Math.hypot(ev.clientX - x, ev.clientY - y) < 3) return; moved = true; mmResize(w + x - ev.clientX, ht + y - ev.clientY, false); };
    const up = () => { ['pointermove', 'pointerup', 'pointercancel'].forEach((k, i) => g.removeEventListener(k, i ? up : mv)); if (moved) mmResize(mmW, mmH); };
    ['pointermove', 'pointerup', 'pointercancel'].forEach((k, i) => g.addEventListener(k, i ? up : mv));
  });
  g.addEventListener('dblclick', mmReset);
  g.addEventListener('click', e => { if (!e.detail) mmReset(); }); // Enter or Space
  g.addEventListener('keydown', e => {
    const d = { ArrowLeft: [16, 0], ArrowRight: [-16, 0], ArrowUp: [0, 16], ArrowDown: [0, -16] }[e.key];
    if (d) { e.preventDefault(); e.stopPropagation(); mmResize(mmW + d[0], mmH + d[1]); } else if (e.key === 'Enter') e.stopPropagation(); // not "type in the selected card"
  });
  return g;
}
let MM = null, mmT = 0, mmMoved = false, mmShown = true; // mmMoved: a card moved on the page since the last drawing; mmShown: not hidden by a tool, a small screen…
function drawMinimap() {
  mmRaf = 0;
  let m = $('#minimap');
  if (!mmOn || !S) { if (m) m.hidden = true; return; }
  const wrap = $('#wrap');
  if (!m) {
    m = h('canvas', { id: 'minimap', title: 'Click or drag to move around the board' }); $('main').append(m, mmGrip());
    const goto = e => { const t = m._t; if (!t) return; const r = m.getBoundingClientRect(); const x = (e.clientX - r.left - t.ox) / t.k + t.ux, y = (e.clientY - r.top - t.oy) / t.k + t.uy; camTo(x * zoom - wrap.clientWidth / 2, y * zoom - wrap.clientHeight / 2, wrap); };
    m.addEventListener('pointerdown', e => { e.preventDefault(); const at = { clientX: e.clientX, clientY: e.clientY }; setTimeout(() => glideView(() => goto(at)), 0); const mv = ev => { if (camGlide) camGlide.stop(true); goto(ev); }, up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); });
  }
  m.hidden = false;
  if (!mmBound) { mmBound = true; mmPlace(); mmWatch(wrap, m); }
  mmMoved = false;
  const bg = canvasBgOf(cur), dark = bg.set ? bg.ink === 'dark' : document.body.classList.contains('dark'), rects = boardRects(), cards = [];
  rects.forEach(({ id, r }) => { const c = S.cards[id]; if (!c) return;
    if (c.type === 'frame') cards.push({ r, line: c.kind === 'group' ? (c.color || '#9db8e0') : dark ? '#666' : '#bdb5aa' });
    else cards.push({ r, fill: c.type === 'note' ? (NOTE_COLORS[c.color] || '#ffffff') : c.type === 'board' ? (c.color || '#c9a678') : dark ? '#55555a' : '#d9d3cb' }); });
  MM = { m, board: cur, cards, bounds: contentBounds(rects), fill: bg.set ? bg.colour : null, pic: MM ? MM.pic : document.createElement('canvas'), at: '', // at: the place the picture was drawn for; '' = draw it
    ink: !bg.set && getComputedStyle(document.body).getPropertyValue('--ink').trim() || (dark ? '#F3ECDF' : '#14110F') }; // the view box is ink, not the accent (#58)
  mmView();
}
/** The view box on the kept picture. The cards are drawn again (from memory) only when the picture's place or scale changed: past the last card, the map grows to hold the view. */
function mmView() {
  const { m, bounds, pic } = MM, wrap = $('#wrap'), dpr = devicePixelRatio || 1;
  const at0 = camXY(wrap), v = { x: at0.x / zoom, y: at0.y / zoom, w: wrap.clientWidth / zoom, h: wrap.clientHeight / zoom };
  const b = bounds || v, ux = Math.min(b.x, v.x), uy = Math.min(b.y, v.y), uw = Math.max(b.x + b.w, v.x + v.w) - ux, uh = Math.max(b.y + b.h, v.y + v.h) - uy;
  const k = Math.min((mmW - 12) / uw, (mmH - 12) / uh), ox = (mmW - uw * k) / 2, oy = (mmH - uh * k) / 2; m._t = { k, ox, oy, ux, uy };
  const pw = Math.floor(mmW * dpr), ph = Math.floor(mmH * dpr); [m, pic].forEach(c => { if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; MM.at = ''; } }); // the browser's own zoom, or another screen
  const at = [k, ox, oy, ux, uy].join(); if (at !== MM.at) { MM.at = at; mmCards(pic.getContext('2d'), dpr); }
  const g = m.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pw, ph); g.drawImage(pic, 0, 0);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.strokeStyle = MM.ink; g.lineWidth = 1.5; g.strokeRect(ox + (v.x - ux) * k, oy + (v.y - uy) * k, v.w * k, v.h * k);
}
function mmCards(g, dpr) {
  const { k, ox, oy, ux, uy } = MM.m._t; let last = null;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, mmW, mmH);
  if (MM.fill) { g.fillStyle = MM.fill; g.fillRect(0, 0, mmW, mmH); } // #122: the board's own colour, with marks that show on it
  g.lineWidth = 1;
  for (const { r, line, fill } of MM.cards) {
    const x = ox + (r.x - ux) * k, y = oy + (r.y - uy) * k, w = Math.max(2, r.w * k), hh = Math.max(2, r.h * k);
    if (line) { g.strokeStyle = line; g.strokeRect(x, y, w, hh); continue; }
    if (fill !== last) g.fillStyle = last = fill;
    g.fillRect(x, y, w, hh);
  }
}
function mmScroll() { // runs in the scroll event itself: nothing on the page has changed yet in this frame, so reading the scroll place is free
  if (!mmOn || !mmShown || !S || mmRaf) return; // mmRaf: a full drawing is already on its way
  if (!MM || MM.board !== cur || mmMoved) drawMinimap(); else mmView(); // mmMoved: a card is being dragged at the edge
  mmLater(true);
}
/** Read the cards again once the board has rested (moving: the board moved now, so the wait starts again). Never in the middle of a glide, a drag or a wheel zoom. */
function mmLater(moving) {
  if (mmT && !moving) return;
  clearTimeout(mmT); mmT = setTimeout(() => { mmT = 0; if (camGlide || wheelZ || pressing) return mmLater(); if (mmOn && mmShown && S) drawMinimap(); }, MM_REST);
}
function mmWatch(wrap, m) {
  wrap.addEventListener('scroll', () => mmScroll(), { passive: true });
  const cv = canvas(); // changes that don't size the canvas again: a card's colour, a card growing while you type, a card added or removed on its own
  const isCard = n => n.nodeType === 1 && n.classList.contains('card'); // not the lines or the other people's pointers
  new MutationObserver(list => { if (list.some(r => [...r.addedNodes, ...r.removedNodes].some(isCard))) mmLater(); }).observe(cv, { childList: true });
  new MutationObserver(list => {
    if (pressing && list.some(r => isCard(r.target))) mmMoved = true;
    if (mmMoved || list.some(r => r.target.closest('.card'))) mmLater();
  }).observe(cv, { subtree: true, attributes: true, attributeFilter: ['style'] });
  if (window.ResizeObserver) {
    new ResizeObserver(() => { const on = m.getClientRects().length > 0, back = on && !mmShown; mmShown = on; if (back && mmOn && S) drawMinimap(); }).observe(m);
    new ResizeObserver(() => { mmPlace(); mmScroll(); }).observe(wrap); // the window or the side panel: the view box is another size, and so may the minimap be (#50)
    new ResizeObserver(() => mmPlace()).observe($('#bottombar')); // more spaces: the bar needs more room
  }
}

/* --- Markdown in notes (shown when the note isn't being edited) --- */
const MD_SEP = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/; // #162: the |---|---| line under a table's first row
const mdSep = l => l != null && l.includes('|') && l.includes('-') && MD_SEP.test(l);
const mdRow = l => l != null && l.includes('|') && !!l.trim();
const hasMd = t => /(^|\n)\s*(#{1,6} |[-*•] |\d+[.)] |\[[ xX]\] |> |```|(-{3,}|\*{3,}|_{3,})\s*(\n|$))|\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\(https?:/.test(t || '') || (/\|/.test(t || '') && String(t).split('\n').some((l, i, L) => i && mdSep(l) && mdRow(L[i - 1])));
/** A table row's cells: a | written \| or inside `code` belongs to the text. */
function mdCells(l) {
  const out = ['']; let code = false; l = l.trim().replace(/^\|/, '');
  for (let i = 0; i < l.length; i++) { const ch = l[i];
    if (ch === '\\' && l[i + 1] === '|') { out[out.length - 1] += '|'; i++; continue; }
    if (ch === '`') code = !code && l.indexOf('`', i + 1) > 0;
    if (ch === '|' && !code) out.push(''); else out[out.length - 1] += ch; }
  if (out.length > 1 && !out[out.length - 1].trim()) out.pop();
  return out.map(c => c.trim());
}
/** How many columns the widest table in a text has (0: no table). */
const mdCols = t => { const L = String(t || '').split('\n'); return L.reduce((n, l, i) => mdSep(l) && mdRow(L[i - 1]) ? Math.max(n, mdCells(L[i - 1]).length) : n, 0); };
function mdInline(s) {
  const kept = [], keep = x => '\u0001' + (kept.push(x) - 1) + '\u0002'; // code and links are finished: nothing below may change them
  const link = (u, a) => `<a href="${u}" target="_blank" rel="noopener">${a}</a>`;
  let r = esc(String(s).replace(/[\u0001\u0002]/g, '')).replace(/`([^`]+)`/g, (m, a) => keep(`<code>${a}</code>`))
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (m, a, u) => keep(link(u, '').slice(0, -4)) + a + keep('</a>')) // its words can still be bold
    .replace(/(^|\s|(?:^|[^\]])\()(https?:\/\/(?:(?!&lt;|&gt;|&quot;|&#39;)[^\s<\u0001])+)/g, (m, a, u) => { const end = (u.match(/[.,;:!?)]+$/) || [''])[0]; if (end) u = u.slice(0, -end.length); return a + keep(link(u, u)) + end; })
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>').replace(/~~([^~]+)~~/g, '<s>$1</s>').replace(/(^|\s)(#[\p{L}\p{N}_-]{1,30})/gu, '$1<span class="tagx">$2</span>');
  for (let i = 0; i < 3 && /\u0001/.test(r); i++) r = r.replace(/\u0001(\d+)\u0002/g, (m, n) => kept[n]);
  return r;
}
/* #181: a note's heading, sub-heading and each line of its text can be aligned on their own. c.align is for the whole note,
   c.la holds what differs from it: { title, sub, 0: …, 7: … } (line numbers). The text itself stays plain text. */
const ALIGNS = ['left', 'center', 'right'], alOk = v => ALIGNS.includes(v) ? v : null;
const lineAligned = c => !!c.la && Object.keys(c.la).some(k => /^\d+$/.test(k) && alOk(c.la[k]));
const partAlign = (c, k) => alOk(c.la && c.la[k]) || c.align || 'left';
const textLines = c => String(c.text || '').split('\n').flatMap((l, i) => l.trim() ? [i] : []);
/** What a field of a note shows: while you type, all lines of the text share one alignment (a text box can't do more). */
function noteAlignOf(c, field) {
  if (field.classList.contains('nhead')) return partAlign(c, 'title');
  if (field.classList.contains('nsub')) return partAlign(c, 'sub');
  if (field.classList.contains('md') || !c.la) return c.align;
  const all = new Set(textLines(c).map(i => partAlign(c, i))); return all.size === 1 ? [...all][0] : c.align;
}
/** The text changed: every line keeps its alignment. A new line takes that of the line it was split from, but not a heading's. */
function shiftAlign(la, was, now) {
  const A = String(was || '').split('\n'), B = String(now || '').split('\n'), out = {};
  for (const k of ['title', 'sub']) if (la[k]) out[k] = la[k];
  let p = 0; while (p < A.length && p < B.length && A[p] === B[p]) p++;
  let s = 0; while (s < A.length - p && s < B.length - p && A[A.length - 1 - s] === B[B.length - 1 - s]) s++;
  const midA = A.length - s - p, midB = B.length - s - p, head = l => /^\s*#{1,6} /.test(l || '');
  for (let i = 0; i < B.length; i++) {
    let from = null;
    if (i < p) from = i; else if (i >= B.length - s) from = i - B.length + A.length;
    else if (i - p < midA) from = i; // a line that was changed
    else { const src = midA ? p + midA - 1 : p - 1; if (src >= 0 && midB - midA === 1 && !head(A[src])) from = src; }
    if (from != null && la[from]) out[i] = la[from];
  }
  return Object.keys(out).length ? out : null;
}
/** The parts an Align menu offers: [name, keys]; keys null: the whole note. While typing: where the cursor is. */
function alignParts(c, el) {
  const a = document.activeElement, typing = el && a && el.contains(a) && a.matches('textarea') ? a : null, whole = ['Whole note', null];
  if (typing && typing.classList.contains('nhead')) return [['Heading', ['title']], whole];
  if (typing && typing.classList.contains('nsub')) return [['Sub-heading', ['sub']], whole];
  if (typing) { const line = n => typing.value.slice(0, n).split('\n').length - 1, x = line(typing.selectionStart), y = line(typing.selectionEnd), ks = []; for (let i = x; i <= y; i++) ks.push(String(i));
    return [[ks.length > 1 ? 'These lines' : 'This line', ks], whole]; }
  const T = textLines(c), L = String(c.text || '').split('\n'), hs = T.filter(i => /^\s*#{1,6} /.test(L[i])), rest = T.filter(i => !hs.includes(i));
  const out = [['Heading', String(c.title || '').trim() ? ['title'] : []], ['Sub-heading', String(c.sub || '').trim() ? ['sub'] : []], [String(c.title || '').trim() ? 'Headings in the text' : 'Headings', hs.map(String)], ['Text', rest.map(String)]].filter(x => x[1].length);
  return out.length > 1 ? out : [whole];
}
/** The alignment a part has now, or null when its lines differ. */
function alignNow(c, keys) {
  const ks = keys || [...(String(c.title || '').trim() ? ['title'] : []), ...(String(c.sub || '').trim() ? ['sub'] : []), ...textLines(c)], all = new Set(ks.map(k => partAlign(c, k)));
  return all.size > 1 ? null : all.size ? [...all][0] : c.align || 'left';
}
function setAlign(c, keys, v) {
  if (!keys) { c.align = v; delete c.la; return; }
  const la = Object.assign({}, c.la), base = c.align || 'left';
  keys.forEach(k => { if (v === base) delete la[k]; else la[k] = v; });
  if (Object.keys(la).length) c.la = la; else delete c.la;
}
/** Shows a note's alignment after a change. Different lines in the text being typed can only be seen when typing ends, so it ends. */
function showAlign(c, el) {
  if (!el) return; if (el.mdUp) el.mdUp(); styleCard(el, c); el.querySelectorAll('textarea').forEach(grow);
  const a = document.activeElement; if (lineAligned(c) && alignNow(c, textLines(c)) === null && a && el.contains(a) && a.matches('textarea:not(.nhead):not(.nsub)')) a.blur();
}
/** Where in a note's text the point is, when the finished text (not the text box) is showing. */
function mdCaret(md, x, y, text) {
  const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null, n = r && r.startContainer, b = n && (n.nodeType === 1 ? n : n.parentElement).closest('[data-l]');
  if (!b || !md.contains(b)) return null;
  const L = String(text || '').split('\n'), i = +b.dataset.l, start = L.slice(0, i).reduce((s, l) => s + l.length + 1, 0), raw = L[i] || '';
  const pre = document.createRange(); pre.selectNodeContents(b); pre.setEnd(r.startContainer, r.startOffset);
  const mark = b.querySelector('.mdot, .mbox'), skip = mark ? mark.textContent.length : 0, seen = Math.max(0, pre.toString().length - skip), after = b.textContent.slice(skip + seen, skip + seen + 12);
  if (!after) return start + raw.length;
  for (let m = after.length; m > 2; m--) { const at = raw.indexOf(after.slice(0, m), seen); if (at >= 0) return start + at; }
  return start + Math.min(raw.length, seen + Math.max(0, raw.length - b.textContent.length + skip));
}
function mdHtml(t, c) { // c: the card it is for; then each piece carries its line number and its alignment
  const add = [], out = { push: x => { add.push(c ? x.replace(/^<(\w+)(?: class="([^"]*)")?/, (m, tag, cls) => { const al = alOk(c.la && c.la[at]); return `<${tag} data-l="${at}" class="${[cls, al ? 'al-' + al : ''].filter(Boolean).join(' ')}"`; }) : x); }, join: s => add.join(s) }; let at = 0;
  const L = (t || '').split('\n'), item = (cls, mark, text, pad = 0) => `<div class="mli${cls}"${pad ? ` style="margin-left:${Math.min(pad, 12) * 8}px"` : ''}>${mark}<span class="mtx">${mdInline(text)}</span></div>`; // #162: the text is one piece, so bold words, code and links stay in the sentence
  for (let i = 0; i < L.length; i++) {
    const l = L[i]; let m; at = i;
    if (/^\s*```/.test(l)) { let j = i + 1; while (j < L.length && !/^\s*```\s*$/.test(L[j])) j++;
      if (j < L.length) { out.push(`<pre class="mpre">${esc(L.slice(i + 1, j).join('\n'))}</pre>`); i = j; continue; } }
    if (mdRow(l) && !mdSep(l) && mdSep(L[i + 1])) {
      const head = mdCells(l), n = head.length, al = mdCells(L[i + 1]).map(c => /^:.*:$/.test(c) ? 'mc' : /:$/.test(c) ? 'mr' : ''); let j = i + 2; const rows = [];
      while (j < L.length && mdRow(L[j])) rows.push(mdCells(L[j++]));
      const w = Math.max(n, ...rows.map(r => r.length)), row = (r, tag) => '<tr>' + Array.from({ length: w }, (_, k) => `<${tag}${al[k] ? ` class="${al[k]}"` : ''}${tag === 'td' && head[k] ? ` data-h="${esc(head[k].replace(/[*`]/g, ''))}"` : ''}>${mdInline(r[k] || '')}</${tag}>`).join('') + '</tr>'; // a row longer than the first keeps all its cells
      out.push(`<div class="mtabw mt${Math.min(w, 7)}"><table class="mtab"><thead>${row(head, 'th')}</thead><tbody>${rows.map(r => row(r, 'td')).join('')}</tbody></table></div>`); i = j - 1; continue;
    }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) out.push('<div class="mrule"></div>');
    else if ((m = l.match(/^\s*(#{1,6}) (.*)/))) out.push(`<div class="mh${Math.min(3, m[1].length)}">${mdInline(m[2])}</div>`);
    else if ((m = l.match(/^\s*> ?(.*)/))) out.push(`<div class="mquote">${mdInline(m[1])}</div>`);
    else if ((m = l.match(/^(\s*)(?:[-*] )?\[([ xX])\] (.*)/))) out.push(item(' mchk' + (m[2] === ' ' ? '' : ' done'), `<span class="mbox">${m[2] === ' ' ? '' : '✓'}</span>`, m[3], m[1].length));
    else if ((m = l.match(/^(\s*)[-*•] (.*)/))) out.push(item('', '<span class="mdot">•</span>', m[2], m[1].length));
    else if ((m = l.match(/^(\s*)(\d+)([.)]) (.*)/))) out.push(item('', `<span class="mdot">${m[2]}${m[3]}</span>`, m[4], m[1].length));
    else out.push(l.trim() ? `<div>${mdInline(l)}</div>` : '<div class="mgap"></div>');
  }
  return out.join('');
}
/** #162: a long text or a table gets a wider note; a short one the usual width. */
function noteWidth(t) {
  const cols = mdCols(t), lines = t.split('\n').length;
  if (cols > 1) return Math.min(760, Math.max(480, 120 + cols * 140));
  return t.length > 1200 || lines > 30 ? 520 : t.length > 500 || lines > 14 ? 380 : 0;
}

/* --- YouTube links play inside the card (nothing loads from YouTube until you press play) --- */
const ytId = u => { const m = (u || '').match(/(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/); return m ? m[1] : null; };
function ytBox(id) {
  const box = h('div', { class: 'yt' }, h('img', { src: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, alt: '', draggable: false, referrerPolicy: 'no-referrer', onload: sizeCanvas }),
    h('button', { class: 'ytplay', title: 'Play here', onclick: e => { e.stopPropagation(); box.innerHTML = ''; box.append(h('iframe', { src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin' })); } }, lic('present')));
  return box;
}

/* --- Smart paste: lists become to-dos, tables become a grid, several links become several cards --- */
function pasteTable(rows, x, y) {
  checkpoint();
  const cols = rows[0].length, W = 190, Hh = 64, ids = [];
  rows.forEach((r, i) => r.forEach((cell, j) => { if (!cell.trim()) return; ids.push(makeCard('note', cur, { x: x + j * (W + 10), y: y + i * (Hh + 10), w: W, text: cell.trim(), color: i === 0 ? 'blue' : 'white' }).id); }));
  const n = children(cur).filter(c => c.kind === 'group').length;
  makeCard('frame', cur, { kind: 'group', title: 'Table', color: GROUP_COLORS[n % GROUP_COLORS.length], x: x - 24, y: y - 58, w: cols * (W + 10) + 38, h: rows.length * (Hh + 10) + 78 });
  save(); render(); toast(`Pasted a table: ${rows.length} rows × ${cols} columns, in a group`);
}

/* --- Group templates: save a group and drop it in again --- */
function saveGroupTemplate(g) {
  const members = children(cur).filter(k => k.type !== 'frame' && k.type !== 'board').filter(k => { const r = rectOf(k.id); if (!r) return false; const cx = r.x + r.w / 2, cy = r.y + r.h / 2; return cx > g.x && cx < g.x + g.w && cy > g.y && cy < g.y + g.h; });
  const ids = new Set(members.map(m => m.id));
  const copy = c => { const n = JSON.parse(JSON.stringify(c)); n.board = '@root'; n.x -= g.x; n.y -= g.y; delete n.locked; return n; };
  S.myTemplates.push({ id: uid(), kind: 'group', title: g.title || 'Group', icon: '▣', color: g.color, created: Date.now(), cards: [copy(g), ...members.map(copy)], conns: Object.values(S.conns).filter(k => ids.has(k.from) && ids.has(k.to)).map(k => JSON.parse(JSON.stringify(k))) });
  save(); toast(`“${g.title || 'Group'}” saved — find it in ✨ Templates → Your templates.`);
}
function useGroupTemplate(t) {
  if (cur === 'unsorted') { openBoard(curSpace); return setTimeout(() => useGroupTemplate(t), 50); }
  checkpoint();
  const v = viewCenter(), map = {}; t.cards.forEach(c => map[c.id] = uid());
  t.cards.forEach(c => { const n = JSON.parse(JSON.stringify(c)); n.id = map[c.id]; n.board = cur; n.x = Math.max(0, Math.round(n.x + v.x - 100)); n.y = Math.max(0, Math.round(n.y + v.y - 80)); n.created = Date.now(); if (n.type !== 'frame') n.z = ++maxZ; S.cards[n.id] = n; });
  t.conns.forEach(k => { const id = uid(); S.conns[id] = Object.assign(JSON.parse(JSON.stringify(k)), { id, from: map[k.from], to: map[k.to] }); });
  save(); render(); popIn(Object.values(map)); toast(`“${t.title}” added`);
}

/* --- Version history: a snapshot every hour you work, kept for 30 days (on this device) --- */
const HIST = {
  db: null,
  open() { return this.db || (this.db = new Promise((res, rej) => { const r = indexedDB.open('ideaspace-history', 1); r.onupgradeneeded = () => r.result.createObjectStore('snaps', { keyPath: 'key' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  async run(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('snaps', mode), req = fn(t.objectStore('snaps')); t.oncomplete = () => res(req && req.result); t.onerror = () => rej(t.error); }); },
  put(s) { return this.run('readwrite', st => st.put(s)); }, all() { return this.run('readonly', st => st.getAll()); }, del(k) { return this.run('readwrite', st => st.delete(k)); },
};
let lastSnap = '';
async function snapshot(force) {
  if (!window.indexedDB || !S) return;
  const key = new Date().toISOString().slice(0, force ? 19 : 13); if (!force && key === lastSnap) return; if (!force) lastSnap = key;
  try {
    await HIST.put({ key, t: Date.now(), json: JSON.stringify(S), cards: Object.values(S.cards).filter(alive).length, why: force || '' });
    const all = (await HIST.all()).sort((a, b) => b.t - a.t), days = new Set();
    for (const [i, s] of all.entries()) { const day = s.key.slice(0, 10), first = !days.has(day); days.add(day); if (i >= 36 && (!first || Date.now() - s.t > 30 * 864e5)) await HIST.del(s.key); }
  } catch (e) { console.warn('history', e); }
}
async function openHistory() {
  let snaps = [];
  try { snaps = (await HIST.all()).sort((a, b) => b.t - a.t); } catch { return toast('History is not available in this browser.'); }
  const list = h('div', { class: 'hist' });
  if (!snaps.length) list.append(h('p', {}, 'No history yet — Ideaspace keeps a copy every hour you work, for 30 days.'));
  const subtree = (cards, id) => { const out = new Set(), rec = p => Object.values(cards).forEach(c => { if (c.board === p && !out.has(c.id)) { out.add(c.id); rec(c.id); } }); rec(id); return out; };
  snaps.forEach(s => {
    const d = new Date(s.t);
    const restoreBoard = async () => {
      const snap = JSON.parse(s.json); if (!snap.cards) return;
      await snapshot('before restoring a board');
      const now = subtree(S.cards, cur), then = subtree(snap.cards, cur);
      now.forEach(id => delete S.cards[id]); Object.keys(S.conns).forEach(k => { if (now.has(S.conns[k].from) || now.has(S.conns[k].to)) delete S.conns[k]; });
      then.forEach(id => S.cards[id] = snap.cards[id]); Object.values(snap.conns || {}).forEach(k => { if (then.has(k.from) && then.has(k.to)) S.conns[k.id] = k; });
      save(); render(); close(); toast(`“${boardTitle(cur)}” is back as it was on ${d.toLocaleString()}`, 'Undo', () => undo()); await afterBoardsReplaced();
    };
    const restoreAll = async () => {
      if (!confirm(`Put everything back as it was on ${d.toLocaleString()}? (A copy of how it is now is kept in the history.)`)) return;
      await snapshot('before restoring everything'); S = migrate(JSON.parse(s.json)); await saveNow(); close(); route(); toast('Everything restored'); await afterBoardsReplaced();
    };
    list.append(h('div', { class: 'hrow' }, h('div', {}, h('b', {}, d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })), h('small', {}, `${s.cards} cards${s.why ? ' · saved ' + s.why : ''}`)),
      h('div', { class: 'hbtns' }, h('button', { class: 'btn', title: 'Bring back only the board you are on', onclick: restoreBoard }, 'Restore this board'), h('button', { class: 'btn', onclick: restoreAll }, 'Restore all'))));
  });
  const close = modal('Version history', h('div', {}, h('p', { style: 'margin-top:0' }, `A copy of everything is kept every hour you work, for 30 days, on this device. Restoring “${boardTitle(cur)}” only changes this board — and you can undo it.`), list),
    [h('button', { class: 'btn pri', onclick: () => close() }, 'Done')]);
  if (store.v2 && ENGINE) { list.before(recentChanges(() => close())); if (snaps.length) list.prepend(h('h4', { style: 'margin:4px 0 6px' }, 'Hourly copies')); }
}

/* Recent changes, from the operation log (each step you could undo, for 30 days). Going back is itself undoable. */
function recentChanges(close) {
  const box = h('div', { class: 'hist recent' }, h('h4', { style: 'margin:4px 0 6px' }, 'Recent changes'));
  (async () => {
    const all = await store.v2.txs(), shown = all.filter(t => t.origin !== 'load').slice(-25).reverse();
    if (!shown.length) return box.append(h('p', { class: 'muted' }, 'Changes you make appear here.'));
    const words = { undo: 'Undo', redo: 'Redo', restore: 'Restored a backup', import: 'Imported' };
    shown.forEach(tx => {
      const d = new Date(tx.ts), what = words[tx.origin] && tx.origin !== 'edit' ? words[tx.origin] + ' · ' + store.v2api.describe(tx.ops) : store.v2api.describe(tx.ops);
      const goBack = async () => {
        if (burst || saveTimer) saveNow(); await saveChain;
        const fresh = await store.v2.txs(), i = fresh.findIndex(t => t.txId === tx.txId); if (i < 0) return toast('That change is no longer in the history.');
        await snapshot('before going back to an earlier change');
        S = migrate(ENGINE.stateAt(fresh.slice(i))); await saveNow(); close(); route(true); await afterBoardsReplaced();
        toast(`Back to just before “${what}” (${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })})`, 'Undo', () => undo());
      };
      box.append(h('div', { class: 'hrow' },
        h('div', {}, h('b', {}, what), h('small', {}, d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }))),
        h('div', { class: 'hbtns' }, h('button', { class: 'btn', title: 'Put everything back as it was just before this change (you can undo this)', onclick: goBack }, 'Go back to before this'))));
    });
  })().catch(e => { console.warn(e); box.remove(); });
  return box;
}

/* --- Share a board as a link: the board is packed inside the link — nothing is uploaded anywhere --- */
const SHARE_BASE = 'https://souldraft.github.io/ideaspace/app/';
const b64u = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
async function shareBoard() {
  if (cur === 'unsorted' || !children(cur).length) return toast('Open a board with something on it to share it.');
  if (!window.CompressionStream) return toast('This browser can’t make share links — use ⇩ Export → Web page instead.');
  let dropped = 0;
  const cards = descendants(cur).map(id => S.cards[id]).filter(c => c && alive(c)).map(c => { const n = JSON.parse(JSON.stringify(c)); if (/^(data|asset):/.test(n.src || '')) { n.src = ''; dropped++; } if (/^(data|asset):/.test(n.img || '')) delete n.img; delete n.locked; return n; }).filter(c => !(c.type === 'image' && !c.src));
  const ids = new Set(cards.map(c => c.id)), conns = Object.values(S.conns).filter(k => ids.has(k.from) && ids.has(k.to));
  const data = new TextEncoder().encode(JSON.stringify({ v: 1, title: boardTitle(cur), root: cur, cards, conns }));
  const packed = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  const url = SHARE_BASE + '#share=' + b64u(packed);
  const box = h('input', { class: 'inp', readOnly: true, value: url, onfocus() { this.select(); } });
  const copy = btn => (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => doneFlash(btn, 'Copied ✓'), () => { box.focus(); document.execCommand('copy'); doneFlash(btn, 'Copied ✓'); }); // #80
  const close = modal('Share “' + boardTitle(cur) + '”', h('div', {},
    h('p', { style: 'margin-top:0' }, `The whole board (${plural(cards.length, 'card')}) is packed inside this link. Nothing is uploaded — whoever opens it gets their own copy to add to their Ideaspace.`),
    box,
    dropped ? h('p', { class: 'warn' }, `${plural(dropped, 'picture')} from your computer ${dropped === 1 ? 'is' : 'are'} left out to keep the link short. Use ⇩ Export → Web page to send pictures too.`) : null,
    url.length > 30000 ? h('p', { class: 'warn' }, `This is a long link (${Math.round(url.length / 1000)}k characters). Some chat apps cut long links — if it doesn’t open, send ⇩ Export → Web page instead.`) : null),
    [h('button', { class: 'btn tert', onclick: () => close() }, 'Close'), h('button', { class: 'btn pri', onclick: e => { copy(e.currentTarget); } }, 'Copy link')]);
}
async function receiveShare(code) {
  try {
    const d = await IdeaspaceShare.unpackShare(code); // capped and checked in one place (io/sharecode.js, #9)
    d.cards = d.cards.map(c => sanitizeCard(c)).filter(Boolean); d.conns = (Array.isArray(d.conns) ? d.conns : []).map(sanitizeConn).filter(Boolean); d.title = String(d.title || 'Shared board').slice(0, 200);
    const add = () => {
      const space = curSpace || firstSpace(), b = makeCard('board', space, Object.assign({ title: d.title || 'Shared board', icon: '📨' }, freeSpot(space))), map = { [d.root]: b.id };
      d.cards.forEach(c => map[c.id] = uid());
      d.cards.forEach(c => { const n = Object.assign({}, c, { id: map[c.id], board: map[c.board] || b.id, created: Date.now() }); S.cards[n.id] = n; maxZ = Math.max(maxZ, n.z || 0); });
      (d.conns || []).forEach(k => { if (map[k.from] && map[k.to]) { const id = uid(); S.conns[id] = Object.assign({}, k, { id, from: map[k.from], to: map[k.to] }); } });
      save(); close(); openBoard(b.id); setTimeout(() => { showContent(); toast(`“${d.title}” added to your Ideaspace`); }, 120);
    };
    const close = modal('A board was shared with you', h('p', {}, `“${d.title || 'Shared board'}” — ${plural(d.cards.length, 'card')}. Add a copy to your Ideaspace? It stays on this device.`),
      [h('button', { class: 'btn tert', onclick: () => close() }, 'No thanks'), h('button', { class: 'btn pri', onclick: add }, 'Add to my Ideaspace')]);
  } catch (e) { console.warn(e); toast('That share link is broken or incomplete.'); }
}

/* ---------------- #114: the board's inspector (closed by default; the Style popover's eye opens it) ---------------- */
const INSP_KIND = { note: 'Note', link: 'Link', todo: 'To-do list', image: 'Picture', board: 'Board', frame: 'Frame', shape: 'Shape', draw: 'Drawing' };
function openInspector() { INSP_CLOSED.board = false; renderInsp(); const f = $('#boardInsp .insp-x'); f && f.focus({ preventScroll: true }); }
function renderInsp() {
  const p = $('#boardInsp'), c = selected && S.cards[selected];
  if (INSP_CLOSED.board || (typeof tool !== 'undefined' && tool !== 'board') || !c || msel.size) { if (p) p.remove(); return; }
  const btn = (label, title, fn, cls = 'btn') => h('button', { class: cls, type: 'button', title, onclick: fn }, ...label);
  const words = String(c.type === 'todo' ? (c.title || '') : c.type === 'link' ? (c.title || c.url || '') : (c.title || c.text || '')).trim();
  const op = h('input', { type: 'range', min: 10, max: 100, value: Math.round((c.op ?? 1) * 100), 'aria-label': 'Opacity',
    oninput(e) { c.op = e.target.value / 100; const el = canvas().querySelector(`.card[data-id="${c.id}"]`); if (el) el.style.opacity = c.op; save(); } });
  const fresh = inspector({ tool: 'board', cls: 'boardinsp', title: 'Selected card', sub: INSP_KIND[c.type] || 'Card', onClose: () => renderInsp(), sections: {
    Content: [h('p', { class: 'insp-preview' }, words ? words.split('\n')[0].slice(0, 120) : 'Nothing written yet')],
    Look: [['note', 'shape', 'todo', 'link', 'image'].includes(c.type) ? h('div', { class: 'dkbtns' }, btn(il('palette', 'Text style…'), 'Font, size, colour and alignment', () => { INSP_CLOSED.board = true; renderInsp(); openStyle(c.id); })) : null,
      h('label', { class: 'dklab' }, 'Opacity', op)],
    Arrange: [c.type !== 'frame' ? h('div', { class: 'dkbtns' },
      btn(il('back', 'Back'), 'Send to back', () => cardLayer(c, 'back')), btn(il('front', 'Front'), 'Bring to front', () => cardLayer(c, 'front'))) : null,
      h('div', { class: 'dkbtns' },
        !['board', 'frame'].includes(c.type) ? btn(il('duplicate', 'Duplicate'), 'Duplicate (Ctrl+D)', () => duplicateCard(c.id)) : null,
        btn(il(c.locked ? 'lockOn' : 'lock', c.locked ? 'Unlock' : 'Lock'), c.locked ? 'Let it move and change again' : 'Stop it moving or changing', () => { c.locked = !c.locked; save(); rerender(c.id); renderInsp(); }))],
    Links: [h('div', { class: 'dkbtns' }, btn(il('link', 'Copy link'), 'Copy a link to this card', () => copyCardLink(c)), typeof SLIDES_TOOL !== 'undefined' && SLIDES_TOOL && typeof backlinkChip === 'function' ? backlinkChip(c.id) : null)],
    Danger: [h('div', { class: 'dkbtns' }, btn(il('trash', 'Delete'), 'Delete (Delete key) — you can undo it', () => trashCard(c.id), 'btn danger'))] } });
  fresh.id = 'boardInsp';
  fresh.addEventListener('pointerdown', e => e.stopPropagation());
  p ? p.replaceWith(fresh) : $('main').append(fresh);
}
