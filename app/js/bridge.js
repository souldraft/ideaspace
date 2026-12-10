// Hands the v2 storage (ES modules) to the app's classic scripts. Loaded with <script type="module">,
// which runs after the classic scripts; core.js waits for it (store.open), and falls back to the previous
// storage if this never arrives.
import { V2Store, idbAdapter, MigrationError } from './store/store.js';
import { Engine } from './ops/engine.js';
import { describe } from './ops/ops.js';
import * as tree from './layout/tree.js';
import { openDesktopTools } from './store/desktop.js';

// A plain banner (no app UI is needed, and no data goes into it).
function notice(msg, reload) {
  let n = document.getElementById('dbNotice');
  if (!n) { n = document.createElement('div'); n.id = 'dbNotice'; n.setAttribute('role', 'alert');
    n.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:9999;max-width:min(560px,calc(100vw - 32px));padding:12px 16px;border-radius:12px;background:#F3ECDF;color:#14110F;font:500 14px/1.4 Inter,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35);display:flex;gap:12px;align-items:center';
    document.body.append(n); }
  n.textContent = msg;
  if (reload) { const b = document.createElement('button'); b.textContent = 'Reload'; b.style.cssText = 'border:none;border-radius:10px;padding:8px 12px;background:#F15A24;color:#14110F;font-weight:700;cursor:pointer'; b.onclick = () => location.reload(); n.append(b); }
}

const api = {
  MigrationError, Engine, describe, tree, openDesktopTools,
  async open() {
    const t = window.__IDEASPACE_TEST__ || {}; // browser tests only: simulate a crash during the upgrade
    const st = new V2Store(idbAdapter(undefined, {
      onBlocked: () => notice('Ideaspace is updating its storage. Close other Ideaspace tabs (or reload them) to continue.'),
      onVersionChange: () => notice('Ideaspace was updated in another tab. Reload this tab to keep working — changes here are not being saved.', true),
    }), { failAfter: t.failAfter });
    await st.meta(); // opens the database (creates it on first use)
    return st;
  },
};
window.__v2api = api;
if (window.__v2ready) window.__v2ready(api);
