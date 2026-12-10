// Ideaspace v2 operations: every change to the model is a small, serialisable operation, grouped into
// transactions (one transaction = one undo step). Pure functions, no DOM, no storage.
//
//   Op = { op, store, id, data, prev }
//     create<Kind>  data = the full record              prev = null
//     delete<Kind>  data = null (gone for good)         prev = the full record
//     update<Kind> / moveNode / reorderNode / deleteNode (soft) / restoreNode
//                   data = { set: {...}, unset: [...] } prev = the same for the old values
//     putAsset      data = { hash, mime, size }  (the picture itself is stored separately; never undone)
//   Tx = { txId, ts, actor, label, origin, ops }
import { canon } from '../store/convert.js';

export const RECORD_STORES = ['workspace', 'spaces', 'boards', 'nodes', 'edges', 'templates'];
const KIND = { workspace: 'Workspace', spaces: 'Space', boards: 'Board', nodes: 'Node', edges: 'Edge', templates: 'Template' };
const VOLATILE = { nodes: ['updatedAt'], workspace: ['createdAt', 'actorId'] }; // change on every conversion; not edits
const MOVE_FIELDS = new Set(['x', 'y', 'boardId', 'parentId']);
const clone = v => (v === undefined ? undefined : structuredClone(v));
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** A v2 document -> an index: { store: Map(id -> record) } plus `assets: Map(hash -> asset)`. */
export function indexDoc(doc) {
  const idx = { assets: new Map() };
  for (const s of RECORD_STORES) idx[s] = new Map();
  if (doc.workspace) idx.workspace.set(doc.workspace.id, doc.workspace);
  for (const s of RECORD_STORES) if (s !== 'workspace') for (const r of doc[s] || []) idx[s].set(r.id, r);
  for (const a of doc.assets || []) idx.assets.set(a.hash, a);
  return idx;
}

/** An index -> a v2 document. Only pictures still referenced are included (unused ones stay in the index for undo). */
export function docOf(idx) {
  const doc = { workspace: [...idx.workspace.values()][0] || null, assets: [] };
  for (const s of RECORD_STORES) if (s !== 'workspace') doc[s] = [...idx[s].values()];
  const used = new Set();
  for (const n of doc.nodes) for (const v of Object.values(n.content || {})) if (typeof v === 'string' && v.startsWith('asset:')) used.add(v.slice(6));
  for (const h of used) if (idx.assets.has(h)) doc.assets.push(idx.assets.get(h));
  return doc;
}

const strip = (store, r) => { if (!VOLATILE[store]) return r; const o = { ...r }; for (const k of VOLATILE[store]) delete o[k]; return o; };

/** Which named operation a field patch is. */
function nameFor(store, set, unset) {
  const keys = [...Object.keys(set), ...unset];
  if (store === 'nodes') {
    if (keys.length === 1 && keys[0] === 'deletedAt') return own(set, 'deletedAt') && set.deletedAt ? 'deleteNode' : 'restoreNode';
    if (keys.length && keys.every(k => MOVE_FIELDS.has(k))) return 'moveNode';
    if (keys.length === 1 && keys[0] === 'order') return 'reorderNode';
  }
  return 'update' + KIND[store];
}

/** The operations that turn index `a` into index `b`. Field-level for updates; volatile fields are ignored. */
export function diff(a, b) {
  const ops = [];
  for (const store of RECORD_STORES) {
    const A = a[store], B = b[store];
    for (const [id, rb] of B) {
      const ra = A.get(id);
      if (!ra) { ops.push({ op: 'create' + KIND[store], store, id, data: clone(strip(store, rb)), prev: null }); continue; }
      const sa = strip(store, ra), sb = strip(store, rb), set = {}, unset = [], pset = {}, punset = [];
      for (const k of Object.keys(sb)) if (!own(sa, k)) { set[k] = clone(sb[k]); punset.push(k); } else if (canon(sa[k]) !== canon(sb[k])) { set[k] = clone(sb[k]); pset[k] = clone(sa[k]); }
      for (const k of Object.keys(sa)) if (!own(sb, k)) { unset.push(k); pset[k] = clone(sa[k]); }
      if (!unset.length && !Object.keys(set).length) continue;
      ops.push({ op: nameFor(store, set, unset), store, id, data: { set, unset }, prev: { set: pset, unset: punset } });
    }
    for (const [id, ra] of A) if (!B.has(id)) ops.push({ op: 'delete' + KIND[store], store, id, data: null, prev: clone(strip(store, ra)) });
  }
  for (const [h, x] of b.assets) if (!a.assets.has(h)) ops.unshift({ op: 'putAsset', store: 'assets', id: h, data: { hash: h, mime: x.mime, size: x.size }, prev: null });
  return ops;
}

