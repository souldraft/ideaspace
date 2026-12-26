// The one gate for v2 data coming from outside (files, links, clips, CLI, MCP). Returns a clean copy or null.
// Rules: ids are short safe strings, links are http(s), pictures are http(s), data:image or asset refs,
// colours are real colours, numbers are finite and in range, strings and lists are capped,
// unknown fields are dropped (except inside `ext`, which keeps only plain values), prototype keys never pass.
import { NODE_TYPES, ID_RE, LIMITS, isAssetRef } from './types.js';

const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const str = (v, max = LIMITS.short) => typeof v === 'string' ? v.slice(0, max) : undefined;
const num = (v, lim = LIMITS.coord) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= lim ? v : undefined;
const bool = v => typeof v === 'boolean' ? v : undefined;
const id = v => typeof v === 'string' && ID_RE.test(v) ? v : undefined;
export const safeUrl = v => typeof v === 'string' && /^https?:\/\//i.test(v) && v.length <= LIMITS.url ? v : undefined;
export const safeImage = v => safeUrl(v) || (typeof v === 'string' && /^data:image\/(png|jpe?g|gif|webp|svg\+xml|avif|bmp);/i.test(v) ? v : undefined) || (isAssetRef(v) && /^asset:[0-9a-f]{64}$/.test(v) ? v : undefined);
export const safeColor = v => typeof v === 'string' && v.length <= 40 && (v === '' || /^#[0-9a-f]{3,8}$/i.test(v) || /^[a-z]{3,20}$/i.test(v) || /^(rgb|hsl)a?\([\d.,%\s/-]+\)$/i.test(v)) ? v : undefined;
const set = (o, k, v) => { if (v !== undefined) o[k] = v; };

/** Plain JSON values only (no functions, no prototype keys), depth- and size-capped. */
export function plain(v, depth = 0) {
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'string') return v.slice(0, LIMITS.text);
  if (depth > 6) return undefined;
  if (Array.isArray(v)) return v.slice(0, LIMITS.points).map(x => plain(x, depth + 1)).filter(x => x !== undefined);
  if (typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) { if (BAD_KEYS.has(k)) continue; const y = plain(x, depth + 1); if (y !== undefined) o[k] = y; } return o; }
  return undefined;
}

const STYLE_CHECK = {
  color: safeColor, textColor: safeColor, stroke: safeColor, fill: safeColor,
  font: v => ['hand', 'sans', 'mono', 'serif'].includes(v) ? v : undefined,
  textSize: v => num(v, 400), fontSize: v => num(v, 400), opacity: v => num(v, 1), z: v => num(v, 1e9), strokeWidth: v => num(v, 100),
  align: v => ['left', 'center', 'right'].includes(v) ? v : undefined, sketch: bool, bold: bool, dash: v => bool(v) ?? str(v, 20),
};

function content(type, c = {}) {
  const o = {};
  const text = k => set(o, k, str(c[k], LIMITS.text)), short = k => set(o, k, str(c[k]));
  switch (type) {
    case 'note': short('heading'); short('sub'); text('text'); break;
    case 'link': set(o, 'url', safeUrl(c.url)); short('pageTitle'); text('desc'); set(o, 'image', safeImage(c.image)); short('heading'); short('sub'); text('note'); set(o, 'previewTried', c.previewTried === 1 || c.previewTried === true ? c.previewTried : undefined); break;
    case 'todo': short('title'); if (Array.isArray(c.items)) o.items = c.items.slice(0, LIMITS.items).filter(i => i && typeof i === 'object').map(i => { const it = {}; set(it, 'id', id(i.id)); set(it, 'text', str(i.text)); set(it, 'done', bool(i.done)); return it; }); break;
    case 'image': case 'model': set(o, 'image', safeImage(c.image)); short('heading'); short('sub'); short('caption'); short('title'); break;
    case 'text': text('text'); break;
    case 'shape': set(o, 'kind', ['rect', 'diamond', 'ellipse'].includes(c.kind) ? c.kind : 'rect'); text('text'); break;
    case 'frame': short('title'); set(o, 'role', c.role === 'group' ? 'group' : 'slide'); set(o, 'transition', ['move', 'dissolve', 'push', 'none'].includes(c.transition) ? c.transition : undefined); text('notes'); break;
    case 'draw': if (Array.isArray(c.points)) o.points = c.points.slice(0, LIMITS.points).filter(p => Array.isArray(p) && p.length >= 2).map(p => [num(p[0]) ?? 0, num(p[1]) ?? 0]); set(o, 'vw', num(c.vw)); set(o, 'vh', num(c.vh)); break;
  }
  return o;
}

