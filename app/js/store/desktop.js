// The Windows app's tool storage: maps, outlines, pages, decks and links in tools.json beside boards.json, through
// the desktop server (/api/tools, which keeps tools.backup.json). It is the same V2Store as in the browser, over an
// adapter that keeps the file in memory and writes it whole (all or nothing: memory changes only after the server
// said ok). Boards stay in boards.json as they are; nodes() and allAssets() convert them on the fly, so slides and
// page embeds can use board cards. A card's "updatedAt" there is a fingerprint of its content (see stamp), so a slide
// knows when its card changed, also after the app restarts. migrateToV3 moves slides off boards like in the browser.
import { V2Store, MigrationError } from './store.js';
import { v1ToV2, v2ToV1, canon } from './convert.js';
import { slidesToDecks, V3_SCHEMA, isSlide } from './v3.js';

export const DESK_STORES = ['maps', 'outlines', 'pages', 'decks', 'links', 'meta'];
const KEYS = { meta: 'key' };

/** fetchJson(method, body) talks to /api/tools; initial is what it returned at start (or null). */
export function desktopAdapter(initial, put) {
  let data = Object.fromEntries(DESK_STORES.map(s => [s, Array.isArray(initial && initial[s]) ? initial[s] : []]));
  let chain = Promise.resolve();
  return {
    kind: 'desktop',
    async getAll(store) { return DESK_STORES.includes(store) ? structuredClone(data[store]) : []; },
    write(ops) {
      const run = chain.then(async () => {
        const next = Object.fromEntries(DESK_STORES.map(s => [s, data[s].slice()]));
        for (const o of ops) {
          if (!DESK_STORES.includes(o.store)) throw new Error('The Windows app does not keep ' + o.store + ' here.');
          const k = KEYS[o.store] || 'id', list = next[o.store];
          if (o.clear) list.length = 0;
          else if ('del' in o) { const i = list.findIndex(r => r[k] === o.del); if (i >= 0) list.splice(i, 1); }
          else { const rec = structuredClone(o.put), i = list.findIndex(r => r[k] === rec[k]); if (i >= 0) list[i] = rec; else list.push(rec); }
        }
        await put(next);
        data = next;
      });
      chain = run.catch(() => {});
      return run;
    },
    _peek: () => data,
  };
}

/** A whole number that changes when a card's content changes (FNV-1a over its canonical JSON, without updatedAt). */
export function stamp(n) {
  const s = canon({ ...n, updatedAt: 0 }); let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0) + 1;
}

export class DesktopTools extends V2Store {
  /** hooks: state() = the boards on screen, loadBoards() / saveBoards(S) = boards.json, keepCopy(why) = dated copies. */
  constructor(adapter, hooks, opts) { super(adapter, opts); this.hooks = hooks; this.hashes = new Map(); this.cache = null; this.desktop = true; }
  async boardDoc(S = this.hooks.state()) {
    if (!S || !S.cards) return { nodes: [], assets: [], boards: [], edges: [] };
    if (this.cache && this.cache.S === S && this.now() - this.cache.at < 1000) return this.cache.doc;
    const doc = await v1ToV2(S, { hashCache: this.hashes, now: 0 });
    for (const n of doc.nodes) n.updatedAt = stamp(n);
    this.cache = { S, at: this.now(), doc };
    return doc;
  }
  async nodes() { return (await this.boardDoc()).nodes; }
  async allAssets() { return new Map((await this.boardDoc()).assets.map(a => [a.hash, a])); }
  // the board history, log and picture tidy-up belong to the browser storage; boards here are kept by the server
  async pruneOps() {} async gcAssets() {} async txs() { return []; }

  /** Slides on boards -> decks, as in the browser: dated copies first; decks and links are written before the
   *  boards, and taken out again if the boards could not be saved. Returns { report, moved }. */
  async migrateToV3() {
    const meta = await this.meta(), v = meta.schemaVersion || 0, ts = this.now();
    const S = await this.hooks.loadBoards();
    const doc = S && S.cards ? await this.boardDoc(S) : null;
    if (!doc || !doc.nodes.some(isSlide)) {
      if (v < V3_SCHEMA) await this.setMeta({ schemaVersion: V3_SCHEMA, migrationState: 'v3-done', v3At: ts });
      return { already: v >= V3_SCHEMA, report: [] };
    }
    try { await this.hooks.keepCopy('pre-v3'); } catch (e) { throw new MigrationError('A copy of your boards could not be made, so your slides stay on their boards.', e); }
    let r;
    try { r = slidesToDecks({ ...doc, decks: await this.toolDocs('decks', { withDeleted: true }), links: await this.links() }, { now: ts }); }
    catch (e) { throw new MigrationError('Your slides could not be moved to Slides, so nothing was changed.', e); }
    const S2 = structuredClone(S), only = { assets: doc.assets, workspace: { ext: { __noConns: 1, __noSpaces: 1, __noTemplates: 1, __noBoardBg: 1 } } };
    for (const g of r.changedNodes) { const c = v2ToV1({ ...only, nodes: [g] }).cards[g.id]; if (!c || !S2.cards[g.id]) throw new MigrationError('A slide could not be turned into a group, so nothing was changed.'); S2.cards[g.id] = c; }
    await this.a.write([...r.decks.map(d => ({ store: 'decks', put: d })), ...r.links.map(l => ({ store: 'links', put: l })), { store: 'meta', put: { key: 'migrationState', value: 'v3-boards-pending' } }]);
    try { await this.hooks.saveBoards(S2); }
    catch (e) {
      await this.a.write([...r.decks.map(d => ({ store: 'decks', del: d.id })), ...r.links.map(l => ({ store: 'links', del: l.id })), { store: 'meta', put: { key: 'migrationState', value: 'v3-boards-failed' } }]).catch(() => {});
      throw new MigrationError('Your boards could not be saved, so your slides stay on their boards.', e);
    }
    await this.setMeta({ schemaVersion: V3_SCHEMA, migrationState: 'v3-done', v3At: ts });
    this.cache = null;
    return { report: r.report };
  }
}

/** The tool storage for the Windows app, read from the desktop server. */
export async function openDesktopTools(hooks, { fetch: f = fetch } = {}) {
  const r = await f('/api/tools', { cache: 'no-store', headers: { 'X-SaveMe': '1' } });
  if (r.status !== 200 && r.status !== 204) throw new Error('tools.json could not be read (' + r.status + ')');
  const initial = r.status === 200 ? await r.json() : null;
  const put = async next => {
    const w = await f('/api/tools', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-SaveMe': '1' }, body: JSON.stringify(next) });
    if (!w.ok) throw new Error('Saving tools.json failed (' + w.status + ')');
  };
  return new DesktopTools(desktopAdapter(initial, put), hooks);
}
