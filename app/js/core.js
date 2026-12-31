// Ideaspace — constants, storage, model and UI helpers. Loaded as a classic script, in order, by index.html (all files share one global scope).
'use strict';
/* ---------- constants ---------- */
/* #88: one set of 8 warm tints (skin.css --tint-1…8) for notes and board cards: [stored key, name, colour].
   Notes store the key (old keys keep working and now show these tints); board cards store the colour itself. */
const CARD_TINTS = [['white', 'Paper', '#FBF7EF'], ['yellow', 'Honey', '#F6E7C8'], ['apricot', 'Apricot', '#F5D9C4'], ['pink', 'Rose', '#F2D3D0'],
  ['purple', 'Lilac', '#E6DCEB'], ['blue', 'Mist', '#D8E4EE'], ['green', 'Sage', '#D5E8DF'], ['olive', 'Olive', '#E4E6CF']];
const NOTE_COLORS = Object.fromEntries(CARD_TINTS.map(t => [t[0], t[2]])); // keys are what is stored
const TILE_COLORS = ['#c9a678','#efd8b6','#e2d6c6','#4f7df3','#7fb77e','#e9a6b3','#a88de2','#f0b44c','#5fc3c0','#b9b5b0'];
const ICONS = ['🧩','🖌️','📐','🏗️','⚙️','💡','📁','🎨','📚','🔧','🧠','🚀','📷','🎵','🛒','✈️','🏠','💼','📝','⭐','❤️','🌿','☕','🎯','📊','🔌','♾️','🙂','🗂️','🧱','🛠️','🌍'];
const GITHUB_USER = 'souldraft';
const LINKS = {
  github: `https://github.com/${GITHUB_USER}?tab=repositories`,
  repo: `https://github.com/${GITHUB_USER}/ideaspace`,
  support: `https://github.com/${GITHUB_USER}/ideaspace/issues`,
};
const APP_VERSION = '2.12.4';
const APP_BUILD = 147; // the number in sw.js's cache name and in version.json: goes up with every change that goes live (#173)
const SHAPE_KINDS = ['rect', 'diamond', 'ellipse', 'text'];
const INK = ['#1e1e1e', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5'];
const FILLS = ['none', '#fff4bf', '#def3d4', '#dbe9fd', '#fde0e3', '#ebe2fc'];
const LINE_COLORS = ['#5d5953', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5'];
// Tip the developer: UPI payment details behind the QR code. No amount: people type their own (#174)
const TIP = { upi: 'shivaabhi7796-6@okicici', name: 'Ideaspace Developer' };
// Support: leave empty to send messages as GitHub issues; put an email address here to send by email instead
const SUPPORT_EMAIL = '';
const P = new URLSearchParams(location.search);
const SAVE_MODE = P.has('save');
const BASE = location.href.split(/[?#]/)[0];
const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const k in props) {
    const v = props[k];
    if (v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k in el) el[k] = v;
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  // #101: an icon-only button is named by its title for screen readers
  if (tag === 'button' && el.title && !el.hasAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', el.title.replace(/\s*\([^)]*\)\s*$/, ''));
  return el;
}
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : null;
/** The one way Ideaspace opens a stored address in a new tab (#10): only http(s), never a javascript: or data: address,
    and the page it opens can't reach back into Ideaspace. Returns the window, or null when the address can't be opened. */
function openExternal(url) {
  const u = safeUrl(typeof url === 'string' ? url.trim() : '');
  if (!u) { toast('That address can’t be opened: only web addresses (http:// or https://) open.'); return null; }
  return window.open(u, '_blank', 'noopener,noreferrer');
}
/** A typed or pasted web address, checked: { url } (https:// added when missing) or { error } in plain words. */
function normUrl(s) {
  s = String(s || '').trim();
  if (!s) return { error: 'Paste or type a web address first.' };
  if (/\s/.test(s)) return { error: 'A web address has no spaces. Check what you pasted.' };
  const scheme = /^([a-z][a-z0-9+.-]*):(?!\d)/i.exec(s);
  if (scheme && !/^https?$/i.test(scheme[1])) return { error: `Only web addresses that start with http:// or https:// can be added (not “${scheme[1]}:”).` };
  if (!scheme) s = 'https://' + s.replace(/^\/+/, '');
  let u; try { u = new URL(s); } catch { return { error: 'That doesn’t look like a web address. Example: https://example.com' }; }
  if (!/^https?:$/.test(u.protocol) || !(u.hostname === 'localhost' || /^[^.]+(\.[^.]+)+$/.test(u.hostname))) return { error: 'That doesn’t look like a web address. Example: https://example.com' };
  return { url: u.href };
}
/** A readable title made from the address itself, for when the page gives none: “my-first-trip.html” → “My first trip”. */
function readableTitle(url) {
  let u; try { u = new URL(url); } catch { return ''; }
  const host = u.hostname.replace(/^www\./, '');
  const seg = u.pathname.split('/').filter(Boolean).map(x => { try { return decodeURIComponent(x); } catch { return x; } }).filter(x => !/^(index|default)\.\w+$/i.test(x)).pop();
  let t = (seg || '').replace(/\.(html?|php|aspx?|jsp)$/i, '').replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t || /^\d+$/.test(t) || t.length < 2) { const name = host.split('.').slice(0, -1).filter(x => !['co', 'com', 'org', 'net', 'ac', 'gov'].includes(x)).pop() || host; t = name.replace(/[-_]+/g, ' '); }
  return (t.charAt(0).toUpperCase() + t.slice(1)).slice(0, 120);
}
const NS = 'http://www.w3.org/2000/svg';
/** The line-icon set used on controls (no emoji): lic('trash') is an icon, il('trash', 'Delete') an icon and its words. */
const LIC = {
  // #101: one line-icon set for the whole interface (24-unit grid, 1.5px stroke, currentColor)
  undo: 'M9 14L4 9l5-5|M4 9h11a5 5 0 0 1 0 10h-3', redo: 'M15 14l5-5-5-5|M20 9H9a5 5 0 0 0 0 10h3', fit: 'M4 9V4h5|M20 9V4h-5|M4 15v5h5|M20 15v5h-5',
  close: 'M6 6l12 12|M18 6L6 18', caret: 'M8 10l4 4 4-4', chevL: 'M15 6l-6 6 6 6', chevR: 'M9 6l6 6-6 6', chevD: 'M6 9l6 6 6-6',
  arrowR: 'M5 12h14|M13 6l6 6-6 6', arrowD: 'M12 5v14|M6 13l6 6 6-6', arrowL: 'M19 12H5|M11 6l-6 6 6 6', arrowU: 'M12 19V5|M6 11l6-6 6 6',
  radial: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z|M12 3v3|M12 18v3|M3 12h3|M18 12h3', group: 'M4 4h16v16H4z|M8 8h5v5H8z|M11 11h5v5h-5z',
  note: 'M5 4h14v11l-5 5H5z|M14 20v-5h5', todo: 'M4 6l2 2 3-3|M12 7h8|M4 14l2 2 3-3|M12 15h8', image: 'M4 5h16v14H4z|M4 16l5-5 4 4 3-3 4 4|M15 9h.01',
  board: 'M4 4h7v7H4z|M13 4h7v4h-7z|M13 10h7v10h-7z|M4 13h7v7H4z', home: 'M4 11l8-7 8 7|M6 9.5V20h12V9.5', folder: 'M3 6h6l2 2h10v11H3z',
  save: 'M5 4h11l3 3v13H5z|M8 4v5h7V4|M8 20v-6h8v6', upload: 'M12 20V9|M7 14l5-5 5 5|M5 4h14', compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z|M15.5 8.5l-2 5-5 2 2-5z',
  page: 'M6 3h9l4 4v14H6z|M15 3v4h4|M9 12h7|M9 16h7', map: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z|M9.5 10.5L5 7|M14.5 10.5L19 7|M9.5 13.5L5 17|M14.5 13.5L19 17',
  list: 'M9 6h11|M9 12h11|M9 18h11|M4.5 6h.01|M4.5 12h.01|M4.5 18h.01', numlist: 'M10 6h10|M10 12h10|M10 18h10|M4 5l1.5-1v5|M4 15h3l-3 3.5h3',
  share: 'M12 15V4|M8 8l4-4 4 4|M5 12v8h14v-8', history: 'M4 12a8 8 0 1 0 2.3-5.7|M4 5v4h4|M12 8v4l3 2', tree: 'M4 12h4|M8 6v12|M8 6h4|M8 18h4|M14 4h6v4h-6z|M14 16h6v4h-6z|M8 12h6',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z|M12 2v2|M12 20v2|M2 12h2|M20 12h2|M5 5l1.5 1.5|M17.5 17.5L19 19|M5 19l1.5-1.5|M17.5 6.5L19 5',
  minimap: 'M3 5h18v14H3z|M13 12h6v5h-6z', brush: 'M14 4l6 6-8 8-6-6z|M6 12l-2 8 8-2', sparkle: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
  settings: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z|M12 2v3|M12 19v3|M2 12h3|M19 12h3|M4.9 4.9L7 7|M17 17l2.1 2.1|M4.9 19.1L7 17|M17 7l2.1-2.1',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z|M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14|M12 17h.01', tip: 'M9 18h6|M10 21h4|M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z',
  focus: 'M4 9V4h5|M20 9V4h-5|M4 15v5h5|M20 15v5h-5|M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z', star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',
  inbox: 'M3 13h5l1.5 3h5L16 13h5|M5 5h14l2 8v6H3v-6z', keyboard: 'M3 6h18v12H3z|M7 10h.01|M11 10h.01|M15 10h.01|M7 14h10', card: 'M4 6h16v12H4z|M8 10h8|M8 14h5',
  layers: 'M12 4l9 5-9 5-9-5z|M3 14l9 5 9-5', external: 'M14 4h6v6|M20 4l-9 9|M18 14v6H4V6h6', template: 'M4 4h16v6H4z|M4 14h7v6H4z|M15 14h5v6h-5z',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z|M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', pinOn: 'M12 17v5|M8 3h8l-1 6 3 4H6l3-4z', curve: 'M4 18C8 18 8 6 12 6s4 12 8 12',
  wide: 'M3 12h18|M7 8l-4 4 4 4|M17 8l4 4-4 4', present: 'M7 5l12 7-12 7z', chevU: 'M6 15l6-6 6 6', lineSolid: 'M4 12h16', lineDash: 'M4 12h3|M10.5 12h3|M17 12h3', lineStraight: 'M5 19L19 5', elbow: 'M5 19V8h14', heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  command: 'M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z', hash: 'M5 9h14|M5 15h14|M10 4L8 20|M16 4l-2 16', growth: 'M4 18l6-6 4 4 6-8|M15 8h5v5',
  trash: 'M4 7h16|M9 7V4h6v3|M6 7l1 13h10l1-13', lock: 'M6 11h12v9H6z|M8 11V8a4 4 0 0 1 8 0v3', lockOn: 'M6 11h12v9H6z|M8 11V8a4 4 0 0 1 8 0v3',
  palette: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.5-4-8-9-8z|M7.5 11h.01|M10 7h.01|M15 7.5h.01',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1|M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1', duplicate: 'M8 8h11v11H8z|M5 16V5h11',
  peek: 'M4 4h16v16H4z|M14 4v16|M16.5 9h1.5|M16.5 12h1.5', more: 'M5.5 12h.01|M12 12h.01|M18.5 12h.01', alignL: 'M4 6h16|M4 10h10|M4 14h16|M4 18h10', alignC: 'M4 6h16|M7 10h10|M4 14h16|M7 18h10', alignR: 'M4 6h16|M10 10h10|M4 14h16|M10 18h10', refresh: 'M20 11a8 8 0 1 0-2.3 5.7|M20 5v6h-6', arrange: 'M4 4v16|M8 6h11v4H8z|M8 14h7v4H8z', alignT: 'M4 4h16|M6 8h4v12H6z|M14 8h4v7h-4z', alignM: 'M4 12h16|M6 6h4v12H6z|M14 8h4v8h-4z', alignB: 'M4 20h16|M6 4h4v12H6z|M14 9h4v7h-4z', distH: 'M4 4v16|M20 4v16|M10 7h4v10h-4z', distV: 'M4 4h16|M4 20h16|M7 10h10v4H7z', grid: 'M4 4h7v7H4z|M13 4h7v7h-7z|M4 13h7v7H4z|M13 13h7v7h-7z', sameW: 'M4 6h16|M4 3v6|M20 3v6|M6 12h12v8H6z', pin: 'M9 4h6l-1 6 3 3H7l3-3z|M12 13v7', front: 'M12 18V6|M7 11l5-5 5 5|M5 21h14', back: 'M12 6v12|M7 13l5 5 5-5|M5 3h14',
  slides: 'M3 5h18v12H3z|M8 21h8|M12 17v4', edit: 'M4 20l4-1L19 8l-3-3L5 16z|M14 7l3 3', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z|M20 20l-4-4',
  snow: 'M12 3v18|M4.2 7.5l15.6 9|M4.2 16.5l15.6-9|M9.5 4.5L12 7l2.5-2.5|M9.5 19.5L12 17l2.5 2.5', download: 'M12 4v11|M7 10l5 5 5-5|M5 20h14',
  play: 'M7 5l12 7-12 7z', plus: 'M12 5v14|M5 12h14', layout: 'M4 4h16v16H4z|M4 9h16|M10 9v11', transition: 'M4 6h9v12H4z|M13 12h7|M17 9l3 3-3 3', check: 'M5 12l5 5 9-10',
  title: 'M4 6h16|M7 11h10|M9 16h6', titletext: 'M4 5h16|M4 10h16|M4 14h16|M4 18h10', two: 'M4 5h16|M4 9h7v10H4z|M13 9h7v10h-7z', section: 'M4 14h16|M4 18h7|M4 5h16v5H4z',
};
function lic(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), at = { class: 'lic lic-' + name, viewBox: '0 0 24 24', width: 16, height: 16, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' };
  for (const k in at) s.setAttribute(k, at[k]);
  for (const d of (LIC[name] || '').split('|')) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); }
  return s;
}
const il = (name, text) => [lic(name), text];
/** #101: fill static markup's <span data-lic="name"> with the line icon (index.html can't call lic()). */
function fillLic(root = document) { for (const e of root.querySelectorAll('[data-lic]')) if (!e.firstElementChild) e.append(lic(e.dataset.lic)); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => fillLic()); else fillLic();
/** #101: an icon given as a line-icon name or as text (user content keeps its emoji). */
const iconOf = v => typeof v === 'string' && LIC[v] ? lic(v) : v;
/** True while the key goes into a text field, title, note box or rich text: then no tool shortcut may fire. */
const isTypingTarget = t => !!(t && (t.isContentEditable || (t.closest && t.closest('textarea, select, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=range]), [contenteditable]:not([contenteditable=false])'))));
function sv(tag, attrs = {}) { const e = document.createElementNS(NS, tag); for (const k in attrs) if (attrs[k] != null && attrs[k] !== '') e.setAttribute(k, attrs[k]); return e; }
/* #65: small line drawings for empty states: 120px wide, 1.5px strokes in --muted, one ember accent (class acc). */
const EMPTY_ART = {
  board: [['rect', { x: 14, y: 14, width: 40, height: 30, rx: 5 }], ['rect', { x: 62, y: 24, width: 44, height: 34, rx: 5, 'stroke-dasharray': '4 4' }], ['path', { d: 'M22 26h22M22 33h14' }], ['circle', { cx: 84, cy: 41, r: 7, class: 'acc' }], ['path', { d: 'M84 37v8M80 41h8', class: 'acc' }]],
  map: [['circle', { cx: 60, cy: 40, r: 10, class: 'acc' }], ['path', { d: 'M50 37L24 22M70 37l26-15M52 47L28 62M68 47l24 15' }], ['circle', { cx: 18, cy: 19, r: 6 }], ['circle', { cx: 102, cy: 19, r: 6 }], ['circle', { cx: 22, cy: 65, r: 6 }], ['circle', { cx: 98, cy: 65, r: 6 }]],
  outline: [['circle', { cx: 22, cy: 18, r: 2.5, class: 'acc' }], ['path', { d: 'M32 18h66M42 32h50M42 46h42M32 60h58' }], ['circle', { cx: 34, cy: 32, r: 1.5 }], ['circle', { cx: 34, cy: 46, r: 1.5 }], ['circle', { cx: 22, cy: 60, r: 2.5 }]],
  page: [['path', { d: 'M34 8h40l14 14v52H34z' }], ['path', { d: 'M74 8v14h14' }], ['path', { d: 'M42 28h28', class: 'acc' }], ['path', { d: 'M42 38h38M42 46h38M42 54h30M42 62h34' }]],
  slides: [['rect', { x: 20, y: 10, width: 80, height: 50, rx: 5 }], ['path', { d: 'M60 60v10M46 72h28' }], ['path', { d: 'M54 26l14 9-14 9z', class: 'acc' }]],
  present: [['rect', { x: 14, y: 12, width: 92, height: 56, rx: 5 }], ['rect', { x: 30, y: 24, width: 60, height: 32, rx: 3, 'stroke-dasharray': '4 4' }], ['path', { d: 'M30 30v-6h6M90 30v-6h-6M30 50v6h6M90 50v6h-6', class: 'acc' }]],
  search: [['circle', { cx: 52, cy: 36, r: 18 }], ['path', { d: 'M65 49l18 18' }], ['path', { d: 'M45 36h14', class: 'acc' }]],
};
function emptyArt(kind) {
  const s = sv('svg', { class: 'eart', viewBox: '0 0 120 80', width: 120, height: 80, 'aria-hidden': 'true', focusable: 'false' });
  for (const [tag, a] of EMPTY_ART[kind] || EMPTY_ART.board) s.append(sv(tag, a));
  return s;
}
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

/* ---------- storage ----------
   Browser: the v2 database "ideaspace" (app/js/store/*.js, loaded as ES modules by js/bridge.js).
   On first start with v2, today's data (IndexedDB "saveme", or localStorage "saveme.v1") is migrated with a
   backup first; the old data is left untouched until the person removes it (Settings › Your data).
   If v2 storage can't be used (very old browser, or the person went back), the previous storage is used as before.
   Windows app: boards.json through /api/state, unchanged in this step. */
let v2ReadyResolve; const v2Ready = new Promise(res => { v2ReadyResolve = res; });
window.__v2ready = api => v2ReadyResolve(api);
if (window.__v2api) v2ReadyResolve(window.__v2api);
const V1_FLAG = 'ideaspace.storage'; // 'v1' = the person went back to the previous storage
const store = {
  db: null,
  desktop: false, // true when served by Ideaspace.exe: boards are kept in a file on the PC
  rev: 0,
  v2: null,           // the v2 store, when in use
  desktopTools: null, // the Windows app: maps, outlines, pages and decks in tools.json (boards stay in boards.json)
  /** Where the Map, Outline, Page and Slides tools keep their documents: the v2 store, or tools.json in the Windows app. */
  get tools() { return this.v2 || this.desktopTools; },
  upgraded: null,     // backup key, set on the start that migrated
  upgradeFailed: null,
  migrating: false,
  async open() {
    if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) {
      try { const r = await fetch('/api/ping', { cache: 'no-store' }); if (r.ok && (await r.json()).app === 'saveme') { this.desktop = true; await this.loadApi(); await this.openDesktopTools(); return; } } catch {}
    }
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('saveme', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
    } catch (e) { this.db = null; }
    await this.loadApi();
    if (this.v2api && localStorage.getItem(V1_FLAG) !== 'v1') {
      try { this.v2 = await this.v2api.open(); }
      catch (e) { console.warn('Using the previous storage:', e); this.v2 = null; }
    }
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}
  },
  async openDesktopTools() {
    if (!this.v2api || typeof this.v2api.openDesktopTools !== 'function') return;
    try {
      this.desktopTools = await this.v2api.openDesktopTools({
        state: () => S,
        loadBoards: async () => { const r = await fetch('/api/state', { cache: 'no-store', headers: { 'X-SaveMe': '1' } }); return r.status === 200 ? r.json() : null; },
        saveBoards: s => this.save(s),
        keepCopy: async why => { const r = await fetch('/api/keep?why=' + encodeURIComponent(why), { method: 'POST', headers: { 'X-SaveMe': '1' } }); if (!r.ok) throw new Error('copy failed'); },
      });
    } catch (e) { console.warn('Maps, outlines, pages and decks are not available:', e); this.desktopTools = null; }
  },
  /** The v2 modules (storage, operations). Without them the app still works the old way (snapshot undo, old storage). */
  async loadApi() {
    try { this.v2api = await Promise.race([v2Ready, new Promise((_, rej) => setTimeout(() => rej(new Error('v2 modules did not load')), 5000))]); }
    catch (e) { console.warn(e); this.v2api = null; }
  },
  /** The Windows app: the boards in the file now, without taking them over yet. accept() does that (#151). */
  async peek(damagedOk) {
    const r = await fetch('/api/state', { cache: 'no-store', headers: { 'X-SaveMe': '1' } }), base = r.status === 200 ? await r.text() : null;
    let state = null; try { state = base ? JSON.parse(base) : null; } catch (e) { if (!damagedOk) throw e; }
    return { rev: +(r.headers.get('X-Rev') || 0), base: state && base, state };
  },
  accept(p) { this.rev = p.rev; this.base = p.base; return p.state; },
  async load() {
    if (this.desktop) return this.accept(await this.peek());
    if (this.v2) {
      if (await this.v2.isV2()) return this.v2.load();
      const old = await this.loadV1();
      if (!old || typeof old.cards !== 'object' || !old.cards) { await this.v2.initEmpty(); return null; }
      this.migrating = true;
      try {
        const r = await this.v2.migrate(old, { source: this.db ? 'indexeddb:saveme' : 'localStorage:saveme.v1', settings: v1Settings() });
        this.upgraded = r.backupKey;
        return await this.v2.load();
      } catch (e) {
        console.error('Upgrade to v2 storage failed; the previous storage stays in use.', e, e.cause);
        this.upgradeFailed = e.message || String(e); this.v2 = null;
        return old;
      } finally { this.migrating = false; }
    }
    return this.loadV1();
  },
  async loadV1() {
    if (this.db) {
      return new Promise(res => {
        const q = this.db.transaction('kv').objectStore('kv').get('state');
        q.onsuccess = () => res(q.result || null); q.onerror = () => res(null);
      });
    }
    try { return JSON.parse(localStorage.getItem('saveme.v1')); } catch { return null; }
  },
  async save(s, rec = {}) { // rec = { tx, doc } from the operations engine, when there is one
    if (this.desktop) {
      const took = [], rev0 = this.rev, base0 = this.base;
      try { for (let i = 0; i < 6; i++) {
        const body = JSON.stringify(s), r = await fetch('/api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-SaveMe': '1', 'X-Based-On': String(this.rev || 0) }, body });
        if (r.ok) { this.rev = +(r.headers.get('X-Rev') || this.rev); this.base = body; return took.length ? took : null; }
        if (r.status !== 409) throw new Error('save failed');
        const now = await this.peek(true); // #151: something else saved meanwhile (the Save popup): put both together, then save again
        if (now.state && now.state.cards) { const more = outsideChanges(this.base ? JSON.parse(this.base) : null, s, now.state); applyOutside(s, more); took.push(...more); }
        this.accept(now);
      }
      throw new Error('save failed: the boards keep changing');
      } catch (e) { this.rev = rev0; this.base = base0; throw e; } // not saved: the next save must find the others' changes again
    }
    if (this.v2) return this.v2.save(s, rec);
    return this.saveV1(s);
  },
  async saveV1(s) {
    if (this.db) {
      return new Promise((res, rej) => {
        const tx = this.db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(s, 'state');
        tx.oncomplete = res; tx.onerror = () => rej(tx.error || new Error('write failed')); tx.onabort = () => rej(tx.error || new Error('write aborted')); // a full disk aborts the write
      });
    }
    localStorage.setItem('saveme.v1', JSON.stringify(s));
  },
  /** Delete the previous storage's copy of the boards (only when the person asks, after the upgrade). */
  async removeV1() {
    if (this.db) await new Promise((res, rej) => { const tx = this.db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete('state'); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
    localStorage.removeItem('saveme.v1');
  },
  async hasV1() { const s = await this.loadV1(); return !!(s && s.cards); },
};
// App settings kept in localStorage, copied into the v2 settings store when upgrading (the app keeps reading localStorage for now)
function v1Settings() {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^(ideaspace|saveme)\./.test(k) && k !== V1_FLAG && k !== 'saveme.v1') o[k] = localStorage.getItem(k); }
  return o;
}
const bc = 'BroadcastChannel' in window ? new BroadcastChannel('saveme') : null;
let S, saveTimer, saving = 0;
/* Undo / redo and saving.
   Each burst of changes (until a 300 ms pause, a click or a shortcut) becomes one transaction of operations
   (js/ops): the difference between S and the model as last saved. Undo applies the inverse operations; other
   tabs receive the transaction instead of reloading everything. If the v2 modules couldn't load, the old way is
   used: a copy of everything before each burst. */
