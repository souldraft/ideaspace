// Converts between today's state (v1: one object S = {cards, conns, spaces, myTemplates, boardBg, ...})
// and the v2 records (workspace, spaces, boards, nodes, edges, assets, templates). Pure functions, no DOM.
//
// Promise kept by these two functions: v2ToV1(await v1ToV2(S)) equals S exactly (checked by canon()).
// Card fields that v2 does not name are carried in `ext`, so nothing a v1 card holds is ever dropped.
// The migration refuses to switch over unless this round trip is exact (store/store.js).
import { SCHEMA_VERSION, UNSORTED, ASSET_PREFIX, isAssetRef } from '../model/types.js';

const has = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
const put = (o, k, v) => { if (v !== undefined) o[k] = v; };
const TAG_RE = /(?:^|\s)#([\p{L}\p{N}_-]{1,30})/gu;

/** Stable JSON (sorted keys) for comparing states regardless of key order. */
export function canon(v) {
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  return JSON.stringify(v === undefined ? null : v);
}

/** SHA-256 of a string, as hex (Web Crypto: works in browsers and Node 18+). */
export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function tagsFrom(...texts) {
  const out = new Set();
  for (const t of texts) if (typeof t === 'string') for (const m of t.matchAll(TAG_RE)) out.add(m[1].toLowerCase());
  return [...out];
}

// v1 card field -> v2 style field
const STYLE_MAP = { color: 'color', tcolor: 'textColor', font: 'font', tsize: 'textSize', fs: 'fontSize', align: 'align', op: 'opacity', z: 'z', stroke: 'stroke', fill: 'fill', sw: 'strokeWidth', sketch: 'sketch', bold: 'bold', dash: 'dash' };
// v1 card field -> v2 content field, per v2 type
const CONTENT_MAP = {
  note: { title: 'heading', sub: 'sub', text: 'text' },
  link: { url: 'url', title: 'pageTitle', desc: 'desc', img: 'image', heading: 'heading', sub: 'sub', text: 'note', pv: 'previewTried' },
  todo: { title: 'title' },               // items handled separately
  image: { src: 'image', heading: 'heading', sub: 'sub', text: 'caption' },
  board: {},                              // title / icon / colour live on the Board record
  text: { text: 'text' },                 // v1: shape with kind 'text'
  shape: { kind: 'kind', text: 'text' },
  frame: { title: 'title', notes: 'notes', fx: 'transition' }, // kind -> role handled separately
  draw: { pts: 'points', vw: 'vw', vh: 'vh' },
};
const BASE = ['id', 'type', 'board', 'x', 'y', 'w', 'h', 'created', 'trashed', 'locked', 'order'];

/**
 * v1 state -> v2 document. `opts.now` (ms) and `opts.actorId` make the output deterministic in tests.
 * `opts.hashCache` (Map dataURL -> hash) avoids re-hashing pictures on every save.
 */
