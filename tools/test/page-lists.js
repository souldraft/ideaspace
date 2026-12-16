// #26: in the Page editor, "/" inside a list or to-do item opens the block menu (the picked block takes the item's
// place and the list splits around it); "[ ] " or "[x] " on a to-do line is removed instead of staying as text; in a
// bulleted list it turns that item into a to-do. Usage: node test/page-lists.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.previews', 'off'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  await p.click('#viewSwitch [data-tool-tab="page"]'); await sleep(500); await p.click('.tvnew, .tvemptynew'); await sleep(800);
  // Lay out the page: one block only, then focus an item. shape() describes the blocks as short text.
  const setBlocks = blocks => p.evaluate(bl => { PG.doc.blocks = bl.map(x => Object.assign(pgBlock(x.type), x.extra || {})); drawPage(); }, blocks);
  const shape = () => p.evaluate(() => PG.doc.blocks.map(x => x.type === 'list' ? (x.ordered ? 'ol' : 'ul') + '[' + x.items.join('|') + ']' : x.type === 'todo' ? 'todo[' + x.items.map(i => (i.d ? 'x:' : '') + i.t).join('|') + ']' : x.type + (x.text ? '(' + x.text + ')' : '')).join(' '));
  const focusItem = (bi, ii) => p.evaluate((bi, ii) => { const id = PG.doc.blocks[bi].id; const el = document.querySelector(`.pgrow[data-id="${id}"] .pgitem[data-i="${ii}"]`); el.focus(); el.setSelectionRange(el.value.length, el.value.length); }, bi, ii);
  const menu = () => p.evaluate(() => { const m = document.querySelector('.pgtypemenu'); return m && [...m.querySelectorAll('.mitem')].map(x => x.textContent.slice(1)); });
  const pick = name => p.evaluate(n => [...document.querySelectorAll('.pgtypemenu .mitem')].find(x => x.textContent.endsWith(n)).click(), name);
  const active = () => p.evaluate(() => { const a = document.activeElement; const row = a && a.closest('.pgrow'); return { tag: a && a.tagName, cls: a && a.className, block: row && PG.doc.blocks.findIndex(x => x.id === row.dataset.id) }; });

  await check('"/" in an empty bulleted-list item opens the block menu', async () => {
    await setBlocks([{ type: 'list', extra: { items: ['one', '', 'three'] } }]); await focusItem(0, 1); await p.keyboard.type('/'); await sleep(250);
    const m = await menu(); if (!(m && m.some(x => x.endsWith('Heading 2')) && m.some(x => x.endsWith('Divider')))) throw new Error(JSON.stringify(m)); return true; });
  await check('Picking Heading 2 puts a heading where the item was, splits the list around it, and you type into the heading', async () => {
    await pick('Heading 2'); await sleep(300); await p.keyboard.type('Middle'); await sleep(500);
    const s = await shape(), a = await active(); if (!(s === 'ul[one] h2(Middle) ul[three]' && a.block === 1)) throw new Error(JSON.stringify({ s, a })); return true; });
  await check('Ctrl+Z brings the list back as it was', async () => {
    await p.keyboard.down('Control'); for (let i = 0; i < 4; i++) { await p.keyboard.press('z'); await sleep(120); } await p.keyboard.up('Control'); await sleep(300);
    const s = await shape(); if (!/^ul\[one\|\/?\|three\]$/.test(s)) throw new Error(s); return true; });
  await check('Esc closes the menu and leaves the "/" in the item, with the cursor back in it', async () => {
    await setBlocks([{ type: 'list', extra: { items: ['a', ''] } }]); await focusItem(0, 1); await p.keyboard.type('/'); await sleep(250);
    await p.keyboard.press('Escape'); await sleep(250);
    const s = await shape(), m = await menu(), a = await active(); if (!(s === 'ul[a|/]' && !m && a.cls.includes('pgitem'))) throw new Error(JSON.stringify({ s, m, a })); return true; });
  await check('"/" in the first item of a to-do list, then Divider: a divider in its place and the rest of the to-dos after it', async () => {
    await setBlocks([{ type: 'todo', extra: { items: [{ t: '', d: false }, { t: 'keep', d: true }] } }]); await focusItem(0, 0); await p.keyboard.type('/'); await sleep(250);
    await pick('Divider'); await sleep(300); const s = await shape(); if (s !== 'divider todo[x:keep]') throw new Error(s); return true; });
  await check('Typing "[ ] " at the start of a to-do line leaves no "[ ]" text', async () => {
    await setBlocks([{ type: 'todo', extra: { items: [{ t: 'first', d: false }, { t: '', d: false }] } }]); await focusItem(0, 1); await p.keyboard.type('[ ] buy milk'); await sleep(400);
    const s = await shape(); if (s !== 'todo[first|buy milk]') throw new Error(s); return true; });
  await check('Typing "[x] " on a to-do line removes it and ticks the to-do', async () => {
    await focusItem(0, 1); await p.evaluate(() => { const el = document.activeElement; el.value = ''; el.dispatchEvent(new Event('input')); }); await p.keyboard.type('[x] paid'); await sleep(400);
    const s = await shape(); if (s !== 'todo[first|x:paid]') throw new Error(s); return true; });
  await check('Typing "[ ] " in a bulleted-list item turns that item into a to-do between the other bullets', async () => {
    await setBlocks([{ type: 'list', extra: { items: ['a', '', 'c'] } }]); await focusItem(0, 1); await p.keyboard.type('[ ] call Ben'); await sleep(400);
    const s = await shape(), a = await active(); if (!(s === 'ul[a] todo[call Ben] ul[c]' && a.block === 1)) throw new Error(JSON.stringify({ s, a })); return true; });
  await check('Numbered lists keep their numbers on both sides of a split', async () => {
    await setBlocks([{ type: 'olist', extra: { items: ['1st', '', '3rd'] } }]); await focusItem(0, 1); await p.keyboard.type('/'); await sleep(250); await pick('Text'); await sleep(300); await p.keyboard.type('note'); await sleep(400);
    const s = await shape(); if (s !== 'ol[1st] p(note) ol[3rd]') throw new Error(s); return true; });
  await check('"/" in an ordinary text line still opens the menu as before', async () => {
    await setBlocks([{ type: 'p' }]); await p.evaluate(() => document.querySelector('.pgrow .pgtext').focus()); await p.keyboard.type('/'); await sleep(250);
    const m = await menu(); await p.keyboard.press('Escape'); if (!(m && m.length > 5)) throw new Error(JSON.stringify(m)); return true; });

  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
