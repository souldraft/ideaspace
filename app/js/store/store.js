// v2 storage: versioned stores, the v1 -> v2 migration with its safety net, and saving only what changed.
// Two adapters share one tiny interface — getAll(store), write(ops) (all-or-nothing):
//   idbAdapter()    — the real IndexedDB database "ideaspace" (browser)
//   memoryAdapter() — in memory, for tests; can simulate a crash part-way through a write
// See docs/architecture.md §5 and §7.
import { SCHEMA_VERSION } from '../model/types.js';
import { v1ToV2, v2ToV1, canon, roundTrips } from './convert.js';
import { boardOf } from '../ops/ops.js';
import { TOOL_STORES, VALIDATE_TOOL } from '../model/tools.js';
import { stripSecrets } from '../model/secrets.js';
import { slidesToDecks, V3_SCHEMA, isSlide } from './v3.js';

export const DB_NAME = 'ideaspace';
export const DAY = 864e5, KEEP_OLD_DAYS = 14;
// store name -> [keyPath, autoIncrement, indexes]
export const STORES = {
  meta: ['key'], workspace: ['id'], spaces: ['id'], boards: ['id', false, ['spaceId', 'parentId']],
  nodes: ['id', false, ['boardId', 'parentId', 'updatedAt', 'deletedAt']], edges: ['id', false, ['boardId', 'from', 'to']],
  assets: ['hash'], templates: ['id'], settings: ['key'], viewState: ['boardId'],
  ops: ['seq', true, ['ts', 'boardId', 'txId']], checkpoints: ['key', false, ['boardId', 'ts']], backups: ['key', false, ['ts']],
  // step 2: the other four tools' documents, and the links between tools (IndexedDB version 2)
  maps: ['id', false, ['spaceId', 'updatedAt', 'deletedAt']], outlines: ['id', false, ['spaceId', 'updatedAt', 'deletedAt']],
  pages: ['id', false, ['spaceId', 'updatedAt', 'deletedAt']], decks: ['id', false, ['spaceId', 'updatedAt', 'deletedAt']],
  links: ['id', false, ['from.doc', 'to.doc']],
};
export const IDB_VERSION = 2; // 1: the v2 stores; 2: + maps, outlines, pages, decks, links (added empty; nothing else changes)
const CONTENT = ['workspace', 'spaces', 'boards', 'nodes', 'edges', 'assets', 'templates']; // replaced as a whole by a migration
const KEY = { meta: 'key', workspace: 'id', spaces: 'id', boards: 'id', nodes: 'id', edges: 'id', assets: 'hash', templates: 'id', settings: 'key', viewState: 'boardId', checkpoints: 'key', backups: 'key', ops: 'seq' , maps: 'id', outlines: 'id', pages: 'id', decks: 'id', links: 'id' };

export class MigrationError extends Error { constructor(msg, cause) { super(msg); this.name = 'MigrationError'; this.cause = cause; } }

/* ---------- adapters ---------- */
export function memoryAdapter() {
  let data = Object.fromEntries(Object.keys(STORES).map(s => [s, new Map()]));
  return {
    kind: 'memory',
    async getAll(store) { return [...data[store].values()].map(v => structuredClone(v)); },
    async write(ops, failAfter) {
      const next = Object.fromEntries(Object.entries(data).map(([k, m]) => [k, new Map(m)]));
      ops.forEach((o, i) => {
        if (failAfter != null && i >= failAfter) throw new Error('simulated crash during write');
        const m = next[o.store];
        if (o.clear) m.clear(); else if ('del' in o) m.delete(o.del); else m.set(o.put[KEY[o.store]], structuredClone(o.put));
      });
      data = next; // only now does anything change: all or nothing, like an IndexedDB transaction
    },
    _peek: () => data,
  };
}

/**
 * onBlocked: an older tab still has the database open, so the upgrade waits (it never falls back to the old storage,
 * which would show stale boards); tell the person to close that tab. onVersionChange: a newer tab wants to upgrade;
 * this tab closes its connection so it can, and should ask to be reloaded.
 */
