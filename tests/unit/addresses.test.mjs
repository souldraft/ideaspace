// #185: the website and the app live at the root of getideaspace.com. The old address may be named only where it is meant.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const files = d => statSync(d).isFile() ? [d] : readdirSync(d).flatMap(n => files(join(d, n)));
const MEANT = { 'app/js/move.js': 1, 'index.html': 1, 'privacy.html': 2 }; // the move itself, the question about it, the privacy page
test('no internal /ideaspace/ path and no old address, except where the move is explained', () => {
  for (const f of ['index.html', 'privacy.html', 'blog', 'app', 'brand'].flatMap(x => files(join(ROOT, x))).filter(f => /\.(html|js|css|json|webmanifest)$/.test(f) && !/vendor/.test(f))) {
    const name = relative(ROOT, f).replaceAll('\\', '/'), lines = readFileSync(f, 'utf8').split('\n').filter(l => /\/ideaspace\/(?!(releases|issues|blob|tree)\b)/.test(l.replace(/github\.com\/souldraft\/ideaspace\//g, '')) );
    assert.ok(lines.length <= (MEANT[name] || 0), name + ': ' + lines.map(l => l.slice(0, 200)).join('\n'));
  }
});
test('the main project has no CNAME file: it would cut everybody off from the boards at the old address', () => assert.ok(!readdirSync(ROOT).includes('CNAME')));
