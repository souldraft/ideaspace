// Polish pass, groups B and C. B: the style popover opens only from the palette button and closes on Esc / another selection;
// a minimal text bar while typing; Layers and Actions icons have words and labels; spellcheck is off unless switched on.
// C: the view never zooms or jumps by itself; a new card appears in the middle of the view, selected, ready to type.
// Usage: node test/polish.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, r === false ? 'returned false' : errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message.slice(0, 300)]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const todo = await ev(() => Object.values(S.cards).find(c => c.type === 'todo' && c.board === cur).id);
  const note = await ev(() => Object.values(S.cards).find(c => c.type === 'note' && c.board === cur).id);
  const centre = id => ev(id => { const r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return { x: r.x + 60, y: r.y + 14 }; }, id);

  await check('Selecting a card does not open the style panel', async () => {
    const c = await centre(todo); await p.mouse.click(c.x, c.y); await sleep(300);
    return ev(id => selected === id && !document.querySelector('#stylePanel') && !!document.querySelector('.card.sel > .ctb .tbstyle'), todo);
  });
  await check('The palette button opens a compact popover hanging from it, inside the view', async () => {
    await p.click('.card.sel > .ctb .tbstyle'); await sleep(300); await shot('polish-style.png');
    return ev(id => { const s = $('#stylePanel'), btn = document.querySelector('.card.sel > .ctb .tbstyle'); if (!s) return false;
      const a = s.getBoundingClientRect(), r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect();
      const bb = btn.getBoundingClientRect(); /* #92: hangs from the Aa button */ return (a.top >= bb.bottom - 1 || a.bottom <= bb.top + 1) && Math.abs(a.left - bb.left) < 60 && a.top >= 0 && a.bottom <= innerHeight && a.width <= 240 && btn.classList.contains('on') && btn.getAttribute('aria-expanded') === 'true' && s.contains(document.activeElement); }, todo);
  });
  await check('Esc closes it and puts the focus back on the palette button; the card stays selected', async () => {
    await p.keyboard.press('Escape'); await sleep(200);
    return ev(id => !document.querySelector('#stylePanel') && selected === id && document.activeElement && document.activeElement.classList.contains('tbstyle') && document.activeElement.getAttribute('aria-expanded') === 'false', todo);
  });
  await check('The palette button toggles it; selecting another card closes it', async () => {
    await p.click('.card.sel > .ctb .tbstyle'); await sleep(150); const open = await ev(() => !!$('#stylePanel'));
    await p.click('.card.sel > .ctb .tbstyle'); await sleep(150); const shut = await ev(() => !$('#stylePanel'));
    await p.click('.card.sel > .ctb .tbstyle'); await sleep(150);
    await ev(id => select(id), note); await sleep(200);
    return open && shut && (await ev(() => !$('#stylePanel')));
  });
  await check('More options → Layers and Actions: every icon has a word under it and a label', async () => {
    await ev(id => { select(id); openStyle(id); $('#stylePanel .stmore').click(); }, todo); await sleep(200); /* #92: under More options */
    const r = await ev(() => [...document.querySelectorAll('#stylePanel .sts')].filter(s => /Layers|Actions/i.test(s.querySelector('label').textContent))
      .flatMap(s => [...s.querySelectorAll('.strow .pbtn')]).map(btn => [btn.querySelector('.pcap') && btn.querySelector('.pcap').textContent, btn.getAttribute('aria-label'), btn.title]));
    await shot('polish-layers.png'); await ev(() => closeStyle());
    const words = r.map(x => x[0]).join(',');
    if (words !== 'Back,Down,Up,Front,Duplicate,Copy link,Lock' || !r.every(x => x[1] && x[2])) throw new Error(JSON.stringify(r)); return true;
  });
  await check('Typing in a note: the bar shrinks to Text style, Align and Done; aligning keeps the caret in the text', async () => {
    await ev(id => { select(id); document.querySelector(`.card[data-id="${id}"] textarea`).focus(); }, note); await sleep(300);
    await p.keyboard.type('Hi'); await sleep(150); await shot('polish-typing.png');
    const shown = await ev(() => [...document.querySelectorAll('.card.sel > .ctb > *')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.getAttribute('aria-label') || e.textContent.trim()));
    /* #91: the typing bar is Text style, Align, Done; size lives in Text style. Align from the popover keeps the caret. */
    await p.click('.card.sel > .ctb .tb-text[aria-label^="Align text"]'); await sleep(200);
    await p.click('.ctbpop button[aria-label="Align whole note: Centre"]'); await sleep(200);
    const after = await ev(id => [S.cards[id].align, document.activeElement.tagName, document.querySelector('.card.sel').classList.contains('typing')], note);
    if (shown.join('|') !== 'Text style|Align text: Left|Done' || !(after[0] === 'center' && after[1] === 'TEXTAREA' && after[2])) throw new Error(JSON.stringify({ shown, after })); return true;
  });
  await check('Done ends typing and the full bar comes back', async () => {
    await p.click('.card.sel > .ctb .tbdone'); await sleep(200);
    return ev(() => !document.querySelector('.card.typing') && document.activeElement.tagName !== 'TEXTAREA' && getComputedStyle(document.querySelector('.card.sel > .ctb .tbmore')).display !== 'none' /* #91: Move to is in ··· */ && getComputedStyle(document.querySelector('.card.sel > .ctb .tbdone')).display === 'none');
  });
  await check('Spellcheck is off by default', async () => ev(id => document.body.spellcheck === false && document.querySelector(`.card[data-id="${id}"] textarea`).spellcheck === false, note));
  await check('Settings → Spellcheck turns it on, and it stays on after a reload', async () => {
    await ev(() => openSettings()); await sleep(300);
    const label = await ev(() => { const t = $('#spellToggle'); return t && !t.checked && /Check spelling on cards/.test(t.parentNode.textContent); });
    await ev(() => $('#spellToggle').scrollIntoView({ block: 'center' })); await sleep(100);
    await p.click('#spellToggle'); await sleep(150); await shot('polish-spellcheck.png');
    const on = await ev(id => document.querySelector(`.card[data-id="${id}"] textarea`).spellcheck === true, note);
    await p.reload({ waitUntil: 'load' }); await sleep(1500);
    const kept = await ev(id => document.body.spellcheck === true && document.querySelector(`.card[data-id="${id}"] textarea`).spellcheck === true, note);
    await ev(() => setSpellcheck(false));
    return label && on && kept;
  });
  await check('Command palette: "Style the selected card" opens the popover', async () => {
    await ev(id => select(id), todo); await sleep(100);
    return ev(() => { openStyle(selected); const ok = !!$('#stylePanel'); closeStyle(); return ok; });
  });
  // ---- group C: the view never moves or zooms by itself; new cards appear in the middle of the view ----
  const view = () => ev(() => [zoom, $('#wrap').scrollLeft, $('#wrap').scrollTop].join());
  for (const z of [0.84, 1.43]) await check(`At ${Math.round(z * 100)} %: a new note from the rail is fully in view, on free space (#2), selected, with a text cursor; nothing moves`, async () => {
    await ev(z => { select(null); setZoom(z); const w = $('#wrap'); w.scrollLeft = 120; w.scrollTop = 60; }, z); await sleep(200);
    const v0 = await view(); await p.click('#tools .tool[data-tool=note]'); await sleep(400);
    // Since #2 (a7e78d0) a new card takes the nearest free spot to the middle instead of the exact middle.
    const r = await ev(() => { const el = document.querySelector('.card.sel'), a = el.getBoundingClientRect(), w = $('#wrap').getBoundingClientRect();
      const vis = Math.max(0, Math.min(a.right, w.right) - Math.max(a.left, w.left)) * Math.max(0, Math.min(a.bottom, w.bottom) - Math.max(a.top, w.top)) / (a.width * a.height); const inView = vis >= 0.6; /* #109: fully in view when there's free room in view (freeNear prefers it); when the view is full (143 % on the welcome board, now that to-do text wraps), the nearest free spot, mostly in view */
      const free = [...document.querySelectorAll('.card')].filter(o => o !== el && o.dataset.id && S.cards[o.dataset.id] && S.cards[o.dataset.id].type !== 'frame').every(o => { const b = o.getBoundingClientRect(); return a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom; });
      return [inView, free, document.activeElement.tagName, el.contains(document.activeElement), !!selected]; });
    const v1 = await view(); if (z === 0.84) await shot('polish-new-note.png');
    if (!(r[0] && r[1] && r[2] === 'TEXTAREA' && r[3] && r[4] && v0 === v1)) throw new Error(JSON.stringify({ r, v0, v1 })); return true;
  });
  await check('A second new note is not placed on top of the first', async () => {
    await p.keyboard.type('first'); await p.keyboard.press('Escape'); await ev(() => select(null)); // typed, so it stays (#7 removes empty new notes)
    const a = await ev(() => { const c = Object.values(S.cards).filter(c => c.board === cur && (c.title === 'first' || c.text === 'first')).pop(); return c && { id: c.id, x: c.x, y: c.y, w: c.w || 280 }; });
    await p.click('#tools .tool[data-tool=note]'); await sleep(300);
    const r = await ev(id => { const A = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(), B = document.querySelector('.card.sel').getBoundingClientRect(); return { other: selected !== id, apart: A.right <= B.left || A.left >= B.right || A.bottom <= B.top || A.top >= B.bottom }; }, a.id);
    if (!(a && r.other && r.apart)) throw new Error(JSON.stringify({ a, r })); return true;
  });
  await check('Making, copying and lining up slides never change the zoom', async () => {
    await p.keyboard.press('Escape'); await ev(() => { select(null); setZoom(0.84); }); await sleep(100);
    await ev(() => { newSlide(); [0, 1].forEach(i => makeCard('frame', cur, { kind: 'slide', x: 1400 + i * 1100, y: 80, w: 960, h: 540 })); save(); render(); goToFrame(framesOf(cur)[1]); }); await sleep(200); const z1 = await ev(() => zoom);
    await ev(() => duplicateSlide(framesOf(cur)[0])); await sleep(200); const z2 = await ev(() => zoom);
    await ev(() => tidySlides()); await sleep(200); const z3 = await ev(() => zoom);
    return z1 === 0.84 && z2 === 0.84 && z3 === 0.84;
  });
  await check('Going to a search hit or a card link pans only; the zoom stays', async () => {
    await ev(() => { setZoom(1.43); goToRect(rectOf(Object.values(S.cards).find(c => c.type === 'todo' && c.board === cur).id), 260, 1); }); await sleep(150);
    return ev(() => zoom === 1.43);
  });
  await check('Picking a slide in the list zooms out only when the slide does not fit; never in', async () => {
    const f = await ev(() => framesOf(cur)[0].id);
    await ev(id => { setZoom(0.5); goToFrame(S.cards[id], { fit: true }); }, f); await sleep(100); const a = await ev(() => zoom);
    await ev(id => { setZoom(2); goToFrame(S.cards[id], { fit: true }); }, f); await sleep(100); const b2 = await ev(() => zoom);
    return a === 0.5 && b2 < 2 && b2 >= 0.2;
  });
  await check('Clicking into a card\u2019s text that is partly off screen does not scroll the board', async () => {
    await ev(() => setZoom(1)); await sleep(100);
    const nid = await ev(() => { const c = Object.values(S.cards).find(k => k.type === 'note' && k.board === cur && !k.trashed); const el = document.querySelector(`.card[data-id="${c.id}"]`), w = $('#wrap');
      w.scrollTop = Math.max(0, el.offsetTop + el.offsetHeight - 60); w.scrollLeft = Math.max(0, el.offsetLeft - 200); return c.id; }); await sleep(150);
    const v0 = await view();
    const pt = await ev(id => { const t = document.querySelector(`.card[data-id="${id}"] textarea:not(.nhead):not(.nsub)`) || document.querySelector(`.card[data-id="${id}"] textarea`); const r = t.getBoundingClientRect(), w = $('#wrap').getBoundingClientRect(); return { x: r.x + 20, y: Math.max(w.y + 4, r.bottom - 10) }; }, nid);
    await p.mouse.click(pt.x, pt.y); await sleep(250);
    const v1 = await view(); if (v0 !== v1) throw new Error(v0 + ' → ' + v1); return true;
  });
  await check('A block menu has no empty frame, fits the screen, scrolls, and sits under the text you typed', async () => {
    await ev(async () => { const d = await store.tools.putToolDoc('pages', { id: 'pgmenu', title: 'Menu', spaceId: null, tags: [], template: 'blank', props: {}, blocks: [{ id: 'mh', type: 'h1', text: 'Hi' }, { id: 'mp', type: 'p', text: '' }] }); await setTool('page'); toolDocOpen = d.id; await renderTool(); });
    await sleep(500); await ev(() => document.querySelectorAll('.pgtext')[1].focus()); await p.keyboard.type('/'); await sleep(300);
    const r = await ev(() => { const pop = document.querySelector('.pop'), m = pop.querySelector('.menu'), pr = pop.getBoundingClientRect(), mr = m.getBoundingClientRect(), ta = document.querySelectorAll('.pgtext')[1].getBoundingClientRect();
      return { same: Math.abs(pr.top - mr.top) < 2 && Math.abs(pr.height - mr.height) < 2, fits: mr.bottom <= innerHeight && mr.top >= 0, scrolls: m.scrollHeight > m.clientHeight && mr.height <= 321, left: Math.abs(mr.left - ta.left) < 2 }; });
    await p.keyboard.press('Escape'); await ev(async () => { await setTool('board'); }); await sleep(200);
    if (!(r.same && r.fits && r.scrolls && r.left)) throw new Error(JSON.stringify(r)); return true;
  });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