const UNDO = [], REDO = [];          // old way only
let lastJSON = null, burst = false;
let ENGINE = null;                   // the operations engine (js/ops/engine.js)
let saveChain = Promise.resolve();   // saves run one after another, in order
/* #151: the Windows app keeps all boards in one file, and the browser's Save popup writes to it too. When both changed,
   nothing may get lost: what only they changed is taken over, what you changed stays yours. Compared card by card. */
const sameKey = v => (v == null ? '' : Object.keys(v).sort().map(k => k + ':' + JSON.stringify(v[k])).join('|'));
const byId = list => Object.fromEntries((list || []).map(x => [x.id, x]));
const LISTS = ['spaces', 'myTemplates'];
/** What the others changed since `base` and you didn't: [{ k, id, val (null = deleted), was }]. */
function outsideChanges(base, mine, theirs) {
  const out = [];
  const maps = ['spaces', 'myTemplates', 'cards', 'conns', 'boardBg'], rest = s => Object.fromEntries(Object.entries(s || {}).filter(([k]) => !maps.includes(k) && k !== 'lastSave').map(([k, v]) => [k, { v }]));
  for (const k of [...maps, 'rest']) {
    const of = s => (k === 'rest' ? rest(s) : LISTS.includes(k) ? byId(s && s[k]) : (s && s[k]) || {}), b = of(base), m = of(mine), t = of(theirs);
    for (const id of new Set([...Object.keys(t), ...(base ? Object.keys(b) : [])])) {
      const was = sameKey(m[id]), new_ = sameKey(t[id]), old = sameKey(b[id]);
      if (new_ !== old && was === old && new_ !== was) out.push({ k, id, val: t[id] || null, was });
    }
  }
  const places = new Set(['unsorted', ...Object.keys(mine.cards || {}), ...(mine.spaces || []).map(x => x.id)]), has = id => places.has(id);
  for (const o of out) if (o.k === 'cards' || o.k === 'spaces') { if (o.val) places.add(o.id); else places.delete(o.id); }
  for (const o of out) if (o.k === 'cards' && o.val && !has(o.val.board)) o.val = { ...o.val, board: 'unsorted' }; // saved into a board you deleted meanwhile
  // and the other way round: what you put into a place they deleted meanwhile
  const old = (base && base.cards) || {}, taken = new Set(out.filter(o => o.k === 'cards').map(o => o.id));
  for (const [id, c] of Object.entries(mine.cards || {})) if (base && !c.trashed && !taken.has(id) && !has(c.board) && sameKey(c) !== sameKey(old[id])) out.push({ k: 'cards', id, val: { ...c, board: 'unsorted' }, was: sameKey(c) });
  return out;
}
/** Puts those changes into s; a card you changed since then stays as you have it. */
function applyOutside(s, list) {
  for (const { k, id, val, was } of list) {
    if (k === 'rest') { if (sameKey(id in s ? { v: s[id] } : null) === was) { if (val) s[id] = structuredClone(val.v); else delete s[id]; } continue; }
    if (LISTS.includes(k)) {
      const l = s[k] = s[k] || [], i = l.findIndex(x => x.id === id); if (sameKey(l[i]) !== was) continue;
      if (!val) { if (i >= 0 && (k !== 'spaces' || l.length > 1)) l.splice(i, 1); } else if (i < 0) l.push(structuredClone(val)); else l[i] = structuredClone(val);
      continue;
    }
    const all = s[k] = s[k] || {}; if (sameKey(all[id]) !== was) continue;
    if (val) all[id] = structuredClone(val); else delete all[id];
  }
}
const OUTSIDE = []; let outsideN = 0; // saves already waiting were copied before these came in
async function tookOutside(list, saved) {
  OUTSIDE.push({ n: ++outsideN, list }); if (OUTSIDE.length > 50) OUTSIDE.shift();
  if (saved !== S) applyOutside(S, list);
  if (ENGINE) await ENGINE.record(saved, { origin: 'remote' }); else { resetUndo(); lastJSON = JSON.stringify(S); } // not yours, so no undo step; the old way's copies would take it out again
  if (!SAVE_MODE) outsideDraw();
}
function outsideDraw() {
  const typing = document.activeElement && document.activeElement.closest && document.activeElement.closest('.card');
  if (typing || pressing || burst || saveTimer || saving) return void setTimeout(outsideDraw, 300);
  routeKeep();
}
const TAB_ID = 't' + Math.random().toString(36).slice(2, 10);
function updUndo() { const u = $('#undoBtn'), r = $('#redoBtn'); if (u) u.disabled = !(ENGINE ? ENGINE.canUndo || burst : UNDO.length); if (r) r.disabled = !(ENGINE ? ENGINE.canRedo && !burst : REDO.length); }
function save() {
  if (!burst) { if (!ENGINE && lastJSON != null) { UNDO.push(lastJSON); REDO.length = 0; trimUndo(); } burst = true; updUndo(); }
  clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 300); refreshSlides();
}
function checkpoint() { if (burst) saveNow(); } // each click or shortcut starts a new undo step
function trimUndo() { let total = UNDO.reduce((n, x) => n + x.length, 0); while (UNDO.length > 60 || (total > 6e7 && UNDO.length > 1)) total -= UNDO.shift().length; }
function resetUndo() { UNDO.length = REDO.length = 0; if (ENGINE) ENGINE.history.clear(); updUndo(); }
async function undo() { return history_('undo'); }
async function redo() { return history_('redo'); }
async function history_(which) {
  if (!ENGINE) {
    const from = which === 'undo' ? UNDO : REDO, to = which === 'undo' ? REDO : UNDO, prev = from.pop(); if (prev == null) return;
    to.push(JSON.stringify(S)); S = JSON.parse(prev); return afterHistory(which);
  }
  if (burst || saveTimer) saveNow();
  await saveChain;                    // the model must include every change before undoing
  let next = which === 'undo' ? ENGINE.undo() : ENGINE.redo(); if (!next) return;
  if (typeof collabGuardUndo === 'function') next = collabGuardUndo(S, next); // in a live session, only your own changes are undone
  const seen = typeof captureCards === 'function' ? captureCards() : null, board = cur; // #68: what was on screen
  S = next; const p = afterHistory(which);
  if (seen && cur === board) playBack(seen);
  return p;
}
function afterHistory(origin) { burst = false; selected = null; selConn = null; const p = saveNow(origin); updUndo(); route(true); return p; }
/** Save now. origin: 'edit' (an undo step), or 'undo' / 'redo' / 'restore' / 'import' / 'load' / 'preview' / 'arrange' (logged, not an undo step). */
/** The "Not saved" banner (#13): shown when a save fails, stays until a save works. Export backup downloads everything. */
function notSaved(on) {
  let b = document.getElementById('saveBanner');
  if (!on) { if (b) { b.remove(); if (!SAVE_MODE) toast('Saved again.'); } return; } // the bookmark window has no place for messages (#177)
  if (b) return;
  b = h('div', { id: 'saveBanner', role: 'alert' },
    h('span', {}, h('b', {}, 'Not saved: '), 'your browser storage is full or blocked. Export a backup now.'),
    h('button', { class: 'btn pri', type: 'button', onclick: () => { exportData().catch(e => { console.error(e); toast('The backup could not be made here.'); }); } }, 'Export backup'),
    h('button', { class: 'btn', type: 'button', title: 'Try saving again', onclick: () => saveNow('retry') }, 'Try again'));
  document.body.append(b);
}
/* #78: the save dot in the status pill. SAVE_STATE.at is when the last save worked; failed while the #13 banner is up.
   A save that takes longer than 0.8 seconds makes the dot pulse softly (opacity only, at most 2 seconds);
   with reduced motion it is a steady amber instead. Quick saves change nothing you can see. */
