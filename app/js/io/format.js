// File format (.ideaspace.json): one format for export, import, file-backed boards, share links, CLI and MCP.
// v3 (step 2) = v2 + the other tools' documents (maps, outlines, pages, decks) and links. v2 files still open.
// See docs/architecture.md §6 and docs/five-tools-plan.md §6. No DOM. Secrets never go into a file.
import { FORMAT, FORMAT_VERSION } from '../model/types.js';
import { validateDoc } from '../model/validate.js';
import { validateTools, TOOL_STORES } from '../model/tools.js';
import { stripSecrets } from '../model/secrets.js';

export const FILE_KEYS = ['spaces', 'boards', 'nodes', 'edges', 'assets', 'templates', ...TOOL_STORES, 'links'];

/** A document -> the object written to a file. kind: 'workspace' | 'board' | 'clip' | 'template' | 'map' | 'outline' | 'page' | 'deck'. */
export function toFile(doc, { kind = 'workspace', root = null, app = 'Ideaspace' } = {}) {
  const f = { format: FORMAT, formatVersion: FORMAT_VERSION, kind, app, exportedAt: new Date().toISOString() };
  if (root) f.root = root;
  for (const k of FILE_KEYS) f[k] = doc[k] || [];
  return stripSecrets(f);
}

const KINDS = ['workspace', 'board', 'clip', 'template', 'map', 'outline', 'page', 'deck'];
/** Text of a file -> { doc, kind, root, formatVersion } or { error } with a message a person can act on. */
export function parseFile(text) {
  let d;
  try { d = JSON.parse(text); } catch { return { error: 'This file is damaged or is not an Ideaspace file.' }; }
  if (!d || typeof d !== 'object' || d.format !== FORMAT) return { error: 'This is not an Ideaspace v2 file.' };
  if (typeof d.formatVersion !== 'number' || d.formatVersion > FORMAT_VERSION) return { error: 'This file was made by a newer Ideaspace. Update Ideaspace to open it.' };
  const doc = validateDoc(d);
  if (!doc) return { error: 'This file is damaged.' };
  Object.assign(doc, validateTools(d)); // empty lists for a v2 file
  return { doc: stripSecrets(doc), kind: KINDS.includes(d.kind) ? d.kind : 'board', root: typeof d.root === 'string' ? d.root : null, formatVersion: d.formatVersion };
}
