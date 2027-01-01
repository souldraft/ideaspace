// Ideaspace — checks for everything that comes from a file, link, backup or paste. Loaded as a classic script, in order, by index.html (all files share one global scope).
/* --- Safety: everything that comes from a file, a share link, a backup or (later) the AI goes through these --- */
const ID_RE = /^[\w-]{1,64}$/;
const CARD_TYPES = ['note', 'link', 'todo', 'image', 'board', 'shape', 'frame', 'draw'];
// a colour is a #hex code, a plain colour/palette name, or rgb()/hsl() with numbers — nothing else (no expression(), var(), url())
const safeColor = v => typeof v === 'string' && v.length <= 40 && (v === '' || /^#[0-9a-f]{3,8}$/i.test(v) || /^[a-z]{3,20}$/i.test(v) || /^(rgb|hsl)a?\([\d.,%\s/-]+\)$/i.test(v)) ? v : undefined;
const safeImg = v => typeof v === 'string' && (safeUrl(v) || /^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=\s]+$/.test(v) || /^asset:[0-9a-f]{64}$/.test(v)) ? v : undefined;
// (an "asset:" reference only names a picture kept on some device; it is never used as an address, #124)
const num = (v, lo = -1e7, hi = 1e7) => typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined;
// #146: the same numbers as LIMITS in js/model/types.js. They only stop a damaged or harmful file: your own work, also a very
// long note or list, comes back whole from a backup, a file or a live session.
const CARD_LIMITS = { text: 2000000, short: 50000, items: 20000, points: 500000, url: 20000 };
function sanitizeCard(c, keepTrash) {
  if (!c || typeof c !== 'object' || Array.isArray(c) || !ID_RE.test(String(c.id || '')) || !CARD_TYPES.includes(c.type)) return null;
  const out = {};
  for (const [k, v] of Object.entries(c)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype' || (k === 'trashed' && !keepTrash)) continue;
    if (k === 'id' || k === 'board') { if (typeof v === 'string' && ID_RE.test(v)) out[k] = v; continue; }
    if (k === 'url') { const u = safeUrl(v); if (u && u.length <= CARD_LIMITS.url) out.url = u; continue; }
    if (k === 'img' || k === 'src') { const u = safeImg(v); if (u) out[k] = u; continue; }
    if (/colou?r|fill|stroke|^gc$|bg/i.test(k)) { const col = safeColor(v); if (col !== undefined) out[k] = col; continue; }
    if (k === 'items') { if (Array.isArray(v)) out.items = v.slice(0, CARD_LIMITS.items).filter(i => i && typeof i === 'object').map(i => ({ id: ID_RE.test(String(i.id)) ? String(i.id) : uid(), t: String(i.t == null ? '' : i.t).slice(0, CARD_LIMITS.short), d: !!i.d })); continue; }
    if (k === 'pts') { if (Array.isArray(v)) out.pts = v.slice(0, CARD_LIMITS.points).filter(p => Array.isArray(p) && p.length >= 2).map(p => [num(p[0]) || 0, num(p[1]) || 0]); continue; }
    if (k === 'la') { if (v && typeof v === 'object' && !Array.isArray(v)) { const la = {}; for (const [n, al] of Object.entries(v).slice(0, 5000)) if (/^(title|sub|\d{1,6})$/.test(n) && ['left', 'center', 'right'].includes(al)) la[n] = al; if (Object.keys(la).length) out.la = la; } continue; } // #181
    if (k === 'bend') { if (v && typeof v === 'object') out.bend = { dx: num(v.dx) || 0, dy: num(v.dy) || 0 }; continue; }
    if (typeof v === 'number') { const n = num(v, -1e13, 1e13); if (n !== undefined) out[k] = n; }
    else if (typeof v === 'boolean') out[k] = v;
    else if (typeof v === 'string') out[k] = v.slice(0, CARD_LIMITS.text);
    // objects, arrays and functions in unknown fields are dropped
  }
  if (out.type === 'todo' && !out.items) out.items = [];
  if (out.type === 'draw' && !out.pts) return null;
  ['x', 'y'].forEach(k => { if (out[k] == null) out[k] = 0; });
  return out;
}
const LINE_WIDTHS = [1, 4];
function sanitizeConn(k) {
  if (!k || typeof k !== 'object' || !ID_RE.test(String(k.from || '')) || !ID_RE.test(String(k.to || ''))) return null;
  const out = { id: ID_RE.test(String(k.id || '')) ? k.id : uid(), from: k.from, to: k.to, head: ['end', 'both', 'none'].includes(k.head) ? k.head : 'end' };
  const col = safeColor(k.color); if (col) out.color = col;
  if (typeof k.label === 'string' && k.label) out.label = k.label.slice(0, 80);
  ['dash', 'straight', 'elbow'].forEach(f => { if (k[f] === true) out[f] = true; });
  if (LINE_WIDTHS.includes(k.width)) out.width = k.width; // #47: thin or thick; no width is the normal line
  if (k.bend && typeof k.bend === 'object') out.bend = { dx: num(k.bend.dx) || 0, dy: num(k.bend.dy) || 0 };
  return out;
}