const SAVE_STATE = { at: 0, failed: false, slow: 0, pulse: null };
function saveDot(phase) {
  const chip = document.getElementById('fileChip'), dot = chip && chip.querySelector('.fdot');
  if (phase === 'slow') {
    SAVE_STATE.slow++; if (chip) chip.classList.add('sv-saving');
    if (dot && !SAVE_STATE.pulse && typeof motionOK === 'function' && motionOK())
      SAVE_STATE.pulse = dot.animate([{ opacity: 1 }, { opacity: .35 }, { opacity: 1 }], { duration: 1000, iterations: 2, easing: 'ease-in-out' });
    return;
  }
  if (phase === 'done' && SAVE_STATE.slow) { SAVE_STATE.slow--; if (SAVE_STATE.slow) return; if (chip) chip.classList.remove('sv-saving'); if (SAVE_STATE.pulse) { SAVE_STATE.pulse.cancel(); SAVE_STATE.pulse = null; } }
  if (typeof renderFileChip === 'function') renderFileChip();
}
function saveNow(origin = 'edit') {
  clearTimeout(saveTimer); saveTimer = null; burst = false;
  // #91: the board as it is now. Saves wait in a queue; one that ran later recorded the board as it was then, so changes
  // made in between joined its undo step (one Undo took back several). A copy (about 10 ms on a 500-card board) keeps
  // each step to what had happened when it was asked for.
  let snap = null; if (ENGINE) snap = plainCopy(S);
  const upTo = outsideN, going = snap || plainCopy(S); AUTO.going.push(going); // #176: what may be in storage if the window closes now
  const run = async () => {
    const S0 = snap || S; if (snap) for (const o of OUTSIDE) if (o.n > upTo) applyOutside(S0, o.list); // #151
    snap = null;
    if (!ENGINE) lastJSON = JSON.stringify(S);
    saving++; const wasFailed = SAVE_STATE.failed;
    let slowT = setTimeout(() => { slowT = 0; saveDot('slow'); }, 800), wasSlow = false;
    const before = (SAVE_STATE.failed ? 'x' : '') + Math.floor(SAVE_STATE.at / 60000);
    try {
      const rec = ENGINE ? await ENGINE.record(S0, { origin }) : {};
      const outside = await store.save(S0, rec); if (Array.isArray(outside) && outside.length) await tookOutside(outside, S0);
      if (origin !== 'remote' && typeof collabAfterSave === 'function') collabAfterSave(); // a live session sends what changed
      AUTO.base = going; if (AUTO.keys.length) autoForgetOld();
      if (bc && (rec.tx || !ENGINE || wasFailed)) bc.postMessage(rec.tx && !wasFailed ? { tx: rec.tx, from: TAB_ID } : 'changed'); // after a failed save the other windows read everything again
      snapshot(); if (typeof scheduleFileWrites === 'function' && !SAVE_MODE) scheduleFileWrites();
      if (typeof fillPictures === 'function') fillPictures(); // #124
      notSaved(false); SAVE_STATE.at = Date.now(); SAVE_STATE.failed = false;
    } catch (e) { console.error(e); notSaved(true); SAVE_STATE.failed = true; }
    finally { AUTO.going = AUTO.going.filter(x => x !== going); saving--; updUndo(); if (slowT) clearTimeout(slowT); else wasSlow = true; if (wasSlow) saveDot('done'); else if ((SAVE_STATE.failed ? 'x' : '') + Math.floor(SAVE_STATE.at / 60000) !== before) saveDot('quiet'); } // the chip is redrawn only when what it shows changes (not after every save)
  };
  return (saveChain = saveChain.then(run, run));
}
/** Start the operations engine for the loaded state (and after loading everything again). */
async function startEngine() {
  AUTO.base = plainCopy(S); // #176
  if (!store.v2api || !store.v2api.Engine) { ENGINE = null; lastJSON = JSON.stringify(S); return; }
  try {
    const e = ENGINE || new store.v2api.Engine({ actor: TAB_ID, hashCache: store.v2 ? store.v2.hashCache : undefined }); // #177: pictures are recognised once, not once more here
    await e.init(S, { assets: store.v2 ? await store.v2.allAssets() : null });
    ENGINE = e;
  } catch (err) { console.warn('Undo falls back to copies:', err); ENGINE = null; lastJSON = JSON.stringify(S); }
  UNDO.length = REDO.length = 0; updUndo();
}
/* Changes from another tab: apply its operations when this tab is not in the middle of something. */
const remoteQueue = [], remoteTried = new Set();
function onRemote(msg) {
  const d = msg && msg.data;
  if (d && d.tx && d.from !== TAB_ID && ENGINE) { remoteQueue.push(d.tx); applyRemoteSoon(); return true; }
  return false;
}
function applyRemoteSoon() {
  if (!remoteQueue.length) return;
  const typing = document.activeElement && document.activeElement.closest && document.activeElement.closest('.card');
  if (typing || pressing || burst || saveTimer || saving) return setTimeout(applyRemoteSoon, 700);
  // #124: a change says only which picture was added; the picture itself is read from storage first, or the card would be blank here
  const pics = store.v2 ? remoteQueue.flatMap(tx => tx.ops).filter(o => o.op === 'putAsset' && !ENGINE.model.assets.has(o.id) && !remoteTried.has(o.id)).map(o => o.id) : [];
  if (pics.length) {
    pics.forEach(id => remoteTried.add(id));
    return store.v2.allAssets().then(all => pics.forEach(id => { if (all.has(id)) ENGINE.model.assets.set(id, all.get(id)); }), e => console.warn(e)).then(applyRemoteSoon);
  }
  const mine = SAVE_STATE.failed ? plainCopy(S) : null;
  while (remoteQueue.length) S = ENGINE.applyRemote(remoteQueue.shift());
  if (!mine) AUTO.base = plainCopy(S); // #176: nothing here was waiting to be saved
  else applyOutside(AUTO.base, outsideChanges(mine, mine, S).map(o => ({ ...o, was: sameKey(autoAt(AUTO.base, o.k, o.id)) }))); // a save failed here: only theirs counts as saved
  if (typeof collabAfterSave === 'function') collabAfterSave(); // #137: a clip saved into a shared board goes to the others at once
  routeKeep();
}

