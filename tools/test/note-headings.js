// Note headings: a heading line above a note's text. Usage: node test/note-headings.js [appUrl] [screenshotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 820 });
  await b.defaultBrowserContext().overridePermissions(new URL(APP).origin, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
  await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1300);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  await p.evaluate(async () => { const bd = makeCard('board', cur, { title: 'Headings' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300));
    window.__a = makeCard('note', cur, { x: 420, y: 300, w: 260, text: 'An old note without a heading' }).id;
    window.__b = makeCard('note', cur, { x: 760, y: 300, w: 260, title: 'Research', text: 'Read three papers\nWrite a summary', color: 'yellow' }).id;
    addConn(window.__a, window.__b); save(); render(); });
  await check('Old notes look the same: an empty heading is hidden until you type in the note (#183: selecting changes nothing)', () => p.evaluate(() => {
    const h = document.querySelector(`.card[data-id="${__a}"] .nhead`); const hidden = getComputedStyle(h).display === 'none';
    select(__a); const still = getComputedStyle(h).display === 'none'; editCard(__a); const shown = getComputedStyle(h).display !== 'none'; document.activeElement.blur(); select(null); return hidden && still && shown;
  }));
  await check('A note with a heading shows it in bold above the text', () => p.evaluate(() => { const h = document.querySelector(`.card[data-id="${__b}"] .nhead`); return h.value === 'Research' && getComputedStyle(h).display !== 'none' && (+getComputedStyle(h).fontWeight >= 700 || /Instrument Serif/.test(getComputedStyle(h).fontFamily)); })); // bold, or the serif title face (slice 4A skin)
  await shot('headings-board.png');
  await check('Typing a heading saves it; Enter moves to the text', async () => {
    await p.evaluate(() => editCard(__a)); await sleep(100); { const hs = `.card[data-id="${await p.evaluate(() => __a)}"] .nhead`; await p.click(hs); await p.click(hs, { count: 2 }); } // double-click starts typing
    await p.keyboard.type('Idea'); await p.keyboard.press('Enter'); await sleep(150);
    return p.evaluate(() => S.cards[__a].title === 'Idea' && document.activeElement.tagName === 'TEXTAREA' && document.activeElement.closest('.card').dataset.id === __a);
  });
  await check('Arrow up at the start of the text goes back to the heading', async () => { await p.keyboard.press('ArrowUp'); await sleep(80); return p.evaluate(() => document.activeElement.classList.contains('nhead')); });
  await shot('headings-editing.png');
  await check('Undo removes the heading', async () => { await p.evaluate(() => { document.activeElement.blur(); checkpoint(); undo(); }); await sleep(200); return p.evaluate(() => !S.cards[__a].title); });
  await check('Search and Find use the heading', async () => {
    const s = await p.evaluate(() => { $('#q').value = 'research'; runSearch(); return $('#results').innerText.toLowerCase().includes('research'); });
    await p.evaluate(() => { $('#q').value = ''; $('#results').hidden = true; });
    return s;
  });
  await check('#141: a note with bullets or bold in its text still shows its heading and sub-heading when it is not selected; without a heading nothing is added', async () => { const r = await p.evaluate(async () => { const a = makeCard('note', cur, { x: 900, y: 900, title: 'Shown', sub: 'Below', text: '- one\n- **two**' }), b = makeCard('note', cur, { x: 900, y: 1300, text: '- one\n- two' }); select(null); render(); await new Promise(r => setTimeout(r, 300)); const hs = c => { const e = document.querySelector(`#canvas .card[data-id="${c.id}"]`); return ['.nhead', '.nsub', '.md', 'textarea:not(.nhead,.nsub)'].map(q => e.querySelector(q).offsetHeight > 0); }; const out = [hs(a), hs(b)]; purge([a.id, b.id]); save(); render(); return out; }); if (JSON.stringify(r) !== '[[true,true,true,false],[false,false,true,false]]') throw new Error(JSON.stringify(r)); return true; });
  await check('Exports use the heading as the title (Markdown, Word blocks)', () => p.evaluate(() => { const bl = docBlocks(cur, false).find(x => x.id === __b); const md = toMarkdown(docBlocks(cur, false)); return bl.head === 'Research' && bl.titled && /Research/.test(md) && /Read three papers/.test(md); }));
  await check('Make a Page from this board keeps the heading', async () => /Research/.test(await p.evaluate(() => (async () => { await pageFromBoard(); await new Promise(r => setTimeout(r, 700)); const t = JSON.stringify(PG.doc.blocks); await setTool('board'); return t; })())));
  await check('Slide thumbnails / pictures keep the heading text', () => p.evaluate(() => { const cl = liteClone(); const i = cl.querySelector(`.card[data-id="${__b}"] .nhead`); return i && i.textContent === 'Research'; }));
  await check('Share link and board file keep the heading', () => p.evaluate(() => sanitizeCard(S.cards[__b]).title === 'Research' && boardFilePayload(cur).cards.find(c => c.id === __b).title === 'Research'));
  await check('Dark mode: heading readable on the paper note', async () => { await p.evaluate(() => toggleTheme(true)); await sleep(150); await shot('headings-dark.png'); const col = await p.evaluate(() => getComputedStyle(document.querySelector(`.card[data-id="${__b}"] .nhead`)).color); await p.evaluate(() => toggleTheme(false)); return col === 'rgb(36, 34, 31)' || col === 'rgb(20, 17, 15)'; }); // old ink, or the skin's ink #14110F
  await check('Link card: no grey heading line when selected; ＋ → Heading shows it and typing saves it', async () => {
    const id = await p.evaluate(() => { const l = makeCard('link', cur, { x: 420, y: 520, w: 300, url: 'https://example.com/', title: 'Example site' }); save(); render(); select(l.id); window.__l = l.id; return l.id; });
    await sleep(150);
    const hidden = await p.evaluate(() => getComputedStyle(document.querySelector(`.card[data-id="${__l}"] .nhead`)).display === 'none');
    await sleep(1500); await p.evaluate(() => { select(__l); insertFrom(__l, 'heading'); }); await p.keyboard.type('Portfolio'); await p.keyboard.press('Enter'); await sleep(150);
    await p.evaluate(() => select(null)); await sleep(100);
    const kept = await p.evaluate(() => { const h = document.querySelector(`.card[data-id="${__l}"] .nhead`); return S.cards[__l].heading === 'Portfolio' && S.cards[__l].title === 'Example site' && getComputedStyle(h).display !== 'none'; });
    await shot('headings-link.png');
    return hidden && kept;
  });
  await check('Link without a heading looks the same as before', () => p.evaluate(() => { const l = makeCard('link', cur, { x: 800, y: 520, w: 300, url: 'https://example.org/', title: 'Plain' }); save(); render(); return getComputedStyle(document.querySelector(`.card[data-id="${l.id}"] .nhead`)).display === 'none'; }));
  await check('Picture card: heading works too', () => p.evaluate(() => { const m = makeCard('image', cur, { x: 80, y: 520, w: 260, src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', heading: 'Moodboard' }); save(); render(); const h = document.querySelector(`.card[data-id="${m.id}"] .nhead`); return h.value === 'Moodboard' && getComputedStyle(h).display !== 'none'; }));
  await check('Link and picture headings: search, Markdown, text, web page, Make a Page', async () => {
    const r = await p.evaluate(async () => { const bl = docBlocks(cur, false); const md = toMarkdown(bl), tx = toText(bl), html = await toHtmlDoc(bl);
      $('#q').value = 'portfolio'; runSearch(); const sr = $('#results').innerText.toLowerCase().includes('portfolio'); $('#q').value = ''; $('#results').hidden = true;
      return { md: /Portfolio/.test(md) && /Moodboard/.test(md), tx: /Portfolio — Example site/.test(tx), html: /<b class="ttl">Portfolio<\/b>/.test(html), sr }; });
    const pv = /Portfolio/.test(await p.evaluate(() => (async () => { await pageFromBoard(); await new Promise(r => setTimeout(r, 700)); const t = JSON.stringify(PG.doc.blocks); await setTool('board'); return t; })()));
    if (!(r.md && r.tx && r.html && r.sr && pv)) throw new Error(JSON.stringify(Object.assign(r, { pv })));
    return true;
  });
  await check('Word export with link and picture headings builds', () => p.evaluate(async () => { const blob = await toDocx(docBlocks(cur, false)); return blob.size > 1000; }));
  await check('A long heading wraps onto the next line (no sideways scrolling)', async () => {
    const id = await p.evaluate(() => { const n = makeCard('note', cur, { x: 640, y: 110, w: 240, text: 'body' }); save(); render(); select(n.id); window.__w = n.id; return n.id; });
    await p.evaluate(i => editCard(i), id); await sleep(100); await p.click(`.card[data-id="${id}"] .nhead`); await p.keyboard.type('where its a long heading that keeps going past the edge of the card');
    await sleep(120);
    await shot('headings-wrap.png');
    return p.evaluate(() => { const t = document.querySelector(`.card[data-id="${__w}"] .nhead`); return t.scrollWidth <= t.clientWidth + 1 && t.offsetHeight > 40 && t.scrollHeight <= t.offsetHeight + 2; });
  });
  await check('Enter on the heading goes to the sub-heading; Enter again goes to the text', async () => {
    await p.keyboard.press('Enter'); const a = await p.evaluate(() => document.activeElement.classList.contains('nsub'));
    await p.keyboard.type('Second level'); await p.keyboard.press('Enter');
    const b = await p.evaluate(() => document.activeElement.tagName === 'TEXTAREA' && !document.activeElement.className && S.cards[__w].sub === 'Second level');
    await shot('headings-sub.png'); return a && b;
  });
  await check('Sub-heading stays visible after deselecting; shows in exports and search', async () => {
    await p.evaluate(() => { document.activeElement.blur(); select(null); }); await sleep(100);
    return p.evaluate(() => { const v = getComputedStyle(document.querySelector(`.card[data-id="${__w}"] .nsub`)).display !== 'none';
      const md = toMarkdown(docBlocks(cur, false)); $('#q').value = 'second level'; runSearch(); const sr = $('#results').innerText.toLowerCase().includes('where its'); $('#q').value = ''; $('#results').hidden = true;
      if (!(v && /Second level/.test(md) && sr)) throw new Error(JSON.stringify({ v, md: /Second level/.test(md), sr })); return true; });
  });
  await check('A selected card can be dragged by its grip', async () => {
    const id = await p.evaluate(() => { select(__w); return __w; }); await sleep(100);
    const g = await p.$(`.card[data-id="${id}"] .grip`); const bx = await g.boundingBox(); const x0 = await p.evaluate(() => S.cards[__w].x);
    await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down(); await p.mouse.move(bx.x + 120, bx.y + 40, { steps: 8 }); await p.mouse.up(); await sleep(150);
    return p.evaluate(x0 => S.cards[__w].x > x0 + 80, x0);
  });
  await check('the "+" on the right edge opens the Add menu (search first, Paste on top, arrows, Esc)', async () => {
    await p.evaluate(() => select(__w)); await sleep(80);
    const sel = `.card[data-id="${await p.evaluate(() => __w)}"]`;
    await p.hover(sel); await sleep(250); await p.click(sel + ' .cnh.r'); await sleep(150);
    await shot('insert-menu.png');
    const kinds = await p.evaluate(() => [...document.querySelectorAll('.imenu .fmi')].map(b => b.dataset.kind).join(','));
    const groups = await p.evaluate(() => [...document.querySelectorAll('.imenu .fmg')].map(b => b.textContent).join(','));
    const key = await p.evaluate(() => (document.querySelector('.imenu .fmi[data-kind=paste] kbd') || {}).textContent);
    const foc = await p.evaluate(() => document.activeElement.classList.contains('fmsearch'));
    await p.keyboard.press('ArrowDown'); const moved = await p.evaluate(() => document.activeElement.dataset.kind === 'paste');
    await p.keyboard.press('Escape'); const closed = await p.evaluate(() => ![...document.querySelectorAll('.imenu')].some(m => !m.closest('.closing')));
    if (kinds !== 'paste,note,link,image,video,todo,board,heading,sub') throw new Error(kinds);
    if (groups !== 'Capture,Structure,On this card' || key !== 'Ctrl V') throw new Error(groups + ' ' + key);
    return foc && moved && closed;
  });
  await check('Add menu search: typing filters, Enter adds the first match', async () => {
    const r = await p.evaluate(async () => { openAddMenu(__w, document.querySelector(`.card[data-id="${__w}"] .cnh.r`)); const s = document.querySelector('.fmsearch');
      s.value = 'tick'; s.dispatchEvent(new Event('input')); const shown = [...document.querySelectorAll('.imenu .fmi')].map(b => b.dataset.kind).join(',');
      const n0 = Object.keys(S.cards).length; s.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await new Promise(r => setTimeout(r, 50));
      const t = S.cards[selected]; const ok = shown === 'todo' && Object.keys(S.cards).length === n0 + 1 && t.type === 'todo' && t.x > S.cards[__w].x + S.cards[__w].w;
      trashCard(t.id); return ok || shown; });
    if (r !== true) throw new Error(r); return true;
  });
  await check('＋ → Note adds a joined note to the right; ＋ → Video adds a video link', async () => {
    const r = await p.evaluate(async () => { const n0 = Object.keys(S.conns).length; insertFrom(__w, 'note'); const nid = selected;
      window.askUrl = async () => 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'; insertFrom(__w, 'video'); await new Promise(r => setTimeout(r, 200)); const vid = selected;
      return { joined: Object.keys(S.conns).length === n0 + 2, below: S.cards[nid].x > S.cards[__w].x + S.cards[__w].w, video: S.cards[vid].type === 'link' && /youtube/.test(S.cards[vid].url) }; });
    await sleep(300); await shot('insert-added.png');
    if (!(r.joined && r.below && r.video)) throw new Error(JSON.stringify(r)); return true;
  });
  await check('Slides: ＋ adds inside the slide, no line', () => p.evaluate(() => { const f = makeCard('frame', cur, { x: 1200, y: 80, w: 640, h: 380, title: 'Slide' }); save(); render();
    const n0 = Object.keys(S.conns).length; const kinds = (openInsertMenu(f.id, document.querySelector(`.card[data-id="${f.id}"] .cplus`)), [...document.querySelectorAll('.imenu .fmi')].map(b => b.dataset.kind));
    document.querySelector('.pop').remove(); insertFrom(f.id, 'todo'); const t = S.cards[selected];
    return !kinds.includes('heading') && t.type === 'todo' && t.x > f.x && t.y > f.y && t.y < f.y + f.h && Object.keys(S.conns).length === n0; }));
  await check('＋ and grip never show in pictures of the board', () => p.evaluate(() => !liteClone().querySelector('.cplus, .grip')));
  await check('Text colour row in the Style panel, light and dark; colour applies to heading and text', async () => {
    const r = await p.evaluate(async () => { toggleTheme(true); select(__l); openStyle(__l); await new Promise(r => setTimeout(r, 150));
      const sw = [...document.querySelectorAll('#stylePanel .tcsw')]; const blue = sw.find(b => /Blue/.test(b.title)); blue.click(); await new Promise(r => setTimeout(r, 150));
      const el = document.querySelector(`.card[data-id="${__l}"]`); const col = getComputedStyle(el.querySelector('.nhead')).color, dc = getComputedStyle(el.querySelector('.lk-desc') || el.querySelector('textarea')).color;
      return { n: sw.length, col, dc, saved: S.cards[__l].tcolor }; });
    await shot('text-colour-dark.png');
    const auto = await p.evaluate(async () => { document.querySelector('#stylePanel .tcsw.auto').click(); await new Promise(r => setTimeout(r, 100)); const ok = !S.cards[__l].tcolor; toggleTheme(false); return ok; });
    const bad = await p.evaluate(() => sanitizeCard({ id: 'x1', type: 'note', tcolor: 'red;background:url(x)' }).tcolor === undefined);
    if (!(r.n === 9 && r.col === 'rgb(37, 99, 201)' && r.dc === 'rgb(37, 99, 201)' && r.saved === '#2563c9' && auto && bad)) throw new Error(JSON.stringify(Object.assign(r, { auto, bad })));
    return true;
  });
  const pasteCase = async (name, write, expect) => check(name, async () => {
    await p.bringToFront(); await write();
    const r = await p.evaluate(async expect => { const src = makeCard('note', cur, { x: 120, y: 1000, w: 220, text: 'source' }); save(); render();
      const n0 = Object.keys(S.cards).length, k0 = Object.keys(S.conns).length; await pasteFrom(src.id); await new Promise(r => setTimeout(r, 400));
      const added = Object.values(S.cards).filter(c => c.created && !(c.id in {})).slice(-1)[0];
      const fresh = Object.values(S.conns).filter(k => k.from === src.id).map(k => S.cards[k.to]);
      return { n: Object.keys(S.cards).length - n0, joined: fresh.length, types: fresh.map(c => c.type).join(','), below: fresh.every(c => c.x > src.x + src.w) }; }, expect);
    if (!(r.n >= 1 && r.joined >= 1 && r.types === expect && r.below)) throw new Error(JSON.stringify(r)); return true;
  });
  await pasteCase('＋ → Paste a copied link makes a joined link card', () => p.evaluate(() => navigator.clipboard.writeText('https://example.com/page')), 'link');
  await pasteCase('＋ → Paste copied text makes a joined note', () => p.evaluate(() => navigator.clipboard.writeText('Just an idea I copied')), 'note');
  await pasteCase('＋ → Paste a copied bullet list makes a joined to-do list', () => p.evaluate(() => navigator.clipboard.writeText('- milk\n- eggs\n- bread')), 'todo');
  await pasteCase('＋ → Paste a copied picture makes a joined image card', () => p.evaluate(async () => { const c = document.createElement('canvas'); c.width = c.height = 40; const g = c.getContext('2d'); g.fillStyle = '#f15a24'; g.fillRect(0, 0, 40, 40);
    const blob = await new Promise(r => c.toBlob(r, 'image/png')); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); }), 'image');
  await check('＋ → Paste on a slide puts the card inside, no line', async () => { await p.evaluate(() => navigator.clipboard.writeText('Inside the slide'));
    return p.evaluate(async () => { const f = makeCard('frame', cur, { x: 1200, y: 900, w: 600, h: 360, title: 'S2' }); save(); render(); const k0 = Object.keys(S.conns).length;
      await pasteFrom(f.id); const t = S.cards[selected]; return t.type === 'note' && t.text === 'Inside the slide' && t.x > f.x && t.y > f.y && t.y < f.y + f.h && Object.keys(S.conns).length === k0; }); });
  await check('Clipboard blocked: a clear message, then Ctrl+V lands next to the card', () => p.evaluate(async () => {
    const src = makeCard('note', cur, { x: 120, y: 1300, w: 220, text: 'blocked src' }); save(); render();
    const real = navigator.clipboard.read; navigator.clipboard.read = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
    await pasteFrom(src.id); navigator.clipboard.read = real;
    const msg = /didn’t allow reading the clipboard/.test(document.body.innerText);
    const dt = new DataTransfer(); dt.setData('text/plain', 'https://example.org/after'); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
    await new Promise(r => setTimeout(r, 300));
    const kids = Object.values(S.conns).filter(k => k.from === src.id).map(k => S.cards[k.to]);
    return msg && kids.length === 1 && kids[0].type === 'link' && /example\.org/.test(kids[0].url) && pasteTarget === null;
  }));
  await check('Empty clipboard: says so, adds nothing', async () => { await p.evaluate(() => navigator.clipboard.writeText(''));
    return p.evaluate(async () => { const src = makeCard('note', cur, { x: 120, y: 1500, w: 220, text: 'e' }); save(); render(); const n0 = Object.keys(S.cards).length; await pasteFrom(src.id); await new Promise(r => setTimeout(r, 200));
      return Object.keys(S.cards).length === n0 && /Nothing to paste/.test(document.body.innerText); }); });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
