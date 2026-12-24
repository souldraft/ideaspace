// Renders the "spark card" logo (brand/*.svg) to every PNG size the app, website, extension and Windows app use.
// Usage (from tools/): node make-icons.js   — then: python make-ico.py   (needs Pillow) for the .ico files.
const fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.join(__dirname, '..'), B = p => path.join(ROOT, 'brand', p);
const big = fs.readFileSync(B('ideaspace-icon.svg'), 'utf8'), small = fs.readFileSync(B('ideaspace-favicon.svg'), 'utf8');
const X = f => fs.readFileSync(path.join(ROOT, 'extension/icons', f), 'utf8'), xBig = X('icon.svg'), xSmall = X('icon-small.svg');
const out = [
  ...[16, 24, 32, 48].map(s => [small, s, `brand/favicon-${s}.png`]),
  ...[64, 128, 180, 192, 256, 512].map(s => [big, s, `brand/icon-${s}.png`]),
  [big, 192, 'app/icon-192.png'], [big, 512, 'app/icon-512.png'],
  [xSmall, 16, 'extension/icons/16.png'], [xSmall, 32, 'extension/icons/32.png'], [xSmall, 48, 'extension/icons/48.png'], [xBig, 128, 'extension/icons/128.png'], // board tiles and a sparkle (#136)
];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage();
  for (const [svg, s, file] of out) {
    await p.setViewport({ width: s, height: s, deviceScaleFactor: 1 });
    await p.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${s}px;height:${s}px}</style>${svg}`);
    await p.screenshot({ path: path.join(ROOT, file), omitBackground: true });
  }
  // wordmark (icon + name in Instrument Serif) and a preview sheet
  const font = 'data:font/woff2;base64,' + fs.readFileSync(path.join(ROOT, 'app/vendor/fonts/InstrumentSerif-Regular.woff2')).toString('base64');
  const css = `@font-face{font-family:IS;src:url(${font})}html,body{margin:0;background:transparent}`;
  await p.setViewport({ width: 640, height: 160 });
  await p.setContent(`<style>${css}.w{display:flex;align-items:center;gap:28px;height:160px;padding:0 24px;font:96px/1 IS;color:#14110F}.w svg{width:112px;height:112px}</style><div class="w">${big}Ideaspace</div>`);
  await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: B('wordmark.png'), omitBackground: true });
  await p.setViewport({ width: 1200, height: 630 });
  await p.setContent(`<style>${css}body{background:#14110F;color:#F3ECDF;font-family:system-ui;display:grid;grid-template-columns:1fr 1fr;height:630px}
    .a{display:grid;place-items:center;align-content:center;gap:28px}.a svg{width:220px;height:220px;filter:drop-shadow(0 30px 60px rgba(241,90,36,.35))}
    .t{font:72px/1 IS}.b{background:#F3ECDF;color:#14110F;display:grid;align-content:center;gap:24px;padding:48px}.row{display:flex;gap:18px;align-items:end}
    .row svg{display:block}.sw{display:flex;gap:10px}.sw i{width:56px;height:56px;border-radius:14px;display:block}.l{font:600 12px system-ui;letter-spacing:.14em;text-transform:uppercase;color:#8E6E33}</style>
    <div class="a">${big}<div class="t">Ideaspace</div></div>
    <div class="b"><div class="l">Sizes</div><div class="row">${[16, 24, 32, 48].map(s => small.replace('width="512" height="512"', `width="${s}" height="${s}"`)).join('')}${[64, 128].map(s => big.replace('width="512" height="512"', `width="${s}" height="${s}"`)).join('')}</div>
    <div class="l">Colours</div><div class="sw">${['#14110F', '#2A231C', '#F7F1E5', '#F15A24', '#C9A25F', '#6FB3A8'].map(c => `<i style="background:${c};box-shadow:inset 0 0 0 1px rgba(0,0,0,.1)"></i>`).join('')}</div>
    <div class="l">Ink #14110F · Walnut #2A231C · Paper #F7F1E5 · Ember #F15A24 · Brass #C9A25F · Sea glass #6FB3A8</div></div>`);
  await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: B('preview-sheet.png') });
  await b.close(); console.log('rendered', out.length + 2, 'images');
})().catch(e => { console.error(e); process.exit(2); });