function seed() {
  const s = { cards: {}, conns: {}, spaces: [{ id: 'home', name: 'Space 1' }], v: 2, lastSave: 'unsorted' };
  const add = c => { c.id = c.id || uid(); c.z = 1; c.created = Date.now(); s.cards[c.id] = c; return c; };
  add({ type: 'note', board: 'home', x: 70, y: 60, w: 300, color: 'yellow', text: '👋 Welcome to Ideaspace!\nCollect links, notes, to-dos and pictures on boards.\nDrag a card’s ⊕ to connect ideas; frames become slides.' }); // #107: three lines
  add({ type: 'board', board: 'home', x: 430, y: 70, w: 180, title: 'Ideas', icon: '💡', color: '#efd8b6' });
  add({ type: 'board', board: 'home', x: 650, y: 70, w: 180, title: 'Inspiration', icon: '🎨', color: '#c9a678' });
  add({ type: 'todo', board: 'home', x: 430, y: 290, w: 300, title: 'Getting started', items: [
    { id: uid(), t: 'Drag the 📌 Ideaspace button to my bookmarks bar (⚙)', d: false },
    { id: uid(), t: 'Try a template (left toolbar)', d: false },
    { id: uid(), t: 'Save a web page into a board', d: false },
    { id: uid(), t: 'Drag a card onto a board to move it', d: false }] });
  add({ type: 'link', board: 'home', x: 70, y: 400, w: 300, url: 'https://developer.mozilla.org/', title: 'MDN Web Docs', text: 'Example link card' });
  return s;
}

