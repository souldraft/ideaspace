// #88: the 8 card tints — the same in core.js (CARD_TINTS) and skin.css (--tint-1…8), named, and card ink
// (#14110F) on each passes 4.5:1 (cards stay paper-coloured in dark mode, so one check covers both themes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = new URL('../../app/', import.meta.url);
const core = readFileSync(new URL('js/core.js', root), 'utf8'), css = readFileSync(new URL('css/skin.css', root), 'utf8');
const tints = [...core.match(/const CARD_TINTS = \[([\s\S]*?)\];/)[1].matchAll(/\['(\w+)', '([\w ]+)', '(#[0-9A-Fa-f]{6})'\]/g)].map(m => ({ key: m[1], name: m[2], hex: m[3] }));
const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
test('8 named tints, each key once', () => {
  assert.equal(tints.length, 8); assert.equal(new Set(tints.map(t => t.key)).size, 8); assert.ok(tints.every(t => t.name.length > 1));
  for (const k of ['white', 'yellow', 'green', 'blue', 'pink', 'purple']) assert.ok(tints.some(t => t.key === k), 'old note key kept: ' + k);
});
test('core.js tints match skin.css --tint-1…8', () => {
  const vars = [...css.matchAll(/--tint-(\d):(#[0-9A-Fa-f]{6})/g)].slice(0, 8).map(m => m[2].toUpperCase());
  assert.deepEqual([...tints.map(t => t.hex.toUpperCase())].sort(), [...vars].sort());
});
test('ink on every tint is at least 4.5:1', () => {
  for (const t of tints) assert.ok(ratio('#14110F', t.hex) >= 4.5, `${t.name} ${ratio('#14110F', t.hex).toFixed(2)}`);
});
