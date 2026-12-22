// #84: the shortcut sheet is built from one table (app/js/shortcuts.js). This checks the table against the code,
// so the sheet can't quietly go out of date: every board letter key the board's handler knows is listed, and every
// single letter the table lists for the board is handled.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = p => readFileSync(new URL('../../app/js/' + p, import.meta.url), 'utf8');
const table = (() => {
  const ctx = { document: { addEventListener() {} } };
  vm.runInNewContext(read('shortcuts.js') + '\n;this.__S = SHORTCUTS; this.__N = SHORTCUT_SCREEN;', ctx);
  return { S: ctx.__S, N: ctx.__N };
})();
const group = name => (table.S.find(g => g[0] === name) || [, []])[1];

test('the table has the six screens plus Everywhere, and every row has keys and words', () => {
  assert.deepEqual([...table.S].map(g => g[0]), ['Everywhere', 'Board', 'Map', 'Outline', 'Page', 'Slides', 'Present']);
  for (const [, rows] of table.S) for (const [k, d] of rows) { assert.ok(k && k.trim(), 'keys'); assert.ok(d && d.length > 3, 'words for ' + k); }
});

test('board letter keys: the handler and the table agree', () => {
  const src = read('panels.js');
  const m = src.match(/const keyTool = \{([^}]*)\}\[k\]/); assert.ok(m, 'keyTool map found in panels.js');
  const code = new Set([...m[1].matchAll(/(\w):\s*'/g)].map(x => x[1].toUpperCase()));
  for (const x of src.matchAll(/if \(k === '([a-z])'(?:\)| &&)/g)) code.add(x[1].toUpperCase());
  const listed = new Set();
  for (const [k] of group('Board')) for (const alt of k.split(' / ')) if (/^[A-Z]$/.test(alt.trim())) listed.add(alt.trim());
  assert.deepEqual([...listed].sort(), [...code].sort());
});

test('Ctrl+K is the command palette, not Share, in the table and in How to use', () => {
  assert.ok(group('Everywhere').some(([k, d]) => k === 'Ctrl+K' && /commands/i.test(d)));
  assert.doesNotMatch(read('panels.js'), /Share \(Ctrl\+K\)/);
});

test('tooltips promise only keys that exist: no L for Link, no T for To-do', () => {
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /title="Link \(L\)"/);
  assert.doesNotMatch(html, /title="To-do list \(T\)"/);
});