/** The operation that undoes `o` (null for putAsset: pictures are kept until unused). */
export function invert(o) {
  if (o.op === 'putAsset') return null;
  if (o.data === null) return { op: 'create' + KIND[o.store], store: o.store, id: o.id, data: clone(o.prev), prev: null };
  if (o.prev === null) return { op: 'delete' + KIND[o.store], store: o.store, id: o.id, data: null, prev: clone(o.data) };
  return { op: nameFor(o.store, o.prev.set, o.prev.unset), store: o.store, id: o.id, data: clone(o.prev), prev: clone(o.data) };
}
export const invertOps = ops => ops.slice().reverse().map(invert).filter(Boolean);

/** Apply operations to an index, in place. `assets` (hash -> asset with data) supplies pictures for putAsset. */
export function apply(idx, ops, { ts = Date.now(), assets } = {}) {
  for (const o of ops) {
    if (o.op === 'putAsset') { if (!idx.assets.has(o.id) && assets && assets.has(o.id)) idx.assets.set(o.id, assets.get(o.id)); continue; }
    const m = idx[o.store]; if (!m) throw new Error('Unknown record type: ' + o.store);
    if (o.data === null) { m.delete(o.id); continue; }
    if (o.prev === null) { const r = clone(o.data); if (o.store === 'nodes') r.updatedAt = ts; m.set(o.id, r); continue; }
    const cur = m.get(o.id); if (!cur) continue; // changed a record that is gone (another tab deleted it): nothing to do
    const r = { ...cur };
    for (const [k, v] of Object.entries(o.data.set)) r[k] = clone(v);
    for (const k of o.data.unset) delete r[k];
    if (o.store === 'nodes') r.updatedAt = ts;
    m.set(o.id, r);
  }
  return idx;
}

/** A copy of an index that can be changed without touching the original (records are replaced, never edited in place). */
export function copyIndex(idx) { const o = {}; for (const k of Object.keys(idx)) o[k] = new Map(idx[k]); return o; }

let seqTx = 0;
export function makeTx(ops, { label = '', actor = 'local', ts = Date.now(), origin = 'edit' } = {}) {
  return { txId: actor + '-' + ts.toString(36) + '-' + (seqTx++).toString(36), ts, actor, label, origin, ops };
}

/** The board an operation belongs to (for the log's board index). */
export function boardOf(o) {
  const r = o.data && o.prev === null ? o.data : o.prev && o.data === null ? o.prev : null;
  if (r) return r.boardId ?? r.parentId ?? null;
  return (o.data && o.data.set && o.data.set.boardId) ?? (o.prev && o.prev.set && o.prev.set.boardId) ?? null;
}

/** A short description of a transaction, for the history list. */
export function describe(ops) {
  const real = ops.filter(o => o.op !== 'putAsset'); if (!real.length) return 'Added a picture';
  const count = {}; for (const o of real) { const k = o.op === 'deleteNode' && o.data === null ? 'removeNode' : o.op; count[k] = (count[k] || 0) + 1; }
  const words = { createNode: 'Added', deleteNode: 'Moved to trash', restoreNode: 'Restored', moveNode: 'Moved', reorderNode: 'Reordered', updateNode: 'Changed', removeNode: 'Deleted' };
  const [top] = Object.entries(count).sort((x, y) => y[1] - x[1]);
  if (top[0].endsWith('Node')) return `${words[top[0]] || 'Changed'} ${top[1]} card${top[1] > 1 ? 's' : ''}`;
  if (top[0].endsWith('Edge')) return `${top[0].startsWith('create') ? 'Connected' : top[0].startsWith('delete') ? 'Removed' : 'Changed'} ${top[1]} line${top[1] > 1 ? 's' : ''}`;
  if (top[0].endsWith('Board')) return 'Changed a board';
  if (top[0].endsWith('Space')) return 'Changed spaces';
  return 'Changed settings';
}

/** Undo / redo stacks of transactions (operations, never copies of everything). */
export class History {
  constructor(limit = 200) { this.limit = limit; this.undoStack = []; this.redoStack = []; }
  push(tx) { if (!tx || !tx.ops.length) return; this.undoStack.push(tx); this.redoStack.length = 0; if (this.undoStack.length > this.limit) this.undoStack.shift(); }
  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
  /** The operations that undo the last step, or null. */
  undo() { const tx = this.undoStack.pop(); if (!tx) return null; this.redoStack.push(tx); return invertOps(tx.ops); }
  /** The operations that redo the last undone step, or null. */
  redo() { const tx = this.redoStack.pop(); if (!tx) return null; this.undoStack.push(tx); return tx.ops.map(clone); }
  clear() { this.undoStack.length = this.redoStack.length = 0; }
}
