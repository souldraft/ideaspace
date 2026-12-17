// #88: card colours and type — a note's colour dots are the 8 named tints and picking one colours the card;
// a board card with an old colour shows "Custom"; titles serif at --fs-l, note text Inter --fs-m at 1.45, counts tabular.
// Usage: node test/card-colours.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started && !!document.querySelector('#canvas'), { timeout: 60000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const ids = await ev(async () => {
    const bd = makeCard('board', firstSpace(), { title: 'Colours', x: 100, y: 100 }); openBoard(bd.id);
    const n = makeCard('note', bd.id, { x: 100, y: 100, text: 'Paint me', title: 'A heading' });
    const old = makeCard('board', bd.id, { title: 'Old blue', x: 500, y: 100, color: '#4f7df3' });
    const fresh = makeCard('board', bd.id, { title: 'Fresh', x: 800, y: 100 });
    await saveNow(); render(); return { note: n.id, old: old.id, fresh: fresh.id };
  });
  await sleep(600);
  // #91: the dots live in the bar's colour popover
  const openCol = async () => { await ev(() => document.querySelector('#canvas .card.sel > .ctb .tbcol').click()); await sleep(250); };
  const dots = async () => { await openCol(); const d = await ev(() => [...document.querySelectorAll('.ctbpop .dot')].map(d => [d.getAttribute('aria-label'), d.getAttribute('aria-pressed')])); await ev(() => { const m = document.querySelector('.ctbpop'); if (m) (m.closest('.pop') || m).remove(); }); await sleep(100); return d; }; // not Esc: Esc also clears the selection
  const pick = async name => { await openCol(); await ev(n => [...document.querySelectorAll('.ctbpop .dot')].find(x => x.title === n).click(), name); };

  await check('A note’s colour dots are the 8 named tints (Paper is on), and picking Sage colours the note', async () => {
    await ev(id => select(id), ids.note); await sleep(300);
    const d = await dots();
    const names = d.map(x => x[0].replace('Colour: ', ''));
    await pick('Sage'); await sleep(300);
    const st = await ev(id => ({ color: S.cards[id].color, bg: getComputedStyle(document.querySelector(`#canvas .card[data-id="${id}"]`)).backgroundColor }), ids.note);
    if (!(names.join() === 'Paper,Honey,Apricot,Rose,Lilac,Mist,Sage,Olive' && d[0][1] === 'true' && st.color === 'green' && st.bg === 'rgb(213, 232, 223)')) throw new Error(JSON.stringify({ names, d0: d[0], st })); return true; });

  await check('A board card with a colour from before shows “Custom” (pressed) before the 8 tints; a new board card gets one of the tints', async () => {
    await ev(id => select(id), ids.old); await sleep(300); const d = await dots();
    const fresh = await ev(id => CARD_TINTS.some(t => t[2] === S.cards[id].color), ids.fresh);
    if (!(d.length === 9 && d[0][0] === 'Colour: Custom' && d[0][1] === 'true' && fresh)) throw new Error(JSON.stringify({ d, fresh })); return true; });

  await check('Picking a tint on that board card replaces Custom', async () => {
    await pick('Honey'); await sleep(300);
    await ev(id => select(id), ids.old); await sleep(300); const d = await dots(); const col = await ev(id => S.cards[id].color, ids.old);
    if (!(d.length === 8 && col === '#F6E7C8' && d[1][1] === 'true')) throw new Error(JSON.stringify({ d, col })); return true; });

  await check('Type: card titles in Instrument Serif at 18 px (--fs-l); note text Inter 15 px (--fs-m since #98) at line-height 1.45; counts in tabular figures', async () => {
    await ev(() => select(null)); await sleep(200);
    const st = await ev(ids => {
      const cs = (sel) => { const e = document.querySelector(sel); if (!e) return null; const c = getComputedStyle(e); return [c.fontFamily.split(',')[0].replace(/"/g, ''), c.fontSize, c.lineHeight, c.fontVariantNumeric]; };
      return { head: cs(`#canvas .card[data-id="${ids.note}"] textarea.nhead`), body: cs(`#canvas .card[data-id="${ids.note}"] textarea:not(.nhead):not(.nsub)`), board: cs(`#canvas .card[data-id="${ids.fresh}"] input.bt`), meta: cs(`#canvas .card[data-id="${ids.fresh}"] .meta`), zoom: cs('#zoompill span') };
    }, ids);
    const ok = st.head && st.head[0] === 'Instrument Serif' && st.head[1] === '18px' && st.board[0] === 'Instrument Serif' && st.board[1] === '18px'
      && st.body[0] === 'Inter' && st.body[1] === '15px' && Math.abs(parseFloat(st.body[2]) - 21.75) < 0.1 && /tabular-nums/.test(st.meta[3]) && /tabular-nums/.test(st.zoom[3]);
    if (!ok) throw new Error(JSON.stringify(st)); return true; });

  await check('Dark theme: the note keeps its tint and ink text (4.5:1 or better)', async () => {
    await ev(() => { document.body.classList.add('dark'); }); await sleep(300);
    const st = await ev(id => { const e = document.querySelector(`#canvas .card[data-id="${id}"]`); return [getComputedStyle(e).backgroundColor, getComputedStyle(e.querySelector('textarea:not(.nhead):not(.nsub)')).color]; }, ids.note);
    const lum = rgb => { const c = rgb.match(/\d+/g).slice(0, 3).map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const [x, y] = [lum(st[0]), lum(st[1])].sort((a, c) => c - a), r = (x + 0.05) / (y + 0.05);
    await ev(() => document.body.classList.remove('dark'));
    if (!(r >= 4.5)) throw new Error(JSON.stringify({ st, r })); return true; });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