/* ---------- model helpers ---------- */
/* Spaces are top-level workspaces (the tabs along the bottom). Each space id is the root board of its own tree. */
const spaceById = id => (S.spaces || []).find(sp => sp.id === id);
const isRoot = id => id === 'unsorted' || !!spaceById(id);
const firstSpace = () => S.spaces[0].id;
const isBoardId = id => isRoot(id) || (S.cards[id] && S.cards[id].type === 'board');
function alive(c) { let p = c, guard = 0; while (p && guard++ < 100) { if (p.trashed) return false; if (isRoot(p.board)) return true; p = S.cards[p.board]; } return false; }
const children = id => Object.values(S.cards).filter(c => c.board === id && !c.trashed);
function boardTitle(id) { const sp = spaceById(id); return sp ? sp.name : id === 'unsorted' ? 'Unsorted' : (S.cards[id] && S.cards[id].title) || 'Untitled board'; }
function path(id) {
  const out = []; let c = id, g = 0;
  while (c && !isRoot(c) && g++ < 100) { out.unshift(c); c = S.cards[c] && S.cards[c].board; }
  if (c === 'unsorted') out.unshift(curSpace, 'unsorted'); else out.unshift(spaceById(c) ? c : firstSpace());
  return out;
}
function countText(id, k = children(id)) { const b = k.filter(c => c.type === 'board').length, n = k.length - b; const p = []; if (b) p.push(b + (b === 1 ? ' board' : ' boards')); if (n || !b) p.push(n + (n === 1 ? ' card' : ' cards')); return p.join(', '); }
// Every card inside a board, at any depth (same order as before: depth first, in card order). One pass to index
// cards by board, then a walk — the old version scanned every card for every card found (minutes at 5,000 cards).
function descendants(id) {
  const kids = new Map();
  for (const c of Object.values(S.cards)) { let l = kids.get(c.board); if (!l) kids.set(c.board, l = []); l.push(c.id); }
  const out = [], seen = new Set([id]), walk = p => { for (const k of kids.get(p) || []) { if (seen.has(k)) continue; seen.add(k); out.push(k); walk(k); } };
  walk(id); return out;
}
function boardTree(exclude, root = curSpace) {
  const out = [];
  const rec = (pid, d) => children(pid).filter(c => c.type === 'board' && c.id !== exclude).sort((a, b) => (a.title || '').localeCompare(b.title || '')).forEach(c => { out.push({ id: c.id, title: c.title || 'Untitled board', depth: d }); rec(c.id, d + 1); });
  rec(root, 1);
  return out;
}
function label(c) {
  if (c.type === 'note') return (c.title || c.text || 'Empty note').split('\n')[0].slice(0, 80);
  if (c.type === 'link') return (c.heading ? c.heading + ' · ' : '') + (c.title || c.url);
  if (c.type === 'todo') return c.title || 'To-do list';
  if (c.type === 'board') return c.title || 'Untitled board';
  if (c.type === 'image') return c.heading || c.text || 'Image';
  if (c.type === 'shape') return (c.text || c.kind).split('\n')[0].slice(0, 80);
  if (c.type === 'frame') return c.title || 'Frame';
  if (c.type === 'draw') return 'Drawing';
  return c.type;
}
/** #101: the line icon for each card type, for lists in the interface (search, palette, trash, peek). */
const LIC_OF = { note: 'note', link: 'link', todo: 'todo', board: 'board', image: 'image', shape: 'card', frame: 'group', draw: 'edit' };
const typeIcon = t => lic(LIC_OF[t] || 'card');
const ICON_OF = { note: '📝', link: '🔗', todo: '☑️', board: '🗂️', image: '🖼️', shape: '⬜', frame: '🖼', draw: '✏️' };
function freeSpot(board, skip) {
  const others = children(board).filter(c => c.id !== skip);
  for (let row = 0; row < 200; row++) for (let col = 0; col < 4; col++) {
    const x = 60 + col * 330, y = 60 + row * 230;
    if (!others.some(o => Math.abs(o.x - x) < 310 && Math.abs(o.y - y) < 200)) return { x, y };
  }
  return { x: 60, y: 60 };
}
let maxZ = 1;
function makeCard(type, board, props = {}) {
  const c = Object.assign({ id: uid(), type, board, w: { board: 180, shape: 200, frame: 960, draw: 100 }[type] || 280, created: Date.now() }, props);
  if (type === 'shape' && props.kind === 'text' && props.w == null) c.w = 240;
  if (type === 'frame' && c.h == null) c.h = 540;
  if (type === 'frame' && c.kind == null && typeof SLIDES_TOOL !== 'undefined' && SLIDES_TOOL) c.kind = 'group'; // slides live in the Slides tool: a frame on a board is a group
  if (c.x == null) Object.assign(c, freeSpot(board));
  c.z = ++maxZ;
  if (type === 'board') { c.title = c.title || ''; c.icon = c.icon || ICONS[Math.floor(Math.random() * ICONS.length)]; c.color = c.color || CARD_TINTS[Math.floor(Math.random() * CARD_TINTS.length)][2]; }
  if (type === 'todo') c.items = c.items || [];
  if (type === 'note') c.color = c.color || 'white';
  if (type === 'shape') { c.kind = c.kind || 'rect'; if (c.h == null) c.h = c.kind === 'diamond' ? 130 : 100; if (c.sketch == null) c.sketch = true; c.stroke = c.stroke || INK[0]; c.fill = c.fill || 'none'; c.fs = c.fs || (c.kind === 'text' ? 20 : 16); }
  if (type === 'frame') { const fr = framesOf(board); c.order = c.order || fr.reduce((m, f) => Math.max(m, f.order || 0), 0) + 1; c.title = c.title != null ? c.title : 'Slide ' + (fr.length + 1); }
  S.cards[c.id] = c;
  if (typeof popIn === 'function') popIn([c.id]); // #68: plays its entrance on the next frame, once it is drawn
  return c;
}

