// #55: one set of design tokens. Reads both stylesheets: every transition and animation duration is a --dur token,
// 0s or none; corners use at most 6 sizes (not counting 0 and 50%); the token set is complete; card tints pass 4.5:1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = ['app.css', 'skin.css'].map(f => [f, readFileSync(new URL('../../app/css/' + f, import.meta.url), 'utf8')]);
const all = css.map(([, s]) => s).join('\n');

test('no raw durations in transition or animation (only --dur tokens, 0s or none)', () => {
  const bad = [];
  for (const [f, s] of css) for (const m of s.matchAll(/\b(?:transition|animation)(?:-duration)?:([^;}]*)/g)) {
    // the device reduced-motion rule (0s!important) is allowed; #56 replaces it
    const raw = m[1].replace(/var\(--dur-[\w-]+\)/g, '').match(/(?<![\w.-])\d*\.?\d+(ms|s)\b/g) || [];
    if (raw.some(x => parseFloat(x) !== 0)) bad.push(f + ': ' + m[0].slice(0, 80));
    if (/var\(--t\)/.test(m[1])) bad.push(f + ' uses the old --t: ' + m[0].slice(0, 80));
  }
  assert.deepEqual(bad, []);
});
test('corners: at most 6 different sizes (0, 50% and inherit not counted)', () => {
  const sizes = new Set();
  for (const m of all.matchAll(/\bborder(?:-[a-z]+-[a-z]+)?-radius:([^;}]*)/g)) {
    const v = m[1].replace(/!important/, '').trim(); if (/calc\(/.test(v)) continue;
    for (const part of v.split(/\s+/)) if (part !== '0' && part !== '50%' && part !== 'inherit') sizes.add(part); // inherit copies the parent's token corner (#59's card lift layer)
  }
  assert.ok(sizes.size <= 6, [...sizes].join(' '));
  assert.ok([...sizes].every(x => /^var\(--r-(xs|s|m|l|pill)\)$/.test(x)), [...sizes].join(' '));
});
test('the token set is there, with the old names kept as aliases', () => {
  const skin = css[1][1];
  for (const t of ['--dur-1', '--dur-2', '--dur-3', '--dur-4', '--dur-5', '--motion-scale', '--ease-out', '--ease-in', '--ease-in-out', '--ease-spring',
    '--elev-0', '--elev-1', '--elev-2', '--elev-3', '--r-xs', '--r-s', '--r-m', '--r-l', '--r-pill', '--sel-bg', '--sel-ring', '--placeholder', '--focus-ring',
    '--fs-s', '--fs-m', '--fs-l', '--fs-xl', '--t', '--ease', '--shadow', '--shadow-hi', '--r-card', '--r-ctl'])
    assert.match(skin, new RegExp(t + ':'), t);
  for (let i = 1; i <= 8; i++) assert.match(skin, new RegExp(`--tint-${i}:#[0-9A-Fa-f]{6}`));
  assert.match(skin, /--dur-3:calc\(200ms \* var\(--motion-scale\)\)/);
  assert.match(skin, /--ease-spring:linear\(0,/);
});
test('the spring settles: overshoot no more than 3 %, ends at 1', () => {
  const pts = css[1][1].match(/--ease-spring:linear\(([^)]*)\)/)[1].split(',').map(Number);
  assert.equal(pts.length, 41); assert.equal(pts[0], 0); assert.equal(pts.at(-1), 1);
  assert.ok(Math.max(...pts) <= 1.03);
});
test('each card tint gives ink text at least 4.5:1 contrast', () => {
  const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ink = lum('#14110F');
  for (const [, hex] of css[1][1].matchAll(/--tint-\d:(#[0-9A-Fa-f]{6})/g)) {
    const r = (lum(hex) + 0.05) / (ink + 0.05); assert.ok(r >= 4.5, hex + ' ' + r.toFixed(2));
  }
});
