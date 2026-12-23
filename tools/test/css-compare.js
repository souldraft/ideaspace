// #104: compares two folders of screenshots (audit-shots.js writes one into docs/screens/audit) picture by picture,
// inside Chrome with canvas getImageData, so no extra package is needed. A pixel counts as different when one of its
// colour channels moved by more than 8 of 255. Any picture over the limit (0.5% of its pixels) fails, with the box
// the difference sits in. Usage: node test/css-compare.js <folder before> <folder after> [--limit=0.5] [--all]
const fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer-core');
const [A, B] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const LIMIT = +((process.argv.find(a => a.startsWith('--limit=')) || '--limit=0.5').slice(8)), ALL = process.argv.includes('--all');
if (!A || !B) { console.log('Usage: node test/css-compare.js <folder before> <folder after> [--limit=0.5] [--all]'); process.exit(2); }
const pngs = d => fs.readdirSync(d).filter(f => f.endsWith('.png')).sort();

// runs in the page
async function diff(a, b) {
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('picture did not load')); i.src = src; });
  const [x, y] = await Promise.all([load(a), load(b)]);
  if (x.width !== y.width || x.height !== y.height) return { pct: 100, box: `size ${x.width}×${x.height} against ${y.width}×${y.height}` };
  const px = i => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
  const p = px(x), q = px(y); let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let k = 0; k < p.length; k += 4) if (Math.abs(p[k] - q[k]) > 8 || Math.abs(p[k + 1] - q[k + 1]) > 8 || Math.abs(p[k + 2] - q[k + 2]) > 8) {
    n++; const X = k / 4 % x.width, Y = Math.floor(k / 4 / x.width); if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
  return { pct: 100 * n / (x.width * x.height), box: n ? `${x0},${y0} to ${x1},${y1}` : '' };
}

(async () => {
  const before = pngs(A), after = new Set(pngs(B)), missing = before.filter(f => !after.has(f));
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), url = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64'); let bad = 0, same = 0, top = 0;
  for (const f of before.filter(f => after.has(f))) {
    const r = await p.evaluate(diff, url(path.join(A, f)), url(path.join(B, f)));
    if (r.pct === 0) same++; if (r.pct > LIMIT) bad++; top = Math.max(top, r.pct);
    if (r.pct > LIMIT || (ALL && r.pct > 0)) console.log(`${r.pct > LIMIT ? 'FAIL' : 'ok  '}  ${f}  ${r.pct.toFixed(3)}%  (${r.box})`);
  }
  await b.close();
  if (missing.length) console.log('FAIL  missing after: ' + missing.join(', '));
  console.log(`${before.length} pictures: ${same} identical, largest difference ${top.toFixed(3)}%, ${bad} over ${LIMIT}%.`);
  process.exit(bad || missing.length || !before.length ? 1 : 0);
})();