/* ---------- UI helpers ---------- */
let toastT;
/* #69: a message rises 12px and fades in. If one is showing, it moves up into a copy above the new one (stacked 8px
   apart; the stack glides with flip()); its button still works and it leaves when its own time is up, fading and
   dropping 8px. #toast is always the newest message. */
const TOAST_COPIES = [];
function toast(msg, action, fn, ms = 4500) {
  const t = $('#toast');
  if (t.classList.contains('show') && t.textContent) keepToast(t);
  t.innerHTML = ''; t.append(h('span', {}, msg));
  if (action) t.append(h('button', { onclick: () => { fn(); hideToast(t); } }, action));
  t._until = Date.now() + ms; t._fn = action ? fn : null;
  t.classList.remove('show', 'leaving'); void t.offsetWidth; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => hideToast(t), ms);
  layoutToasts();
}
function hideToast(t) { t.classList.add('leaving'); t.classList.remove('show'); }
function keepToast(t) {
  const cs = getComputedStyle(t), c = t.cloneNode(true); c.removeAttribute('id'); c.className = 'toastcopy'; c.setAttribute('role', 'status');
  for (const k of ['background-color', 'color', 'padding', 'border-radius', 'box-shadow', 'font', 'display', 'gap', 'align-items', 'box-sizing', 'z-index']) c.style.setProperty(k, cs.getPropertyValue(k));
  Object.assign(c.style, { position: 'fixed', margin: '0', width: t.offsetWidth + 'px', left: Math.round((innerWidth - t.offsetWidth) / 2) + 'px', top: t.offsetTop + 'px', transform: 'none' });
  const b = c.querySelector('button'), f = t._fn, tb = t.querySelector('button'); if (b) { b.style.color = getComputedStyle(tb).color; b.onclick = f ? () => { f(); dropToast(c); } : null; }
  document.body.append(c); TOAST_COPIES.unshift(c);
  while (TOAST_COPIES.length > 2) dropToast(TOAST_COPIES[TOAST_COPIES.length - 1]); // three messages at most
  setTimeout(() => dropToast(c), Math.max(1500, (t._until || 0) - Date.now()));
}
function dropToast(c) {
  const i = TOAST_COPIES.indexOf(c); if (i < 0) return; TOAST_COPIES.splice(i, 1);
  const a = typeof motionOK === 'function' && c.animate ? c.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: motionOK() ? 'translateY(8px)' : 'none' }], { duration: dur(2), easing: 'ease-in' }) : null;
  (a ? a.finished : Promise.resolve()).then(() => c.remove(), () => c.remove()); layoutToasts();
}
function layoutToasts() {
  const t = $('#toast'); if (!TOAST_COPIES.length || !t) return;
  const up = t.offsetTop > innerHeight / 2; let edge = up ? t.offsetTop - 8 : t.offsetTop + t.offsetHeight + 8;
  const place = () => { for (const c of TOAST_COPIES) { const ht = c.offsetHeight; c.style.top = (up ? edge - ht : edge) + 'px'; edge = up ? edge - ht - 8 : edge + ht + 8; } };
  if (typeof flip === 'function') flip(TOAST_COPIES, place); else place();
}
/** A dialog. size: '' (560px), 'small' (400px: one question) or 'wide' (720px); see #100 in the CSS. */
function modal(title, body, actions = [], size = '') {
  const bg = h('div', { class: 'modal-bg' });
  const close = () => { bg.remove(); document.removeEventListener('keydown', esc); };
  const esc = e => { if (e.key === 'Escape') close(); };
  bg.addEventListener('pointerdown', e => { if (e.target === bg) close(); });
  bg.append(h('div', { class: 'modal' + (size ? ' ' + size : '') }, h('h3', {}, title), body, actions.length ? h('div', { class: 'mact' }, actions) : null));
  document.body.append(bg); document.addEventListener('keydown', esc);
  return close;
}
/** Ask for a web address: an empty box every time, checked as you confirm; a wrong address says why and stays open. */
function askUrl(title, placeholder) {
  return new Promise(res => {
    const inp = h('input', { class: 'inp', type: 'url', value: '', placeholder, autocomplete: 'off', spellcheck: false, 'aria-label': 'Web address', maxLength: 2000 });
    const msg = h('p', { class: 'coerr askerr', role: 'alert', hidden: true });
    let close;
    const done = v => { close(); res(v); };
    const ok = () => { const r = normUrl(inp.value); if (r.error) { msg.textContent = r.error; msg.hidden = false; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; } done(r.url); };
    inp.addEventListener('input', () => { if (!msg.hidden) { msg.hidden = true; inp.removeAttribute('aria-invalid'); } });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
    close = modal(title, h('div', {}, inp, msg), [h('button', { class: 'btn tert', onclick: () => done(null) }, 'Cancel'), h('button', { class: 'btn pri', onclick: ok }, 'Add')], 'small');
    setTimeout(() => { inp.value = ''; inp.focus(); }, 30);
  });
}
function ask(title, placeholder, value = '') {
  return new Promise(res => {
    const inp = h('input', { class: 'inp', value, placeholder });
    let close;
    const done = v => { close(); res(v); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); done(inp.value.trim()); } }); // the key must not go on into the field that has the focus next
    close = modal(title, inp, [h('button', { class: 'btn tert', onclick: () => done(null) }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => done(inp.value.trim()) }, 'OK')], 'small');
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
  });
}
// Text boxes on cards grow with their text. Where the browser can do that itself (field-sizing, see app.css) nothing
// is measured here; elsewhere growAll() measures many boxes with two layouts in total instead of one per box.
const FIELD_SIZING = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('field-sizing', 'content');
function grow(ta) {
  if (FIELD_SIZING && ta.closest('.card')) { ta.style.height = ''; return queueDraw(); }
  if (ta.classList.contains('nhead') || ta.classList.contains('nsub')) { ta.style.height = ''; if (ta.offsetParent) { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; } return queueDraw(); }
  ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; queueDraw();
}
function growAll(root) {
  const list = [...root.querySelectorAll('textarea')];
  if (FIELD_SIZING) { list.forEach(t => { if (t.closest('.card')) t.style.height = ''; else grow(t); }); return queueDraw(); }
  list.forEach(t => { t.style.height = 'auto'; });                  // write
  const hs = list.map(t => t.scrollHeight);                         // read (one layout)
  list.forEach((t, i) => { t.style.height = hs[i] + 'px'; });       // write
  queueDraw();
}
/* #124: every picture that comes in from this device (Add menu, Picture tool, drop, paste, pages, slides, page screenshots)
   goes through shrinkPicture: at most 1600 wide, about 1 MB. Pictures already on boards and in backups are never touched. */
