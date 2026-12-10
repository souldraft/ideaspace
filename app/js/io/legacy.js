// Reads every format Ideaspace has ever written and turns it into v2, through the same converter the migration uses.
//   - full backup (v1): the raw state object {cards:{…}, conns:{…}, spaces:[…], …} — no format marker
//   - board file (v1, Phase 1): {format:'ideaspace-board', version:1, root, cards:[…], conns:[…], view:{bg}}
//   - share link (v1): '#share=' + base64url(deflate-raw(JSON {v:1, title, root, cards:[…], conns:[…]}))
//   - file format v2: {format:'ideaspace', formatVersion:2, …}
// No DOM. Kept forever: old backups, files and links in the wild must always open.
import { v1ToV2 } from '../store/convert.js';
import { parseFile } from './format.js';

export function detect(d) {
  if (!d || typeof d !== 'object') return null;
  if (d.format === 'ideaspace') return 'v2';
  if (d.format === 'ideaspace-board') return 'board-v1';
  if (d.v === 1 && Array.isArray(d.cards) && 'root' in d) return 'share-v1';
  if (d.cards && typeof d.cards === 'object' && !Array.isArray(d.cards)) return 'backup-v1';
  return null;
}

const byId = list => Object.fromEntries((Array.isArray(list) ? list : []).filter(x => x && typeof x.id === 'string').map(x => [x.id, x]));

/** Any old or new Ideaspace object -> { kind, doc, root } (doc not yet validated for v1 kinds: run validateDoc before use). */
export async function toV2(d, opts = {}) {
  const kind = detect(d);
  if (kind === 'v2') { const r = parseFile(JSON.stringify(d)); if (r.error) throw new Error(r.error); return { kind, doc: r.doc, root: r.root }; }
  if (kind === 'backup-v1') return { kind, doc: await v1ToV2(d, opts), root: null };
  if (kind === 'board-v1' || kind === 'share-v1') {
    const S = { cards: byId(d.cards), conns: byId(d.conns), spaces: [], boardBg: (d.view && d.view.bg) || {} };
    return { kind, doc: await v1ToV2(S, opts), root: d.root || null, title: d.title };
  }
  throw new Error('This is not an Ideaspace file.');
}

const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), ch => ch.charCodeAt(0));
/** The code after '#share=' in an old share link -> the object packed inside it. */
export async function decodeShareCode(code) {
  const raw = await new Response(new Blob([unb64u(code)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  return JSON.parse(raw);
}