export function validateNode(n) {
  if (!n || typeof n !== 'object' || !id(n.id) || !NODE_TYPES.includes(n.type)) return null;
  const o = { id: n.id, type: n.type };
  set(o, 'boardId', id(n.boardId)); o.parentId = id(n.parentId) ?? null;
  for (const k of ['order', 'x', 'y', 'w', 'h']) set(o, k, num(n[k]));
  for (const k of ['createdAt', 'updatedAt', 'deletedAt']) set(o, k, num(n[k], 1e14));
  if (n.deletedAt === true) o.deletedAt = Date.now();
  set(o, 'locked', bool(n.locked));
  o.content = content(n.type, n.content && typeof n.content === 'object' ? n.content : {});
  o.style = {}; if (n.style && typeof n.style === 'object') for (const [k, f] of Object.entries(STYLE_CHECK)) set(o.style, k, f(n.style[k]));
  o.tags = Array.isArray(n.tags) ? [...new Set(n.tags.filter(t => typeof t === 'string').map(t => t.toLowerCase().slice(0, 30)))].slice(0, 50) : [];
  if (n.ext && typeof n.ext === 'object') { const e = plain(n.ext); for (const k of ['img', 'src']) if (k in e) { const s = safeImage(e[k]); if (s) e[k] = s; else delete e[k]; } if (Object.keys(e).length) o.ext = e; }
  return o;
}

export function validateEdge(e) {
  if (!e || typeof e !== 'object' || !id(e.id) || !id(e.from) || !id(e.to)) return null;
  const o = { id: e.id, from: e.from, to: e.to };
  set(o, 'boardId', id(e.boardId)); set(o, 'label', str(e.label));
  if (e.bend && typeof e.bend === 'object') o.bend = { dx: num(e.bend.dx) ?? 0, dy: num(e.bend.dy) ?? 0 };
  o.style = {}; const s = e.style || {};
  set(o.style, 'color', safeColor(s.color)); set(o.style, 'head', ['end', 'both', 'none'].includes(s.head) ? s.head : undefined);
  set(o.style, 'dash', bool(s.dash) ?? str(s.dash, 20)); set(o.style, 'straight', bool(s.straight)); set(o.style, 'elbow', bool(s.elbow)); set(o.style, 'width', num(s.width, 50));
  if (e.ext && typeof e.ext === 'object') { const x = plain(e.ext); if (Object.keys(x).length) o.ext = x; }
  return o;
}

export function validateBoard(b) {
  if (!b || typeof b !== 'object' || !id(b.id)) return null;
  const o = { id: b.id, spaceId: id(b.spaceId) ?? null, parentId: id(b.parentId) ?? null };
  set(o, 'title', str(b.title, 200)); set(o, 'icon', str(b.icon, 16)); set(o, 'color', safeColor(b.color)); set(o, 'order', num(b.order));
  set(o, 'root', bool(b.root)); set(o, 'createdAt', num(b.createdAt, 1e14));
  if (b.background && typeof b.background === 'object') o.background = plain(b.background);
  return o;
}

export function validateSpace(s) {
  if (!s || typeof s !== 'object' || !id(s.id)) return null;
  const o = { id: s.id, name: str(s.name, 80) || 'Space', order: num(s.order) ?? 0 };
  if (s.ext && typeof s.ext === 'object') { const x = plain(s.ext); if (Object.keys(x).length) o.ext = x; }
  return o;
}

export function validateAsset(a) {
  if (!a || typeof a !== 'object' || typeof a.hash !== 'string' || !/^[0-9a-f]{64}$/.test(a.hash)) return null;
  const data = typeof a.data === 'string' && /^data:image\/[a-z0-9.+-]+[;,]/i.test(a.data) ? a.data : undefined;
  if (!data) return null;
  return { hash: a.hash, mime: str(a.mime, 80) || 'image/png', size: num(a.size, 1e9) ?? data.length, data };
}

/** A whole v2 document (as in a file): every record validated, edges kept only if both ends exist. */
export function validateDoc(d) {
  if (!d || typeof d !== 'object') return null;
  const arr = k => Array.isArray(d[k]) ? d[k] : [];
  const nodes = arr('nodes').slice(0, LIMITS.nodes).map(validateNode).filter(Boolean);
  const ids = new Set(nodes.map(n => n.id));
  return {
    spaces: arr('spaces').map(validateSpace).filter(Boolean),
    boards: arr('boards').map(validateBoard).filter(Boolean),
    nodes,
    edges: arr('edges').map(validateEdge).filter(e => e && ids.has(e.from) && ids.has(e.to)),
    assets: arr('assets').map(validateAsset).filter(Boolean),
    templates: arr('templates').filter(t => t && typeof t === 'object').map(t => ({ id: id(t.id) || 'tpl', order: num(t.order) ?? 0, v1: plain(t.v1) })),
  };
}