const PIC_MAX = { w: 1600, h: 4800, bytes: 1048576 };
const PIC_KEEP = /^image\/(png|jpe?g|gif|webp|svg\+xml)$/i; // what a card may store as it is (safety.js); anything else is converted
const picDataUrl = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
/** What the first bytes say: does it move (animated WebP or PNG), and does it carry camera details (Exif)? */
async function picHead(file) {
  const b = new Uint8Array(await file.slice(0, 262144).arrayBuffer()), s = new TextDecoder('latin1').decode(b), data = s.indexOf('IDAT'), anim = s.indexOf('acTL');
  return { moves: (s.startsWith('RIFF') && s.slice(8, 16) === 'WEBPVP8X' && !!(b[20] & 2)) || (s.slice(1, 4) === 'PNG' && anim > 0 && (data < 0 || anim < data)), exif: b[0] === 0xFF && b[1] === 0xD8 && s.includes('Exif\0\0') };
}
/** A picture file -> the data: URL to store. Never enlarges; keeps transparency (WebP); GIFs, SVGs and anything that moves stay as
 *  they are; if the smaller copy can't be made or isn't smaller, the original is kept. Throws only when it isn't a readable picture. */
async function shrinkPicture(file, max = PIC_MAX.w) {
  const u = URL.createObjectURL(file), keep = PIC_KEEP.test(file.type);
  try {
    const img = new Image(); await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('not a picture')); img.src = u; });
    const w = img.naturalWidth, hh = img.naturalHeight, head = await picHead(file); // the browser has already turned a photo the right way up
    if (/^image\/(gif|svg\+xml)$/i.test(file.type) || (keep && head.moves)) return await picDataUrl(file);
    if (keep && !head.exif && w <= max && hh <= PIC_MAX.h && file.size <= PIC_MAX.bytes) return await picDataUrl(file);
    let best = null;
    try {
      let k = Math.min(1, max / w, PIC_MAX.h / hh), clear = null;
      for (const [q, less] of [[0.86, 1], [0.76, 1], [0.66, 1], [0.7, 0.8], [0.7, 0.64], [0.7, 0.5]]) {
        const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k * less)); cv.height = Math.max(1, Math.round(hh * k * less));
        const cx = cv.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(img, 0, 0, cv.width, cv.height);
        if (clear === null) { clear = false; if (!/^image\/jpe?g$/i.test(file.type)) { const d = cx.getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) { clear = true; break; } } }
        const out = await new Promise(res => cv.toBlob(res, clear ? 'image/webp' : 'image/jpeg', q)); // a browser that can't write WebP gives a PNG
        if (out && (!best || out.size < best.size)) best = out;
        if (!out || best.size <= PIC_MAX.bytes) break;
      }
    } catch (e) { console.warn('The picture was kept as it is:', e); best = null; }
    if (best && (!keep || best.size < file.size)) return await picDataUrl(best);
    if (!keep) throw new Error('this kind of picture can’t be stored');
    return await picDataUrl(file);
  } finally { URL.revokeObjectURL(u); }
}
/** Choose one picture for a page or a slide; `use(src)` gets it, already shrunk. */
function choosePicture(use) {
  const inp = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp' });
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f || videoTip([f])) return;
    let src; try { src = await shrinkPicture(f); } catch { return toast('Could not read ' + f.name); }
    if (src.length > 11e6) return toast('That picture is too big (8 MB at most).'); // only a GIF or a picture that could not be made smaller
    use(src);
  };
  inp.click();
}
const isVideoFile = f => /^video\//.test(f.type) || /\.(mp4|m4v|mov|webm|mkv|avi|wmv)$/i.test(f.name || '');
/** #124: video files are never stored. Says so once, and offers the link instead. True when there was a video among the files. */
function videoTip(files) {
  if (![...files].some(isVideoFile)) return false;
  const board = !document.body.classList.contains('toolmode');
  toast('Videos aren’t stored here. Add a link instead.', board ? 'Add link' : null, () => addAtPoint(viewCenter(), 'video'), 7000);
  return true;
}
/* #124: a picture that isn't on this device. Cards, pages and slides name a stored picture as "asset:<hash>"; when this
   device doesn't have it, a calm placeholder says so, and the picture takes its place as soon as it arrives. */
