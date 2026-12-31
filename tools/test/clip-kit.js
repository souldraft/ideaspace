// Shared by clipper.js and clip-share.js: Chrome with the extension loaded, a small local "website", and a way to look inside the panel.
const puppeteer = require('puppeteer-core'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const SRC = process.env.EXT || path.join(__dirname, '../../extension') /* EXT: test an unpacked download instead */, sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, ms = 8000) => { const t = Date.now(); for (;;) { let v; try { v = await fn(); } catch { v = null; } if (v || Date.now() - t > ms) return v; await sleep(80); } };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8Dwn4EIwDiqEAAUtgYBxQz1+QAAAABJRU5ErkJggg==', 'base64');
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#6FB3A8"/><circle cx="320" cy="180" r="90" fill="#F7F1E5"/></svg>';
const PARA = 'Coastal wetlands store carbon in their soils for a very long time, and they soften the force of storms before they reach the shore.';
/** A website that tries hard to break the panel: every element styled, a strict security rule, and its own one-key shortcuts. */
function site() {
  const page = (title, extra = '', body = '') => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title><meta property="og:site_name" content="The Test Paper"><meta name="author" content="Ana Diaz"><meta property="article:published_time" content="2025-03-12T08:00:00Z"><meta property="og:description" content="Why wetlands matter, in three short parts."><link rel="icon" href="/i.png">${extra}
    <style>*{font-family:"Comic Sans MS"!important;color:red!important;letter-spacing:4px!important;text-transform:uppercase!important}div,button,textarea,input,ideaspace-clipper{display:none!important;background:lime!important;transform:rotate(20deg)!important}img{border:9px solid red!important}</style></head><body style="height:3000px"><h1>${title}</h1><article><p id="a">${PARA}</p><p id="b">Two words</p><p><a id="l" href="/second">Second story</a> <img id="pic" src="/pic.svg" width="320" height="180"></p></article>${body}<script src="/keys.js"></script></body></html>`;
  const s = http.createServer((q, r) => {
    const u = q.url.split('?')[0], send = (t, b, h = {}) => { r.writeHead(200, Object.assign({ 'Content-Type': t, 'Cache-Control': 'no-store' }, h)); r.end(b); };
    if (u === '/i.png') return send('image/png', PNG); if (u === '/pic.svg') return send('image/svg+xml', SVG);
    if (u === '/keys.js') return send('text/javascript', 'window.keys=[];addEventListener("keydown",e=>keys.push(e.key));');
    if (u === '/paper.pdf') return send('application/pdf', '%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>');
    const rule = { 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self'" };
    if (u === '/noimage') return send('text/html', '<!DOCTYPE html><meta charset="utf-8"><title>Plain page</title><p>' + PARA, rule);
    if (u === '/gallery') return send('text/html', '<!DOCTYPE html><meta charset="utf-8"><title>Gallery</title><h1>Doors</h1><a href="/second"><img id="g1" alt="Blue door" src="/pic.svg?g1" width="240" height="160"></a> <button onclick="location.href=\'/second\'"><img id="g2" src="/pic.svg?g2" width="240" height="160"></button><div id="bg" style="width:240px;height:160px;background:url(/pic.svg?g3)"></div><img src="/i.png" width="16" height="16">', rule);
    if (u === '/broken') return send('text/html', page('Broken picture', '<meta property="og:image" content="/missing.png">'), rule);
    if (u === '/tall') return send('text/html', '<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Tall page</title><p>Coastal wetlands are elsewhere.</p><div style="height:3000px"></div><p id="one">Mangroves, reeds and salt-marsh grass slow the water down before it reaches a town, and that saves homes.</p><p id="two">Their roots hold the ground together, year after year &amp; storm after storm.</p><div style="height:3000px"></div>', rule);
    if (u === '/missing.png') { r.writeHead(404); return r.end(); }
    send('text/html', page(u === '/second' ? 'Second story' : u.length > 1 ? 'Story ' + u.slice(1) : 'Wetlands and storms', '<meta property="og:image" content="/pic.svg">'), rule);
  });
  return new Promise(res => s.listen(0, '127.0.0.1', () => res({ at: `http://127.0.0.1:${s.address().port}`, close: () => s.close() })));
}
/** The extension as it ships, plus leave to use Ideaspace at the test address (a person gives that in the options page). */
function copyExtension(app, allow = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ideaspace-ext-')); fs.cpSync(SRC, dir, { recursive: true });
  const f = path.join(dir, 'manifest.json'), m = JSON.parse(fs.readFileSync(f, 'utf8')); m.host_permissions.push(new URL(app).origin + '/*'); m.permissions.push(...allow); /* what a person allows when asked */ fs.writeFileSync(f, JSON.stringify(m)); return dir;
}
async function launch(app, opts = {}) {
  const { allow, ...more } = opts, dir = copyExtension(app, allow), b = await puppeteer.launch(Object.assign({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, pipe: true, enableExtensions: [dir], defaultViewport: { width: 1280, height: 820 } }, more));
  const t = await b.waitForTarget(x => x.type() === 'service_worker' && /background\.js$/.test(x.url()), { timeout: 60000 }), w = await t.worker(), id = new URL(t.url()).host;
  await until(async () => (await b.pages()).some(p => /options\.html/.test(p.url())) || b.targets().some(x => /options/.test(x.url())), 3000);
  await w.evaluate(async custom => { await chrome.storage.sync.set({ target: 'custom', custom }); await register(); }, app);
  const ext = (await b.extensions()).get(id);
  return { b, w, id, ext, dir, async close() { await b.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
}
/** Run a function on the panel's own element; it lives in a closed shadow tree that only the browser's debugger can see. */
async function look(p, fn, ...args) {
  const c = p.__cdp || (p.__cdp = await p.createCDPSession()), { root } = await c.send('DOM.getDocument', { depth: -1, pierce: true });
  const find = (n, name) => { if (n.nodeName === name) return n; for (const k of [...(n.children || []), ...(n.shadowRoots || [])]) { const r = find(k, name); if (r) return r; } return null; };
  const host = find(root, (p.__what || 'ideaspace-clipper').toUpperCase()); if (!host || !host.shadowRoots) return null;
  const el = host.shadowRoots[0]; const { object } = await c.send('DOM.resolveNode', { backendNodeId: el.backendNodeId });
  const r = await c.send('Runtime.callFunctionOn', { objectId: object.objectId, functionDeclaration: `function(...a){return (${fn})(this, ...a)}`, arguments: args.map(value => ({ value })), returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value;
}
const pill = async (p, fn, ...a) => { const was = p.__what; p.__what = 'ideaspace-clipper-pill'; try { return await look(p, fn, ...a); } finally { p.__what = was; } };
/** Click something in the panel with the real mouse. */
async function press(p, sel, in_ = look) { const r = await in_(p, (r, s) => { const e = r.querySelector(s); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, sel); if (!r) throw new Error('not there: ' + sel); await p.mouse.click(r.x, r.y); }
const view = p => look(p, r => ({ cards: [...r.querySelectorAll('.card')].map(c => ({ title: c.querySelector('.title').value, site: c.querySelector('.site').textContent, by: (c.querySelector('.by') || {}).textContent || '', quote: (c.querySelector('.quote') || {}).textContent || '', pic: !!c.querySelector('.strip') })), save: (r.querySelector('.save .lab') || {}).textContent || '', off: !!(r.querySelector('.save') || {}).disabled, say: (r.querySelector('.say') || {}).textContent || '', done: (r.querySelector('.done') || {}).textContent || '', list: [...r.querySelectorAll('.opts > *')].map(x => x.textContent) }));
/** Click on the page itself, where the panel is not. */
const middle = (p, sel) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
module.exports = { middle, sleep, until, site, launch, look, pill, press, view, PARA };
