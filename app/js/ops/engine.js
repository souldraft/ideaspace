// The bridge between today's UI (which edits the v1 state object S) and v2 operations.
// The UI still changes S directly until slice 4 rebuilds it on the model. At every save point (the same moments
// that made an undo step before), the engine compares S with the model as last saved and records the difference
// as one transaction of operations. The model itself is only ever changed by applying operations.
import { v1ToV2, v2ToV1 } from '../store/convert.js';
import { indexDoc, docOf, diff, apply, copyIndex, makeTx, History, invertOps } from './ops.js';

export class Engine {
  constructor({ now = () => Date.now(), actor = 'local', hashCache = new Map() } = {}) {
    this.now = now; this.actor = actor; this.hashCache = hashCache;
    this.model = null;           // index of the model as last saved
    this.history = new History();
  }
  /** Start from a state (after loading). `assets` = every stored picture, so undo can bring deleted pictures back. */
  async init(S, { assets } = {}) {
    this.model = indexDoc(await v1ToV2(S, { now: this.now(), hashCache: this.hashCache }));
    if (assets) for (const [h, a] of assets) if (!this.model.assets.has(h)) this.model.assets.set(h, a);
    this.history.clear();
  }
  /**
   * Record what changed in S since the last save as one transaction, and move the model forward.
   * origin: 'edit' (an undo step), 'undo' / 'redo' / 'restore' / 'import' (logged, not an undo step).
   * Returns { tx, doc }; tx is null when nothing changed.
   */
  async record(S, { origin = 'edit', label = '' } = {}) {
    const ts = this.now(), doc = await v1ToV2(S, { now: ts, hashCache: this.hashCache });
    const next = indexDoc(doc);
    if (!this.model) { this.model = next; return { tx: null, doc }; }
    for (const [h, a] of this.model.assets) if (!next.assets.has(h)) next.assets.set(h, a); // keep pictures for undo
    const ops = diff(this.model, next);
    // keep each node's updatedAt: unchanged nodes keep the old one, changed ones get this save's time
    const changed = new Set(ops.filter(o => o.store === 'nodes').map(o => o.id));
    for (const [id, n] of next.nodes) { const old = this.model.nodes.get(id); if (old && !changed.has(id) && old.updatedAt) n.updatedAt = old.updatedAt; }
    this.model = next;
    if (!ops.some(o => o.op !== 'putAsset')) return { tx: null, doc };
    const tx = makeTx(ops, { label, actor: this.actor, ts, origin });
    if (origin === 'edit') this.history.push(tx);
    return { tx, doc: docOf(next) };
  }
  /** The state S would be after applying `ops` to the model (the model itself is not changed). */
  preview(ops) { const idx = apply(copyIndex(this.model), ops, { ts: this.now(), assets: this.model.assets }); return v2ToV1(docOf(idx)); }
  /** S after undoing the last step, or null. Save it with origin 'undo'. */
  undo() { const ops = this.history.undo(); return ops ? this.preview(ops) : null; }
  redo() { const ops = this.history.redo(); return ops ? this.preview(ops) : null; }
  get canUndo() { return this.history.canUndo; }
  get canRedo() { return this.history.canRedo; }
  /** Apply a transaction from another tab to the model; returns the new S. Not an undo step here. */
  applyRemote(tx) { apply(this.model, tx.ops, { ts: tx.ts, assets: this.model.assets }); return v2ToV1(docOf(this.model)); }
  /** S as it was at time `ts`: undo, newest first, every logged transaction after it. */
  stateAt(txsAfter) {
    const idx = copyIndex(this.model);
    for (const tx of txsAfter.slice().reverse()) apply(idx, invertOps(tx.ops), { ts: this.now(), assets: this.model.assets });
    return v2ToV1(docOf(idx));
  }
}