export async function v1ToV2(S, opts = {}) {
  const now = opts.now ?? Date.now(), cache = opts.hashCache || new Map();
  if (!S || typeof S !== 'object' || !S.cards || typeof S.cards !== 'object') throw new Error('Not an Ideaspace state');
  const cards = S.cards, conns = S.conns || {}, spaces = Array.isArray(S.spaces) ? S.spaces : [], bg = S.boardBg || {};
  const assets = new Map();
  const asset = async v => {
    if (typeof v !== 'string' || !v.startsWith('data:')) return v;
    let hash = cache.get(v); if (!hash) { hash = await sha256(v); cache.set(v, hash); }
    if (!assets.has(hash)) assets.set(hash, { hash, mime: (v.match(/^data:([^;,]+)/) || [])[1] || 'application/octet-stream', size: v.length, data: v });
    return ASSET_PREFIX + hash;
  };

  const spaceIds = new Set(spaces.map(s => s.id));
  const rootOf = id => { let p = id, guard = 0; while (p && guard++ < 200) { if (spaceIds.has(p)) return p; if (p === UNSORTED) return null; const c = cards[p]; if (!c) return null; p = c.board; } return null; };

  const doc = { workspace: null, spaces: [], boards: [], nodes: [], edges: [], assets: [], templates: [] };
  const usedBg = new Set();

  spaces.forEach((sp, i) => {
    const space = { id: sp.id, name: sp.name, order: i };
    const ext = {}; for (const k of Object.keys(sp)) if (k !== 'id' && k !== 'name') ext[k] = sp[k];
    if (Object.keys(ext).length) space.ext = ext;
    doc.spaces.push(space);
    const b = { id: sp.id, spaceId: sp.id, parentId: null, title: sp.name, root: true };
    if (has(bg, sp.id)) { b.background = bg[sp.id]; usedBg.add(sp.id); }
    doc.boards.push(b);
  });
  const ub = { id: UNSORTED, spaceId: null, parentId: null, title: 'Unsorted', root: true };
  if (has(bg, UNSORTED)) { ub.background = bg[UNSORTED]; usedBg.add(UNSORTED); }
  doc.boards.push(ub);

  for (const c of Object.values(cards)) {
    if (!c || typeof c !== 'object') continue;
    const type = c.type === 'shape' && c.kind === 'text' ? 'text' : c.type;
    const used = new Set(BASE), content = {}, style = {}, ext = {};
    const n = { id: c.id, type, boardId: c.board, parentId: null };
    put(n, 'order', c.order); put(n, 'x', c.x); put(n, 'y', c.y); put(n, 'w', c.w); put(n, 'h', c.h);
    put(n, 'createdAt', c.created); n.updatedAt = now; put(n, 'deletedAt', c.trashed); put(n, 'locked', c.locked);
    for (const [from, to] of Object.entries(STYLE_MAP)) if (has(c, from) && !(type === 'board' && from === 'color')) { style[to] = c[from]; used.add(from); }
    for (const [from, to] of Object.entries(CONTENT_MAP[type] || {})) if (has(c, from)) { content[to] = (from === 'img' || from === 'src') ? await asset(c[from]) : c[from]; used.add(from); }
    if (type === 'text') used.add('kind');
    if (type === 'frame' && (c.kind === undefined || c.kind === 'group')) { content.role = c.kind === 'group' ? 'group' : 'slide'; used.add('kind'); }
    if (type === 'todo' && Array.isArray(c.items)) {
      content.items = c.items.map(it => {
        if (!it || typeof it !== 'object') return { ext: { raw: it } };
        const o = {}; put(o, 'id', it.id); put(o, 'text', it.t); put(o, 'done', it.d);
        const e = {}; for (const k of Object.keys(it)) if (!['id', 't', 'd'].includes(k)) e[k] = it[k];
        if (Object.keys(e).length) o.ext = e;
        return o;
      });
      used.add('items');
    }
    if (type === 'board') {
      const b = { id: c.id, spaceId: rootOf(c.board), parentId: c.board ?? null };
      put(b, 'title', c.title); put(b, 'icon', c.icon); put(b, 'color', c.color); put(b, 'createdAt', c.created);
      if (has(bg, c.id)) { b.background = bg[c.id]; usedBg.add(c.id); }
      doc.boards.push(b); used.add('title'); used.add('icon'); used.add('color');
    }
    for (const k of Object.keys(c)) if (!used.has(k)) ext[k] = (k === 'img' || k === 'src') ? await asset(c[k]) : c[k];
    n.content = content; n.style = style; n.tags = tagsFrom(c.text, c.title, c.heading, c.sub, c.desc, ...(Array.isArray(c.items) ? c.items.map(i => i && i.t) : []));
    if (Object.keys(ext).length) n.ext = ext;
    doc.nodes.push(n);
  }

  for (const k of Object.values(conns)) {
    if (!k || typeof k !== 'object') continue;
    const e = { id: k.id, boardId: cards[k.from] ? cards[k.from].board : null, from: k.from, to: k.to };
    put(e, 'label', k.label); put(e, 'bend', k.bend);
    const style = {}, ext = {};
    for (const key of Object.keys(k)) {
      if (['id', 'from', 'to', 'label', 'bend'].includes(key)) continue;
      if (['color', 'head', 'dash', 'straight', 'elbow', 'width'].includes(key)) style[key] = k[key]; else ext[key] = k[key];
    }
    e.style = style; if (Object.keys(ext).length) e.ext = ext;
    doc.edges.push(e);
  }

  (Array.isArray(S.myTemplates) ? S.myTemplates : []).forEach((t, i) => doc.templates.push({ id: (t && t.id) || 'tpl-' + i, order: i, v1: t }));

  const ws = { id: 'local', schemaVersion: SCHEMA_VERSION, createdAt: now, actorId: opts.actorId || ('a' + Math.random().toString(36).slice(2, 10)) };
  const wext = {};
  for (const k of Object.keys(S)) if (!['cards', 'conns', 'spaces', 'myTemplates', 'boardBg'].includes(k)) wext[k] = S[k];
  if (!has(S, 'conns')) wext.__noConns = true;
  if (!has(S, 'myTemplates')) wext.__noTemplates = true;
  if (!has(S, 'boardBg')) wext.__noBoardBg = true;
  if (!has(S, 'spaces')) wext.__noSpaces = true;
  const orphanBg = {}; for (const k of Object.keys(bg)) if (!usedBg.has(k)) orphanBg[k] = bg[k];
  if (Object.keys(orphanBg).length) wext.boardBgOrphans = orphanBg;
  if (Object.keys(wext).length) ws.ext = wext;
  doc.workspace = ws;
  doc.assets = [...assets.values()];
  return doc;
}

