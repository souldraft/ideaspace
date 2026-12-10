// Hands the v2 storage (ES modules) to the app's classic scripts. Loaded with <script type="module">,
// which runs after the classic scripts; core.js waits for it (store.open), and falls back to the previous
// storage if this never arrives.
import { V2Store, idbAdapter, MigrationError } from './store/store.js';
import { Engine } from './ops/engine.js';
import { describe } from './ops/ops.js';
import * as tree from './layout/tree.js';

const api = {
  MigrationError, Engine, describe, tree,
  async open() {
    const t = window.__IDEASPACE_TEST__ || {}; // browser tests only: simulate a crash during the upgrade
    const st = new V2Store(idbAdapter(), { failAfter: t.failAfter });
    await st.meta(); // opens the database (creates it on first use)
    return st;
  },
};
window.__v2api = api;
if (window.__v2ready) window.__v2ready(api);
