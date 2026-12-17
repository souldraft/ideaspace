// #82: dragging things in from outside shows "Drop to add"; dropping makes the right cards at the drop point.
// Usage: node test/drop-zone.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('ideaspace.linkPreviews', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof initDropZone === 'function', { timeout: 40000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  await ev(() => { const bd = makeCard('board', firstSpace(), { title: 'Drops', x: 100, y: 100 }); openBoard(bd.id); }); await sleep(500);
  // In the page: build a DataTransfer and fire dragenter/dragover (and drop) at a screen point.
  await ev(() => {
    window.__dt = async kind => { const dt = new DataTransfer();
      if (kind === 'png') { const c = document.createElement('canvas'); c.width = 40; c.height = 30; c.getContext('2d').fillRect(0, 0, 40, 30); const bl = await new Promise(r => c.toBlob(r, 'image/png')); dt.items.add(new File([bl], 'pic.png', { type: 'image/png' })); }
      if (kind === 'url') { dt.setData('text/uri-list', 'https://example.com/article'); dt.setData('text/plain', 'https://example.com/article'); }
      if (kind === 'text') dt.setData('text/plain', 'A thought from another app');
      if (kind === 'txt') dt.items.add(new File(['Notes from a file\nsecond line'], 'notes.txt', { type: 'text/plain' }));
      if (kind === 'zip') dt.items.add(new File(['PK'], 'stuff.zip', { type: 'application/zip' }));
      return dt; };
    window.__drag = async (kind, x, y, drop) => { const dt = await window.__dt(kind), el = document.elementFromPoint(x, y), o = { bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: dt };
      el.dispatchEvent(new DragEvent('dragenter', o)); el.dispatchEvent(new DragEvent('dragover', o)); if (drop) el.dispatchEvent(new DragEvent('drop', o)); };
    window.__at = (x, y) => { const c = canvasPos({ clientX: x, clientY: y }); return { x: Math.round(c.x), y: Math.round(c.y) }; };
    window.__new = before => Object.values(S.cards).filter(c => c.board === cur && !c.trashed && !before.includes(c.id)).map(c => ({ id: c.id, type: c.type, x: c.x, y: c.y, url: c.url, text: c.text }));
  });
  const ids = () => ev(() => Object.keys(S.cards));

  await check('Dragging a file over the board shows “Drop to add”: a dashed ember border 12 px in from the board, fading in over --dur-2', async () => {
    await ev(() => window.__drag('png', 600, 400, false)); await sleep(60);
    const st = await ev(() => { const z = $('#dropZone'), w = $('#wrap').getBoundingClientRect(), r = z.getBoundingClientRect(), cs = getComputedStyle(z);
      const pr = document.createElement('i'); pr.style.cssText = 'position:absolute;transition:opacity var(--dur-2) linear'; document.documentElement.append(pr); const d2 = getComputedStyle(pr).transitionDuration; pr.remove();
      return { on: z.classList.contains('on'), text: z.textContent, dash: cs.borderTopStyle, inset: [r.left - w.left, r.top - w.top, w.right - r.right, w.bottom - r.bottom].map(Math.round), dur: cs.transitionDuration.split(',')[0].trim(), d2, pe: cs.pointerEvents }; });
    if (!(st.on && st.text === 'Drop to add' && st.dash === 'dashed' && st.inset.every(v => v === 12) && st.dur === st.d2 && st.pe === 'none')) throw new Error(JSON.stringify(st)); return true; });

  await check('It goes again when the drag stops arriving (dragged away or cancelled)', async () => {
    await sleep(900); const on = await ev(() => $('#dropZone').classList.contains('on'));
    if (on) throw new Error('still on'); return true; });

  await check('Leaving the window hides it at once', async () => {
    await ev(() => window.__drag('url', 600, 400, false)); await sleep(50);
    const was = await ev(() => $('#dropZone').classList.contains('on'));
    await ev(() => document.body.dispatchEvent(new DragEvent('dragleave', { bubbles: true, clientX: 0, clientY: 300, relatedTarget: null, dataTransfer: new DataTransfer() }))); await sleep(30);
    const now = await ev(() => $('#dropZone').classList.contains('on'));
    if (!(was && !now)) throw new Error(JSON.stringify({ was, now })); return true; });

  await check('Dropping a PNG makes one image card at the drop point, with the entrance; the zone hides', async () => {
    const before = await ids(); const at = await ev(() => window.__at(500, 350));
    await ev(() => { window.__ent = 0; const A = Element.prototype.animate; Element.prototype.animate = function (k, o) { if (this.classList && this.classList.contains('card')) window.__ent++; return A.call(this, k, o); }; });
    await ev(() => window.__drag('png', 500, 350, true)); await sleep(1500);
    const got = await ev(b => window.__new(b), before), z = await ev(() => $('#dropZone').classList.contains('on')), ent = await ev(() => window.__ent);
    if (!(got.length === 1 && got[0].type === 'image' && Math.abs(got[0].x - at.x) < 2 && Math.abs(got[0].y - at.y) < 2 && !z && ent >= 1)) throw new Error(JSON.stringify({ got, at, z, ent })); return true; });

  await check('Dropping a URL makes one link card at the drop point (with the loading skeleton while it fetches)', async () => {
    const before = await ids(); const at = await ev(() => window.__at(900, 300));
    await ev(() => window.__drag('url', 900, 300, true)); await sleep(800);
    const got = await ev(b => window.__new(b), before);
    if (!(got.length === 1 && got[0].type === 'link' && got[0].url === 'https://example.com/article' && Math.abs(got[0].x - at.x) < 2 && Math.abs(got[0].y - at.y) < 2)) throw new Error(JSON.stringify({ got, at })); return true; });

  await check('Dropping text makes a note; dropping a .txt file makes a note with its words', async () => {
    let before = await ids(); await ev(() => window.__drag('text', 400, 600, true)); await sleep(600);
    const a = await ev(b => window.__new(b), before);
    before = await ids(); await ev(() => window.__drag('txt', 700, 600, true)); await sleep(800);
    const t = await ev(b => window.__new(b), before);
    if (!(a.length === 1 && a[0].type === 'note' && a[0].text === 'A thought from another app' && t.length === 1 && t[0].type === 'note' && /Notes from a file/.test(t[0].text))) throw new Error(JSON.stringify({ a, t })); return true; });

  await check('Dropping a file that can’t go on a board (a .zip) says so and adds nothing', async () => {
    const before = await ids(); await ev(() => window.__drag('zip', 700, 400, true)); await sleep(600);
    const got = await ev(b => window.__new(b), before), msg = await ev(() => $('#toast').innerText);
    if (!(got.length === 0 && /stuff\.zip can’t go on a board/.test(msg))) throw new Error(JSON.stringify({ got, msg })); return true; });

  await check('Dragging a tool from the rail (a drag that starts in the app) does not show the zone', async () => {
    const on = await ev(async () => { const t = document.querySelector('[data-tool]'); const dt = new DataTransfer(); dt.setData('text/x-saveme-tool', 'note');
      t.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt })); const el = document.elementFromPoint(600, 400);
      el.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, clientX: 600, clientY: 400, dataTransfer: dt })); await new Promise(r => setTimeout(r, 50));
      const on = $('#dropZone').classList.contains('on'); t.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt })); return on; });
    if (on) throw new Error('zone showed'); return true; });

  await check('“Drop to add” label meets 4.5:1 contrast (light and dark)', async () => {
    const out = [];
    for (const dark of [false, true]) { await ev(d => toggleTheme(d), dark); await ev(() => window.__drag('text', 600, 400, false)); await sleep(60);
      out.push(await ev(() => { const s = getComputedStyle($('#dropZone span')); const rgb = v => v.match(/[\d.]+/g).slice(0, 3).map(Number); const L = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
        const a = L(rgb(s.color)), bb = L(rgb(s.backgroundColor)); return +((Math.max(a, bb) + .05) / (Math.min(a, bb) + .05)).toFixed(2); })); }
    if (!out.every(v => v >= 4.5)) throw new Error(JSON.stringify(out)); return true; });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