/** v2 document -> v1 state (what today's UI reads). Asset refs become the stored data URLs again. */
export function v2ToV1(doc) {
  const assets = new Map((doc.assets || []).map(a => [a.hash, a.data]));
  const unasset = v => isAssetRef(v) ? (assets.get(v.slice(ASSET_PREFIX.length)) ?? v) : v; // #124: a picture that isn't on this device keeps its reference, so it is not lost and can come back
  const boards = new Map((doc.boards || []).map(b => [b.id, b]));
  const S = { cards: {} };
  const ws = doc.workspace || {}, wext = ws.ext || {};

  for (const n of doc.nodes || []) {
    const c = { id: n.id, type: n.type === 'text' ? 'shape' : n.type, board: n.boardId };
    if (n.boardId === undefined) delete c.board;
    put(c, 'x', n.x); put(c, 'y', n.y); put(c, 'w', n.w); put(c, 'h', n.h); put(c, 'order', n.order);
    put(c, 'created', n.createdAt); put(c, 'trashed', n.deletedAt); put(c, 'locked', n.locked);
    if (n.type === 'text') c.kind = 'text';
    const content = n.content || {}, style = n.style || {};
    for (const [from, to] of Object.entries(STYLE_MAP)) if (has(style, to)) c[from] = style[to];
    for (const [from, to] of Object.entries(CONTENT_MAP[n.type] || {})) if (has(content, to)) c[from] = (from === 'img' || from === 'src') ? unasset(content[to]) : content[to];
    if (n.type === 'frame' && has(content, 'role')) { if (content.role === 'group') c.kind = 'group'; }
    if (n.type === 'todo' && Array.isArray(content.items)) c.items = content.items.map(o => {
      if (o && o.ext && has(o.ext, 'raw') && Object.keys(o).length === 1) return o.ext.raw;
      const it = {}; put(it, 'id', o.id); put(it, 't', o.text); put(it, 'd', o.done); if (o.ext) Object.assign(it, o.ext); return it;
    });
    if (n.type === 'board') { const b = boards.get(n.id); if (b) { put(c, 'title', b.title); put(c, 'icon', b.icon); put(c, 'color', b.color); } }
    if (n.ext) for (const [k, v] of Object.entries(n.ext)) c[k] = (k === 'img' || k === 'src') ? unasset(v) : v;
    S.cards[c.id] = c;
  }

  if (!wext.__noConns) S.conns = {};
  for (const e of doc.edges || []) {
    const k = { id: e.id, from: e.from, to: e.to };
    put(k, 'label', e.label); put(k, 'bend', e.bend);
    Object.assign(k, e.style || {}, e.ext || {});
    (S.conns = S.conns || {})[k.id] = k;
  }
  if (!wext.__noSpaces) S.spaces = (doc.spaces || []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map(s => Object.assign({ id: s.id, name: s.name }, s.ext || {}));
  if (!wext.__noTemplates) S.myTemplates = (doc.templates || []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map(t => t.v1);
  const bg = {};
  for (const b of doc.boards || []) if (has(b, 'background')) bg[b.id] = b.background;
  if (wext.boardBgOrphans) Object.assign(bg, wext.boardBgOrphans);
  if (!wext.__noBoardBg) S.boardBg = bg;
  for (const [k, v] of Object.entries(wext)) if (!k.startsWith('__') && k !== 'boardBgOrphans') S[k] = v;
  return S;
}

/** True when converting S to v2 and back gives exactly S. */
export async function roundTrips(S, opts) {
  const doc = await v1ToV2(S, opts);
  return { ok: canon(v2ToV1(doc)) === canon(S), doc };
}
