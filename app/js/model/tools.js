// The five tools (step 2): Board, Map, Outline, Page, Slides. Each has its own documents and schema; they are
// connected only by reference (links, and slide items that keep a snapshot of their source). No DOM.
// See docs/five-tools-plan.md §3. Board documents are today's boards/nodes/edges and are validated in validate.js.
import { ID_RE, LIMITS } from './types.js';
import { plain, safeColor, safeImage, safeUrl } from './validate.js';

export const TOOLS = ['board', 'map', 'outline', 'page', 'slides'];
/** IndexedDB store (and file key) for each tool's documents. Board lives in boards + nodes + edges. */
export const TOOL_STORE = { map: 'maps', outline: 'outlines', page: 'pages', slides: 'decks' };
export const TOOL_STORES = Object.values(TOOL_STORE);
export const LINK_MODES = ['send', 'embed', 'copy'];

export const MAP_KINDS = ['mind', 'flow'];
export const MAP_DIRECTIONS = ['right', 'down', 'radial'];
/** Map toolbar (step 2.10): node shapes, connector styles. */
export const MAP_SHAPES = ['rect', 'rounded', 'diamond', 'circle', 'terminal'];
export const MAP_CURVES = ['curved', 'straight', 'elbow'];
export const OUTLINE_KINDS = ['text', 'todo', 'heading'];
export const PAGE_TEMPLATES = ['blank', 'portfolio', 'presentation', 'notes', 'sop'];
export const PAGE_BLOCKS = ['h1', 'h2', 'h3', 'p', 'list', 'todo', 'quote', 'image', 'divider', 'callout', 'table', 'embed', 'sticky', 'columns', 'link', 'code'];
export const STICKY_COLORS = ['yellow', 'pink', 'green', 'blue'];
export const PAGE_WIDTHS = ['normal', 'wide'];
/** #122: a background's texture on a map, a page or a slide (plain is not stored). */
export const TEXTURES = ['dots', 'grid', 'lines', 'plain', 'paper', 'grain'];
export const DECK_SIZES = ['16:9', '4:3', '1:1', 'A4'];
export const TRANSITIONS = ['none', 'fade', 'slide', 'zoom'];
export const TOOL_LIMITS = { mapNodes: 50000, outlineItems: 100000, depth: 12, blocks: 50000, slides: 5000, items: 5000, rows: 20000, cols: 500, notes: 500, mentions: 500, strokes: 20000, strokePoints: 40000, labels: 5000, groups: 2000 };

const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const str = (v, max = LIMITS.short) => typeof v === 'string' ? v.slice(0, max) : undefined;
const text = v => str(v, LIMITS.text);
const num = (v, lim = LIMITS.coord) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= lim ? v : undefined;
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi ? v : undefined;
const bool = v => typeof v === 'boolean' ? v : undefined;
const id = v => typeof v === 'string' && ID_RE.test(v) ? v : undefined;
const pick = (v, list) => list.includes(v) ? v : undefined;
const set = (o, k, v) => { if (v !== undefined) o[k] = v; };
const arr = (v, max) => Array.isArray(v) ? v.slice(0, max) : [];
const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined; // a calendar day, yyyy-mm-dd
const tags = v => Array.isArray(v) ? [...new Set(v.filter(t => typeof t === 'string').map(t => t.toLowerCase().trim().slice(0, 30)).filter(Boolean))].slice(0, 50) : [];
/** Unique ids within one list: a repeated id is dropped (the first wins). */
const uniq = list => { const seen = new Set(); return list.filter(x => x && !seen.has(x.id) && seen.add(x.id)); };

/** Fields every tool document has. */
function base(d) {
  if (!d || typeof d !== 'object' || !id(d.id)) return null;
  const o = { id: d.id, title: str(d.title, 200) ?? '', spaceId: id(d.spaceId) ?? null, tags: tags(d.tags), rev: int(d.rev, 0, 1e14) ?? 0 };
  set(o, 'createdAt', num(d.createdAt, 1e14)); set(o, 'updatedAt', num(d.updatedAt, 1e14)); set(o, 'deletedAt', num(d.deletedAt, 1e14));
  if (d.ext && typeof d.ext === 'object') { const e = plain(d.ext); if (Object.keys(e).length) o.ext = e; }
  return o;
}