export function idbAdapter(name = DB_NAME, { onBlocked, onVersionChange } = {}) {
  const db = new Promise((res, rej) => {
    const r = indexedDB.open(name, IDB_VERSION);
    r.onupgradeneeded = () => {
      for (const [s, [keyPath, autoIncrement, idx]] of Object.entries(STORES)) {
        if (r.result.objectStoreNames.contains(s)) continue;
        const os = r.result.createObjectStore(s, { keyPath, autoIncrement: !!autoIncrement });
        for (const i of idx || []) os.createIndex(i, i); // a dotted name (from.doc) is a key path into the record
      }
    };
    r.onsuccess = () => { const d = r.result; d.onversionchange = () => { d.close(); onVersionChange && onVersionChange(); }; res(d); };
    r.onerror = () => rej(r.error); r.onblocked = () => { onBlocked && onBlocked(); }; // keep waiting: success follows once the old tab closes
  });
  return {
    kind: 'idb',
    async getAll(store) { const d = await db; return new Promise((res, rej) => { const q = d.transaction(store).objectStore(store).getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
    async write(ops, failAfter) {
      if (!ops.length) return;
      const d = await db, stores = [...new Set(ops.map(o => o.store))];
      return new Promise((res, rej) => {
        const tx = d.transaction(stores, 'readwrite');
        tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error || new Error('write failed')); tx.onabort = () => rej(tx.error || new Error('write aborted'));
        try {
          ops.forEach((o, i) => {
            if (failAfter != null && i >= failAfter) throw new Error('simulated crash during write');
            const os = tx.objectStore(o.store);
            if (o.clear) os.clear(); else if ('del' in o) os.delete(o.del); else os.put(o.put);
          });
        } catch (e) { try { tx.abort(); } catch {} rej(e); }
      });
    },
    async close() { (await db).close(); },
  };
}

/* ---------- pictures: data URLs <-> blobs ---------- */
const B64 = 'base64,';
// newer browsers convert by themselves, many times faster (#177)
function b64ToBytes(b64) { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64); const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
function bytesToB64(u) { if (u.toBase64) return u.toBase64(); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }
/** An asset {hash, mime, size, data} -> a stored record with the picture as a Blob (exact bytes, or the raw text if it can't round-trip). */
export async function encodeAsset(a) {
  const i = a.data.indexOf(B64);
  if (i > 0) {
    try {
      const prefix = a.data.slice(0, i + B64.length - 1), bytes = b64ToBytes(a.data.slice(i + B64.length));
      if (prefix + ',' + bytesToB64(bytes) === a.data) return { hash: a.hash, mime: a.mime, size: bytes.length, prefix, blob: new Blob([bytes], { type: a.mime }) };
    } catch {}
  }
  return { hash: a.hash, mime: a.mime, size: a.data.length, raw: true, blob: new Blob([a.data], { type: 'text/plain' }) };
}
export async function decodeAsset(r) {
  const data = r.raw ? await r.blob.text() : r.prefix + ',' + bytesToB64(new Uint8Array(await r.blob.arrayBuffer()));
  return { hash: r.hash, mime: r.mime, size: r.size, data };
}

/* ---------- the store ---------- */
const stripVolatile = (store, rec) => {
  if (store === 'nodes') { const { updatedAt, ...rest } = rec; return rest; }
  if (store === 'workspace') { const { createdAt, actorId, ...rest } = rec; return rest; }
  return rec;
};

export class V2Store {
  constructor(adapter, { now = () => Date.now(), failAfter } = {}) {
    this.a = adapter; this.now = now; this.failAfter = failAfter;
    this.last = new Map();      // "store\0key" -> canon(record without volatile fields)  (what is on disk)
    this.stamps = new Map();    // "store\0key" -> volatile fields to keep (updatedAt / createdAt, actorId)
    this.hashCache = new Map(); // picture data URL -> hash
    this.pics = new Map();      // hash -> the picture as read before. A hash always means the same picture, so each is converted once (#177)
    this.seq = null;            // next operation number in the log
  }
  async meta() { return Object.fromEntries((await this.a.getAll('meta')).map(r => [r.key, r.value])); }
  async isV2() { return ((await this.meta()).schemaVersion || 0) >= SCHEMA_VERSION; }
  async setMeta(obj) { await this.a.write(Object.entries(obj).map(([key, value]) => ({ store: 'meta', put: { key, value } }))); }

  /** A brand-new user: nothing to migrate. */
  async initEmpty() { await this.setMeta({ schemaVersion: SCHEMA_VERSION, migrationState: 'fresh', createdAt: this.now() }); }

  decoded(rows) { return Promise.all(rows.map(async r => { let a = this.pics.get(r.hash); if (!a) this.pics.set(r.hash, a = await decodeAsset(r)); return a; })); }
  async readDoc() {
    const doc = {};
    for (const s of CONTENT) doc[s] = await this.a.getAll(s);
    doc.workspace = doc.workspace[0] || null;
    doc.assets = await this.decoded(doc.assets);
    for (const s of [...TOOL_STORES, 'links']) doc[s] = await this.a.getAll(s);
    return doc;
  }

  /* ---------- the other tools' documents (Map, Outline, Page, Slides) and links ----------
     Kept apart from the board diffing in save(): they are written one document at a time, validated, with rev + 1. */
  async toolDocs(store, { withDeleted = false } = {}) {
    if (!VALIDATE_TOOL[store] || store === 'links') throw new Error('not a tool store: ' + store);
    const all = await this.a.getAll(store); return withDeleted ? all : all.filter(d => !d.deletedAt);
  }
  async toolDoc(store, docId) { return (await this.toolDocs(store, { withDeleted: true })).find(d => d.id === docId) || null; }
  /** Save one document: validated (null if it isn't valid), rev goes up by one, updatedAt is now. Returns what was stored. */
  async putToolDoc(store, rec) {
    const v = VALIDATE_TOOL[store]; if (!v || store === 'links') throw new Error('not a tool store: ' + store);
    const old = await this.toolDoc(store, rec && rec.id), now = this.now();
    const clean = v({ ...rec, rev: (old ? old.rev || 0 : 0) + 1, createdAt: old ? old.createdAt ?? now : rec.createdAt ?? now, updatedAt: now });
    if (!clean) return null;
    await this.a.write([{ store, put: clean }]);
    return clean;
  }
  /** To the Trash (kept, so slides that use it keep their snapshot and say "source missing"); forever = gone. */
  async deleteToolDoc(store, docId, { forever = false } = {}) {
    const old = await this.toolDoc(store, docId); if (!old) return false;
    await this.a.write([forever ? { store, del: docId } : { store, put: { ...old, deletedAt: this.now(), rev: (old.rev || 0) + 1 } }]);
    return true;
  }
  async links() { return this.a.getAll('links'); }
  /** Board cards as stored (v2 nodes), for slide items that refer to them. */
  async nodes() { return this.a.getAll('nodes'); }
  async putLink(l) { const c = VALIDATE_TOOL.links(l); if (!c) return null; await this.a.write([{ store: 'links', put: c }]); return c; }
  async deleteLink(linkId) { await this.a.write([{ store: 'links', del: linkId }]); }
  /** Everything that uses this document (or one part of it): the backlinks. */
  async backlinks(tool, docId, part) { return (await this.links()).filter(l => l.from.tool === tool && l.from.doc === docId && (part == null || l.from.part === part)); }

  /** stored(hash): true for a picture that is in storage already; it isn't converted again (#177). */
  async records(doc, stored = () => false) {
    const out = [];
    if (doc.workspace) out.push({ store: 'workspace', put: doc.workspace });
    for (const s of ['spaces', 'boards', 'nodes', 'edges', 'templates']) for (const r of doc[s] || []) out.push({ store: s, put: r });
    for (const a of doc.assets || []) out.push({ store: 'assets', put: stored(a.hash) ? { hash: a.hash } : await encodeAsset(a), asset: a });
    return out;
  }
  remember(store, rec) {
    const k = store + '\0' + rec[KEY[store]];
    if (store === 'assets') { this.last.set(k, rec.hash); return; }
    this.last.set(k, canon(stripVolatile(store, rec)));
    if (store === 'nodes') this.stamps.set(k, { updatedAt: rec.updatedAt });
    if (store === 'workspace') this.stamps.set(k, { createdAt: rec.createdAt, actorId: rec.actorId });
  }

  /**
   * Today's state -> v2, safely. Order: (1) backup of the v1 state into `backups`; (2) convert and check the
   * round trip is exact; (3) write every record + schemaVersion in ONE all-or-nothing write; (4) read back and
   * compare. If any step fails nothing is switched over and a MigrationError is thrown; the v1 data is never touched.
   */
  async migrate(v1, { source = 'saveme', settings } = {}) {
    const ts = this.now(), backupKey = 'pre-v2-' + new Date(ts).toISOString();
    await this.a.write([{ store: 'backups', put: { key: backupKey, ts, source, json: JSON.stringify(stripSecrets(v1)) } }, { store: 'meta', put: { key: 'migrationState', value: 'backup-made' } }]);
    let rt;
    try { rt = await roundTrips(v1, { now: ts, hashCache: this.hashCache }); } catch (e) { throw new MigrationError('Your boards could not be converted.', e); }
    if (!rt.ok) throw new MigrationError('The converted boards did not match the originals, so nothing was changed.');
    const recs = await this.records(rt.doc);
    const ops = [
      ...[...CONTENT, 'ops'].map(store => ({ store, clear: true })), // the operation log starts again at the upgrade
      ...recs.map(({ store, put }) => ({ store, put })),
      ...(settings ? [{ store: 'settings', put: { key: 'app', value: settings } }] : []),
      ...Object.entries({ migratedFrom: source, migratedAt: ts, oldDataKeepUntil: ts + KEEP_OLD_DAYS * DAY, latestBackup: backupKey, oldDataRemoved: false, migrationState: 'done', schemaVersion: SCHEMA_VERSION })
        .map(([key, value]) => ({ store: 'meta', put: { key, value } })),
    ];
    try { await this.a.write(ops, this.failAfter); } catch (e) { throw new MigrationError('The upgrade was interrupted, so nothing was changed.', e); }
    const back = await this.load();
    if (canon(back) !== canon(v1)) { await this.setMeta({ schemaVersion: 0, migrationState: 'check-failed' }); throw new MigrationError('The saved boards did not read back the same, so the old storage stays in use.'); }
    return { backupKey };
  }

  /**
   * v2 -> v3 (step 2.2): slides on boards move to Slides decks (see v3.js). Same safety net as migrate():
   * (1) a backup of the v2 records (pictures are unchanged, so they are not copied); (2) convert; (3) ONE all-or-nothing
   * write of the changed slide frames (now groups), the decks, the links and schemaVersion 3, with the operation log
   * starting again (old steps refer to frames that are now groups); (4) read back and check, putting everything back
   * if the check fails. Call it before load() — load() afterwards gives the state to show. Returns { backupKey, report }.
   */
  async migrateToV3() {
    const meta = await this.meta(), v = meta.schemaVersion || 0;
    // already v3: only run again when slides came back onto boards (an import, a restored backup or version)
    const allNodes = await this.a.getAll('nodes'), anySlides = allNodes.some(isSlide);
    if (v >= V3_SCHEMA && !anySlides) return { already: true, report: [] };
    if (!v && !allNodes.length) return { already: true, fresh: true, report: [] }; // a new, empty storage: nothing to move
    if (v < SCHEMA_VERSION) throw new MigrationError('Your boards have to be upgraded to the v2 storage first.');
    if (!anySlides) { await this.setMeta({ schemaVersion: V3_SCHEMA, migrationState: 'v3-done', v3At: this.now() }); return { report: [] }; } // nothing to move, nothing to back up
    const ts = this.now(), backupKey = (v >= V3_SCHEMA ? 'pre-slides-move-' : 'pre-v3-') + new Date(ts).toISOString(), doc = await this.readDoc();
    await this.a.write([{ store: 'backups', put: { key: backupKey, ts, source: 'v2', json: JSON.stringify(stripSecrets(v2ToV1(doc))) } }, { store: 'meta', put: { key: 'migrationState', value: 'v3-backup-made' } }]);
    let r;
    try { r = slidesToDecks(doc, { now: ts }); } catch (e) { throw new MigrationError('Your slides could not be moved to Slides, so nothing was changed.', e); }
    const ops = [
      { store: 'ops', clear: true },
      ...r.changedNodes.map(n => ({ store: 'nodes', put: n })), ...r.decks.map(d => ({ store: 'decks', put: d })), ...r.links.map(l => ({ store: 'links', put: l })),
      ...Object.entries({ schemaVersion: V3_SCHEMA, migrationState: 'v3-done', v3At: ts, latestBackup: backupKey }).map(([key, value]) => ({ store: 'meta', put: { key, value } })),
    ];
    try { await this.a.write(ops, this.failAfter); } catch (e) { throw new MigrationError('The upgrade was interrupted, so nothing was changed.', e); }
    const back = await this.readDoc(), byId = new Map(back.nodes.map(n => [n.id, n]));
    const ok = back.nodes.length === doc.nodes.length && back.edges.length === doc.edges.length && back.boards.length === doc.boards.length
      && r.changedNodes.every(n => (byId.get(n.id) || {}).content?.role === 'group')
      && r.decks.every(d => back.decks.some(x => x.id === d.id && x.slides.length === d.slides.length && canon(x) === canon(d)));
    if (!ok) {
      const old = new Map(doc.nodes.map(n => [n.id, n]));
      await this.a.write([...r.changedNodes.map(n => ({ store: 'nodes', put: old.get(n.id) })), ...r.decks.map(d => ({ store: 'decks', del: d.id })), ...r.links.map(l => ({ store: 'links', del: l.id })),
        { store: 'meta', put: { key: 'schemaVersion', value: Math.min(v, V3_SCHEMA) } }, { store: 'meta', put: { key: 'migrationState', value: 'v3-check-failed' } }]);
      throw new MigrationError('The moved slides did not read back the same, so your boards were put back as they were.');
    }
    return { backupKey, report: r.report };
  }

  /** v2 -> the v1 state today's UI reads. */
  async load() {
    const doc = await this.readDoc();
    this.last.clear(); this.stamps.clear();
    if (doc.workspace) this.remember('workspace', doc.workspace);
    for (const s of ['spaces', 'boards', 'nodes', 'edges', 'templates']) for (const r of doc[s]) this.remember(s, r);
    for (const a of doc.assets) { this.remember('assets', a); this.hashCache.set(a.data, a.hash); }
    if (!doc.workspace && !doc.nodes.length) return null;
    return v2ToV1(doc);
  }

  /**
   * Save today's state: convert, then write only records that changed (and delete removed ones), in one write,
   * together with the transaction's operations (`tx`) for the log. Pictures are not deleted here: undo and the
   * history may need them; `gcAssets()` removes the ones nothing refers to any more.
   * Returns the number of records written.
   */
  async save(S, { doc, tx } = {}) {
    const now = this.now();
    doc = doc || await v1ToV2(S, { now, hashCache: this.hashCache });
    const seen = new Set(), ops = [];
    for (const { store, put, asset } of await this.records(doc, h => this.last.get('assets\0' + h) === h)) {
      const k = store + '\0' + put[KEY[store]]; seen.add(k);
      const st = this.stamps.get(k);
      if (st && store === 'workspace') Object.assign(put, st);
      const sig = store === 'assets' ? asset.hash : canon(stripVolatile(store, put));
      if (this.last.get(k) === sig) continue;
      ops.push({ store, put });
    }
    for (const k of this.last.keys()) if (!seen.has(k)) { const [store, key] = k.split('\0'); if (store !== 'assets') ops.push({ store, del: key }); }
    const n = ops.length;
    if (tx && tx.ops.length) ops.push(...(await this.logRows(tx)));
    if (!ops.length) return 0;
    await this.a.write(ops);
    for (const o of ops) { if (o.store === 'ops') continue; if ('del' in o) { this.last.delete(o.store + '\0' + o.del); this.stamps.delete(o.store + '\0' + o.del); } else this.remember(o.store, o.store === 'assets' ? { hash: o.put.hash } : o.put); }
    return n;
  }

  /* ---------- the operation log ---------- */
  async logRows(tx) {
    if (this.seq == null) this.seq = (await this.a.getAll('ops')).reduce((m, r) => Math.max(m, r.seq), 0) + 1;
    const { txId, ts, actor, label, origin } = tx;
    return tx.ops.map(o => ({ store: 'ops', put: { seq: this.seq++, txId, ts, actor, label, origin, boardId: boardOf(o), op: o.op, rec: o.store, id: o.id, data: stripSecrets(o.data), prev: stripSecrets(o.prev) } }));
  }
  /** Transactions in the log, oldest first (optionally only those after `since`). */
  async txs({ since = -Infinity } = {}) {
    const rows = (await this.a.getAll('ops')).filter(r => r.ts > since).sort((a, b) => a.seq - b.seq), out = [], by = new Map();
    for (const r of rows) {
      let t = by.get(r.txId);
      if (!t) { t = { txId: r.txId, ts: r.ts, actor: r.actor, label: r.label, origin: r.origin, ops: [] }; by.set(r.txId, t); out.push(t); }
      t.ops.push({ op: r.op, store: r.rec, id: r.id, data: r.data, prev: r.prev });
    }
    return out;
  }
  /** Forget operations older than `before` (the log keeps 30 days). */
  async pruneOps(before) {
    const old = (await this.a.getAll('ops')).filter(r => r.ts < before);
    if (old.length) await this.a.write(old.map(r => ({ store: 'ops', del: r.seq })));
    return old.length;
  }
  /** Remove pictures that no card and no logged operation refers to any more. */
  async gcAssets() {
    const used = new Set(), scan = v => { const s = typeof v === 'string' ? v : JSON.stringify(v ?? null); for (const m of s.matchAll(/asset:([0-9a-f]{64})/g)) used.add(m[1]); };
    for (const n of await this.a.getAll('nodes')) scan(n.content);
    for (const r of await this.a.getAll('ops')) { scan(r.data); scan(r.prev); }
    const gone = (await this.a.getAll('assets')).filter(a => !used.has(a.hash)).map(a => a.hash);
    if (gone.length) { await this.a.write(gone.map(h => ({ store: 'assets', del: h }))); gone.forEach(h => this.last.delete('assets\0' + h)); }
    return gone.length;
  }
  /** Every stored picture (hash -> { hash, mime, size, data }), for undo and history. */
  async allAssets() { return new Map((await this.decoded(await this.a.getAll('assets'))).map(a => [a.hash, a])); }

  async backups() { return (await this.a.getAll('backups')).sort((a, b) => b.ts - a.ts).map(({ key, ts, source, json }) => ({ key, ts, source, size: json.length })); }
  async backupState(key) { const b = (await this.a.getAll('backups')).find(x => x.key === key); return b ? JSON.parse(b.json) : null; }
  /** Keep a copy of `S` before a risky step (restore, import). */
  async keepCopy(S, why) { const ts = this.now(); const key = why + '-' + new Date(ts).toISOString(); await this.a.write([{ store: 'backups', put: { key, ts, source: why, json: JSON.stringify(stripSecrets(S)) } }]); return key; }
  /** Going back to the previous storage: stop treating v2 as current (the v1 data is written by the caller). */
  async markWentBack() { await this.setMeta({ schemaVersion: 0, migrationState: 'went-back', wentBackAt: this.now() }); }
  async markOldDataRemoved() { await this.setMeta({ oldDataRemoved: true }); }
}