const PIC_MISSING = 'Picture is on your other device';
const isPicRef = v => typeof v === 'string' && /^asset:[0-9a-f]{64}$/.test(v);
/** What an <img> can show for a stored picture value: references become the picture itself, or null when it isn't here. */
const picSrc = v => isPicRef(v) ? assetSrc(v) : v;
const picReady = () => !!ENGINE || DK_ASSETS.size > 0; // the pictures on this device are known (nothing is still loading)
/** The picture, or its placeholder. `make(src)` builds the <img>; `alt` is its description, if it has one. */
function pictureEl(v, make, alt) {
  const src = picSrc(v); if (src) return make(src);
  if (isPicRef(v) && !picReady() && store.tools) { // still loading: an empty box, never the message
    const wait = h('div', { class: 'dkmiss picwait', 'aria-hidden': 'true' });
    store.tools.allAssets().then(a => { DK_ASSETS = a; const s = assetSrc(v); wait.replaceWith(s ? make(s) : missingPicture(v, make, alt)); }, () => wait.replaceWith(missingPicture(v, make, alt)));
    return wait;
  }
  return missingPicture(v, make, alt);
}
function missingPicture(v, make, alt) {
  const el = h('div', { class: 'dkmiss picmiss', role: 'img', 'aria-label': PIC_MISSING + (alt ? ': ' + alt : '') }, lic('image'), h('span', {}, PIC_MISSING));
  if (isPicRef(v)) { el.dataset.ref = v; el._make = make; }
  return el;
}
/** After a save or an import: placeholders whose picture is here now become the picture. */
function fillPictures() {
  const got = [...document.querySelectorAll('.picmiss[data-ref]')].filter(e => e._make && assetSrc(e.dataset.ref)); if (!got.length) return;
  const refs = new Set(got.map(e => e.dataset.ref));
  for (const c of Object.values(S.cards)) if (refs.has(c.src)) c.src = assetSrc(c.src);
  got.forEach(e => e.replaceWith(e._make(assetSrc(e.dataset.ref))));
}
function bookmarkletCode() {
  const base = BASE.replace(/'/g, '%27');
  // Reads the page's title, preview picture (og:image) and description, then opens the Save window.
  return `javascript:(function(){var d=document,E=encodeURIComponent,q=function(s){var e=d.querySelector(s);return e?(e.getAttribute('content')||''):''};var i=q('meta[property="og:image"]')||q('meta[property="og:image:url"]')||q('meta[name="twitter:image"]')||q('meta[name="twitter:image:src"]');try{if(i)i=new URL(i,location.href).href}catch(x){i=''}var ds=q('meta[property="og:description"]')||q('meta[name="description"]')||q('meta[name="twitter:description"]');if(!ds){var p=d.querySelector('article p,main p,p');ds=p?p.innerText:''}var u='${base}?save=1&url='+E(location.href)+'&title='+E(d.title||q('meta[property="og:title"]'))+'&text='+E(String(getSelection()).slice(0,1500))+'&img='+E(i.slice(0,1500))+'&desc='+E(ds.slice(0,500));var w=window.open(u,'saveme','width=460,height=700,left='+Math.max(0,screen.width-500)+',top=60');if(!w)location.href=u;})();`;
}

/* #80: a button says it worked. A button with words crossfades to "Copied ✓" (or the word given) for 1.5 s, then back;
   an icon button (or the status chip) gets a small label under it for 1.5 s. Both are announced to screen readers. */
function doneFlash(btn, text, ms = 1500) {
  if (!btn || !btn.isConnected || !btn.getClientRects().length) return toast(text); // the button has gone (a closed menu): a short message instead
  const fade = (el, out) => typeof motionOK === 'function' && motionOK() ? el.animate(out ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' }).finished.catch(() => {}) : Promise.resolve();
  if (!btn.querySelector('*') && btn.textContent.trim()) { // words only: swap them
    if (btn._done) { clearTimeout(btn._done.t); } else btn._done = { was: btn.textContent, w: btn.style.minWidth };
    const d = btn._done; btn.style.minWidth = Math.max(btn.offsetWidth, parseFloat(d.w) || 0) + 'px'; btn.setAttribute('aria-live', 'polite');
    fade(btn, true).then(() => { btn.textContent = text; fade(btn, false); });
    d.t = setTimeout(() => fade(btn, true).then(() => { btn.textContent = d.was; btn.style.minWidth = d.w; btn.removeAttribute('aria-live'); btn._done = null; fade(btn, false); }), ms);
    return;
  }
  document.querySelectorAll('.donetip').forEach(t => { if (t._for === btn) t.remove(); });
  const r = btn.getBoundingClientRect(), up = r.bottom + 40 > innerHeight;
  const tip = h('div', { class: 'donetip' + (up ? ' up' : ''), role: 'status' }, text); tip._for = btn;
  tip.style.left = Math.round(Math.min(innerWidth - 60, Math.max(60, r.left + r.width / 2))) + 'px'; tip.style.top = Math.round(up ? r.top - 6 : r.bottom + 6) + 'px';
  document.body.append(tip); fade(tip, false);
  setTimeout(() => fade(tip, true).then(() => tip.remove()), ms);
}