/* ---------- Map: a flow or a mind map ---------- */
/** #29: where an idea links to: a web or mail address { url }, or a card { card, board?, title? } (a board and a space too:
 *  their id is in `card`). The card may be gone: that is shown when the link is used. Anything else is dropped. */
const mailUrl = v => typeof v === 'string' && v.length <= 4000 && /^mailto:[^\s<>"'\\@]+@[^\s<>"'\\@]+$/i.test(v) ? v : undefined;
export function mapLink(l) {
  if (!l || typeof l !== 'object' || Array.isArray(l)) return undefined;
  if (l.url !== undefined) { const url = safeUrl(l.url) ?? mailUrl(l.url); return url ? { url } : undefined; }
  const card = id(l.card); if (!card) return undefined;
  const o = { card }; set(o, 'board', id(l.board)); set(o, 'title', str(l.title, 200)); return o;
}
export function validateMap(d) {
  const o = base(d); if (!o) return null;
  o.kind = pick(d.kind, MAP_KINDS) ?? 'mind'; o.direction = pick(d.direction, MAP_DIRECTIONS) ?? 'right';
  const nodes = {};
  const src = d.nodes && typeof d.nodes === 'object' && !Array.isArray(d.nodes) ? d.nodes : {};
  for (const [k, n] of Object.entries(src).slice(0, TOOL_LIMITS.mapNodes)) {
    if (BAD_KEYS.has(k) || !id(k) || !n || typeof n !== 'object') continue;
    const m = { text: str(n.text, LIMITS.short) ?? '' };
    set(m, 'note', text(n.note)); set(m, 'color', safeColor(n.color)); set(m, 'collapsed', bool(n.collapsed));
    set(m, 'x', num(n.x)); set(m, 'y', num(n.y)); set(m, 'shape', pick(n.shape, MAP_SHAPES));
    set(m, 'link', mapLink(n.link)); // #29: only there when the idea has one
    nodes[k] = m;
  }
  o.nodes = nodes;
  o.edges = uniq(arr(d.edges, TOOL_LIMITS.mapNodes * 2).map(e => {
    if (!e || !id(e.id) || !nodes[e.from] || !nodes[e.to] || e.from === e.to) return null;
    const x = { id: e.id, from: e.from, to: e.to }; set(x, 'label', str(e.label, 200));
    if (e.style && typeof e.style === 'object') { const s = {}; set(s, 'color', safeColor(e.style.color)); set(s, 'dash', bool(e.style.dash)); set(s, 'curve', pick(e.style.curve, MAP_CURVES)); set(s, 'width', int(e.style.width, 1, 12)); if (Object.keys(s).length) x.style = s; }
    return x;
  }));
  set(o, 'rootId', nodes[d.rootId] ? d.rootId : undefined);
  // step 2.10: group boxes (drawn around their ideas), free labels and pen strokes (map coordinates), a background
  const groups = uniq(arr(d.groups, TOOL_LIMITS.groups).map(g => {
    if (!g || !id(g.id)) return null;
    const members = [...new Set(arr(g.members, TOOL_LIMITS.mapNodes).filter(k => typeof k === 'string' && nodes[k] && !BAD_KEYS.has(k)))]; if (!members.length) return null;
    const x = { id: g.id, members }; set(x, 'label', str(g.label, 200)); set(x, 'color', safeColor(g.color)); return x;
  }));
  if (groups.length) o.groups = groups;
  const labels = uniq(arr(d.labels, TOOL_LIMITS.labels).map(l => {
    if (!l || !id(l.id) || num(l.x) === undefined || num(l.y) === undefined) return null;
    const x = { id: l.id, text: str(l.text, 500) ?? '', x: l.x, y: l.y }; set(x, 'size', int(l.size, 10, 96)); set(x, 'color', safeColor(l.color)); return x;
  }));
  if (labels.length) o.labels = labels;
  const ink = uniq(arr(d.ink, TOOL_LIMITS.strokes).map(k => {
    if (!k || !id(k.id) || [k.x, k.y].some(v => num(v) === undefined) || !(num(k.w) > 0) || !(num(k.h) > 0) || !Array.isArray(k.points)) return null;
    const pts = k.points.slice(0, TOOL_LIMITS.strokePoints).map(v => int(v, 0, 1000)); if (pts.length < 4 || pts.length % 2 || pts.some(v => v === undefined)) return null;
    const x = { id: k.id, x: k.x, y: k.y, w: k.w, h: k.h, points: pts }; set(x, 'color', safeColor(k.color)); set(x, 'width', int(k.width, 1, 60)); return x;
  }));
  if (ink.length) o.ink = ink;
  set(o, 'background', safeColor(d.background)); set(o, 'texture', pick(d.texture, TEXTURES));
  return o;
}

/* ---------- Outline: a flat list with depth (drafts, schedules, to-dos, notes) ---------- */
export function validateOutline(d) {
  const o = base(d); if (!o) return null;
  let prev = -1;
  o.items = uniq(arr(d.items, TOOL_LIMITS.outlineItems).map(it => {
    if (!it || !id(it.id)) return null;
    // depth can only go one deeper than the line above, so the tree is always well formed
    const depth = Math.min(int(it.depth, 0, TOOL_LIMITS.depth) ?? 0, prev + 1); prev = depth;
    const x = { id: it.id, text: str(it.text, LIMITS.text) ?? '', depth, kind: pick(it.kind, OUTLINE_KINDS) ?? 'text' };
    if (x.kind === 'todo') x.done = it.done === true;
    if (x.kind === 'heading') set(x, 'level', pick(it.level, [2, 3])); // #125: no level = heading 1, as before
    if (x.kind === 'text' && it.num === true) x.num = true; // a numbered line; its number is worked out from its place
    set(x, 'due', date(it.due)); const t = tags(it.tags); if (t.length) x.tags = t;
    return x;
  }));
  return o;
}

/* ---------- Page: blocks in a column (step A); free layout comes later (step B) ---------- */
/** #28: a block's footnotes: { id, text, url?, card?, board? }. The words and the address are the footnote's own copy; card is
 *  the link card they came from (it may be gone). One with no words and no address is dropped. */
function pageNotes(v) {
  const list = uniq(arr(v, TOOL_LIMITS.notes).map(n => {
    if (!n || typeof n !== 'object' || !id(n.id)) return null;
    const o = { id: n.id, text: str(n.text) ?? '' }; set(o, 'url', safeUrl(n.url)); if (!o.text && !o.url) return null;
    set(o, 'card', id(n.card)); if (o.card) set(o, 'board', id(n.board)); return o;
  }));
  return list.length ? list : undefined;
}
/** #27: the cards and boards a block mentions, each { card, board?, title? } like an idea's link in a map; one of each. */
function pageMentions(v) {
  const seen = new Set(), list = arr(v, TOOL_LIMITS.mentions).map(m => (m && typeof m === 'object' && m.url === undefined ? mapLink(m) : undefined)).filter(m => m && !seen.has(m.card) && seen.add(m.card));
  return list.length ? list : undefined;
}
function block(b) {
  if (!b || !id(b.id)) return null;
  const type = pick(b.type, PAGE_BLOCKS); if (!type) return null;
  const x = { id: b.id, type };
  switch (type) {
    case 'h1': case 'h2': case 'h3': case 'p': case 'quote': case 'callout': case 'sticky': case 'code': x.text = text(b.text) ?? ''; break;
    case 'columns': { const c = arr(b.cols, 3).map(s => (typeof s === 'string' ? s : '').slice(0, LIMITS.text)); while (c.length < 2) c.push(''); x.cols = c; break; } // 2 or 3 columns of text
    case 'list': x.ordered = b.ordered === true; x.items = arr(b.items, LIMITS.items).filter(s => typeof s === 'string').map(s => s.slice(0, LIMITS.short)); break;
    case 'todo': x.items = arr(b.items, LIMITS.items).filter(i => i && typeof i === 'object').map(i => ({ t: str(i.t) ?? '', d: i.d === true })); break;
    case 'image': set(x, 'src', safeImage(b.src)); set(x, 'caption', str(b.caption)); set(x, 'alt', str(b.alt, 400)); break;
    case 'divider': break;
    case 'table': x.rows = arr(b.rows, TOOL_LIMITS.rows).filter(Array.isArray).map(r => r.slice(0, TOOL_LIMITS.cols).map(c => (typeof c === 'string' ? c : '').slice(0, LIMITS.short))); break;
    case 'embed': { const r = ref(b.ref); if (!r) return null; x.ref = r; break; } // live, read-only: no snapshot
  }
  if (type === 'callout') set(x, 'tone', pick(b.tone, ['note', 'tip', 'warn']));
  if (type === 'sticky') x.color = pick(b.color, STICKY_COLORS) ?? 'yellow';
  if (type === 'link') { x.text = str(b.text) ?? ''; x.kind = pick(b.kind, ['web', 'speckle']) ?? 'web'; } // a link card; it opens in a new tab, nothing is loaded into the page
  if (['h1', 'h2', 'h3', 'p', 'quote', 'callout', 'sticky'].includes(type)) set(x, 'align', pick(b.align, ['center', 'right']));
  set(x, 'url', safeUrl(b.url));
  if (type !== 'divider') { set(x, 'notes', pageNotes(b.notes)); set(x, 'mentions', pageMentions(b.mentions)); } // only there when the block has some
  return x;
}
export function validatePage(d) {
  const o = base(d); if (!o) return null;
  o.template = pick(d.template, PAGE_TEMPLATES) ?? 'blank';
  const p = d.props && typeof d.props === 'object' ? d.props : {}, props = {};
  set(props, 'version', str(p.version, 40)); set(props, 'owner', str(p.owner, 120)); set(props, 'reviewDate', date(p.reviewDate));
  set(props, 'status', pick(p.status, ['draft', 'in review', 'approved', 'retired']));
  o.props = props;
  o.blocks = uniq(arr(d.blocks, TOOL_LIMITS.blocks).map(block));
  set(o, 'background', safeColor(d.background)); set(o, 'texture', pick(d.texture, TEXTURES)); set(o, 'width', pick(d.width, PAGE_WIDTHS)); // the page's colour and width (Page toolbar)
  if (d.layout && typeof d.layout === 'object') o.layout = plain(d.layout); // step B; kept as plain data until then
  return o;
}

/* ---------- references (Slides items, Page embeds, links) ---------- */
/** Where something comes from: a tool, a document in it, and optionally a part (a group, branch, item or block id). */
export function ref(r) {
  if (!r || typeof r !== 'object' || !pick(r.tool, TOOLS) || !id(r.doc)) return null;
  const o = { tool: r.tool, doc: r.doc }; set(o, 'part', id(r.part)); return o;
}
/** A stored copy of the source at the time it was sent: plain data drawn by the source tool's static renderer. */
function snapshot(s) {
  if (!s || typeof s !== 'object') return undefined;
  const o = plain(s);
  // pictures inside a snapshot must still be safe picture addresses
  const clean = v => { if (Array.isArray(v)) return v.map(clean); if (v && typeof v === 'object') { for (const k of Object.keys(v)) { if (k === 'src' || k === 'image') { const s2 = safeImage(v[k]); if (s2) v[k] = s2; else delete v[k]; } else v[k] = clean(v[k]); } } return v; };
  return clean(o);
}

/* ---------- Slides: a deck of slides; items are made here (own) or refer to a source (ref + snapshot) ---------- */
function item(it) {
  if (!it || !id(it.id)) return null;
  const x = { id: it.id, x: num(it.x) ?? 0, y: num(it.y) ?? 0, w: num(it.w, 1e5) ?? 200, h: num(it.h, 1e5) ?? 100 };
  if (it.ref && typeof it.ref === 'object') {
    const r = ref(it.ref); if (!r) return null;
    r.snapshot = snapshot(it.ref.snapshot) ?? null; r.srcRev = int(it.ref.srcRev, 0, 1e14) ?? 0 /* a counter, or a source's updatedAt (ms) */; r.takenAt = num(it.ref.takenAt, 1e14) ?? 0;
    x.ref = r;
  } else if (it.own && typeof it.own === 'object') {
    const t = pick(it.own.type, ['text', 'heading', 'image', 'shape', 'list', 'sticky', 'ink']); if (!t) return null;
    const own = { type: t }; set(own, 'text', text(it.own.text)); set(own, 'src', safeImage(it.own.src));
    // shapes and strokes (step 2.10): kind, and points as a flat list x0,y0,x1,y1… on a 0–1000 grid of the item's box
    if (t === 'shape') set(own, 'kind', pick(it.own.kind, ['rect', 'ellipse', 'line', 'arrow']));
    if (t === 'ink') set(own, 'kind', pick(it.own.kind, ['pen', 'highlight']) ?? 'pen');
    if ((t === 'ink' || t === 'shape') && Array.isArray(it.own.points)) { const pts = it.own.points.slice(0, TOOL_LIMITS.strokePoints).map(v => int(v, 0, 1000)); if (pts.length >= 4 && pts.length % 2 === 0 && pts.every(v => v != null)) own.points = pts; }
    if (t === 'ink' && !own.points) return null;
    set(own, 'items', Array.isArray(it.own.items) ? it.own.items.filter(s => typeof s === 'string').slice(0, LIMITS.items).map(s => s.slice(0, LIMITS.short)) : undefined);
    if (it.own.style && typeof it.own.style === 'object') { const s = {}; set(s, 'color', safeColor(it.own.style.color)); set(s, 'fill', safeColor(it.own.style.fill)); set(s, 'size', num(it.own.style.size, 400)); set(s, 'align', pick(it.own.style.align, ['left', 'center', 'right'])); set(s, 'bold', bool(it.own.style.bold)); set(s, 'width', num(it.own.style.width, 60)); if (Object.keys(s).length) own.style = s; }
    x.own = own;
  } else return null;
  return x;
}
export function validateDeck(d) {
  const o = base(d); if (!o) return null;
  o.size = pick(d.size, DECK_SIZES) ?? '16:9'; o.frozen = d.frozen === true;
  o.slides = uniq(arr(d.slides, TOOL_LIMITS.slides).map(s => {
    if (!s || !id(s.id)) return null;
    const x = { id: s.id, items: uniq(arr(s.items, TOOL_LIMITS.items).map(item)) };
    set(x, 'title', str(s.title, 200)); set(x, 'notes', text(s.notes)); set(x, 'transition', pick(s.transition, TRANSITIONS));
    set(x, 'background', safeColor(s.background)); set(x, 'texture', pick(s.texture, TEXTURES));
    return x;
  }));
  return o;
}

/* ---------- links: who uses what (backlinks, "copied from…") ---------- */
export function validateLink(l) {
  if (!l || typeof l !== 'object' || !id(l.id)) return null;
  const from = ref(l.from), to = ref(l.to), mode = pick(l.mode, LINK_MODES);
  if (!from || !to || !mode) return null;
  const o = { id: l.id, from, to, mode, at: num(l.at, 1e14) ?? 0 };
  return o;
}

export const VALIDATE_TOOL = { maps: validateMap, outlines: validateOutline, pages: validatePage, decks: validateDeck, links: validateLink };

/** The tool parts of a document (as in a file): every record validated, repeated ids dropped. */
export function validateTools(d) {
  const out = {};
  for (const [k, f] of Object.entries(VALIDATE_TOOL)) out[k] = uniq((Array.isArray(d && d[k]) ? d[k] : []).map(f));
  return out;
}

/**
 * Status of a slide item that refers to a source, worked out from what is stored (never fetched, never automatic).
 * source: the current source record (or null when it is gone / in the Trash).
 * Returns 'own' | 'frozen' (the deck is frozen: no checks) | 'up-to-date' | 'changed' | 'missing' (the last snapshot is kept).
 */
export function refStatus(item, source, deck) {
  if (!item || !item.ref) return 'own';
  if (deck && deck.frozen) return 'frozen';
  if (!source || source.deletedAt) return 'missing';
  return (source.rev ?? 0) > (item.ref.srcRev ?? 0) ? 'changed' : 'up-to-date';
}

