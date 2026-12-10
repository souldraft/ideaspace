// File format v2 (.ideaspace.json): one format for export, import, file-backed boards, share links, CLI and MCP.
// See docs/architecture.md §6. No DOM.
import { FORMAT, FORMAT_VERSION } from '../model/types.js';
import { validateDoc } from '../model/validate.js';

/** A v2 document -> the object written to a file. kind: 'workspace' | 'board' | 'clip' | 'template'. */
export function toFile(doc, { kind = 'workspace', root = null, app = 'Ideaspace' } = {}) {
  const f = { format: FORMAT, formatVersion: FORMAT_VERSION, kind, app, exportedAt: new Date().toISOString() };
  if (root) f.root = root;
  for (const k of ['spaces', 'boards', 'nodes', 'edges', 'assets', 'templates']) f[k] = doc[k] || [];
  return f;
}

/** Text of a file -> { doc, kind, root } or { error } with a message a person can act on. */
export function parseFile(text) {
  let d;
  try { d = JSON.parse(text); } catch { return { error: 'This file is damaged or is not an Ideaspace file.' }; }
  if (!d || typeof d !== 'object' || d.format !== FORMAT) return { error: 'This is not an Ideaspace v2 file.' };
  if (typeof d.formatVersion !== 'number' || d.formatVersion > FORMAT_VERSION) return { error: 'This file was made by a newer Ideaspace. Update Ideaspace to open it.' };
  const doc = validateDoc(d);
  if (!doc) return { error: 'This file is damaged.' };
  return { doc, kind: ['workspace', 'board', 'clip', 'template'].includes(d.kind) ? d.kind : 'board', root: typeof d.root === 'string' ? d.root : null };
}
