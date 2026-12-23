// The Page tool's toolbars: the rail, the block toolbar along the top, the settings panel, the page's colour and width,
// and the new blocks (sticky note, columns, link / 3D model link).
// Usage: node test/pagetools.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  const net = []; p.on('request', r => { const u = r.url(); if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) net.push(u); });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); }); // the update check is a real, optional request; keep it out of the “nothing fetched” check
  await p.setViewport({ width: 1440, height: 900 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const types = () => ev(() => PG.doc.blocks.map(x => x.type).join(' '));
  const saved = async () => { await ev(() => pgSave()); await sleep(100); return ev(async () => store.tools.toolDoc('pages', 'ptb')); };
  const focusText = i => ev(i => document.querySelectorAll('.pgrow')[i].querySelector('.pgtext, .pgitem, .pgcell, .pgcap, .pglinkurl').focus(), i);

  await ev(async () => { const d = await store.tools.putToolDoc('pages', { id: 'ptb', title: 'Toolbars', spaceId: null, tags: [], template: 'blank', props: {},
    blocks: [{ id: 'b1', type: 'h1', text: 'Plan' }, { id: 'b2', type: 'p', text: 'First line' }, { id: 'b3', type: 'p', text: 'Last line' }] }); await setTool('page'); toolDocOpen = d.id; await renderTool(); });
  await sleep(600);

  await check('Rail: 14 tools in order, Trash last under a divider; tooltips show the shortcut or say why a tool is off', async () => {
    const r = await ev(() => { const kids = [...document.querySelector('.pgrail').children]; return { order: kids.map(k => k.dataset.tool || (k.classList.contains('rdiv') ? '|' : '?')).join(' '),
      tips: kids.filter(k => k.dataset.tool).map(k => k.getAttribute('aria-label')) }; });
    if (r.order !== 'select text heading picture table shape line divider embed pen sticky columns background | trash') throw new Error(r.order);
    if (!r.tips.every(t => /\(([A-Z]|Del)\)$/.test(t) || / — /.test(t))) throw new Error(r.tips.join(' / ')); return true; });
  await check('Shape, Line and Pen stay visible but off on a page, and say why', async () => {
    const r = await ev(() => ['shape', 'line', 'pen'].map(t => { const b = document.querySelector(`.pgrail [data-tool=${t}]`); return [b.getAttribute('aria-disabled'), /Coming in layout mode/.test(b.getAttribute('aria-label')), getComputedStyle(b).display !== 'none']; }));
    const n0 = await types(); await ev(() => document.querySelector('.pgrail [data-tool=shape]').click()); await sleep(100);
    return r.every(x => x[0] === 'true' && x[1] && x[2]) && (await types()) === n0; });
  await check('Text (T button) adds a text block after the one you are in and puts the cursor in it', async () => {
    await focusText(1); await sleep(100); await ev(() => document.querySelector('.pgrail [data-tool=text]').click()); await sleep(150);
    const r = await ev(() => ({ t: PG.doc.blocks.map(x => x.type).join(' '), at: PG.doc.blocks.findIndex(x => x.id === PG.focusId), act: document.activeElement.classList.contains('pgtext') }));
    return r.t === 'h1 p p p' && r.at === 2 && r.act; });
  await check('Heading opens 1 / 2 / 3; picking Heading 2 adds one', async () => {
    await ev(() => document.querySelector('.pgrail [data-tool=heading]').click()); await sleep(200);
    const opts = await ev(() => [...document.querySelectorAll('.dkpop .pghm')].map(x => x.textContent).join(','));
    await ev(() => document.querySelector('.dkpop .pghm-h2').click()); await sleep(150);
    return opts === 'Heading 1,Heading 2,Heading 3' && (await ev(() => PG.doc.blocks.find(x => x.id === PG.focusId).type)) === 'h2'; });
  await check('Sticky note (N key from the rail): a yellow note; the panel changes its colour and it is saved', async () => {
    await ev(() => document.querySelector('.pgrail [data-tool=select]').focus()); await p.keyboard.press('n'); await sleep(150);
    const id = await ev(() => PG.focusId); const t0 = await ev(id => PG.doc.blocks.find(x => x.id === id).type + ':' + PG.doc.blocks.find(x => x.id === id).color, id);
    await p.keyboard.type('Ask about the date'); await sleep(50);
    await ev(() => document.querySelector('.pgpanel .pgsw[aria-label=Pink]').click()); await sleep(150);
    const d = await saved(), s = d.blocks.find(x => x.id === id);
    return t0 === 'sticky:yellow' && s.color === 'pink' && s.text === 'Ask about the date' && (await ev(() => !!document.querySelector('.pgsticky.c-pink'))); });
  await check('Enter in a sticky note is a new line, not a new block', async () => {
    const n = await ev(() => PG.doc.blocks.length); await ev(() => document.querySelector('.pgsticky .pgtext').focus()); await p.keyboard.press('Enter'); await p.keyboard.type('two'); await sleep(50);
    return (await ev(() => PG.doc.blocks.length)) === n && /\ntwo$/.test(await ev(() => PG.doc.blocks.find(x => x.type === 'sticky').text)); });
  await check('Columns: two side by side; the panel makes three; the text is saved and searchable', async () => {
    await ev(() => document.querySelector('.pgrail [data-tool=columns]').click()); await sleep(150);
    await p.keyboard.type('Left side'); await ev(() => document.querySelectorAll('.pgcoltext')[1].focus()); await p.keyboard.type('Right side');
    const n2 = await ev(() => document.querySelectorAll('.pgcoltext').length);
    await ev(() => [...document.querySelectorAll('.pgpanel .pbtn')].find(x => x.textContent === 'Three').click()); await sleep(150);
    const n3 = await ev(() => document.querySelectorAll('.pgcols.n3 .pgcoltext').length);
    const d = await saved(), c = d.blocks.find(x => x.type === 'columns');
    return n2 === 2 && n3 === 3 && c.cols.join('|') === 'Left side|Right side|'; });
  net.length = 0; // count only what the link steps ask for (the start board's link previews and the update check run at load)
  await check('Embed → 3D model link (Speckle): a link card; the address is saved; Open opens a new tab safely', async () => {
    await ev(() => document.querySelector('.pgrail [data-tool=embed]').click()); await sleep(200);
    const opts = await ev(() => [...document.querySelectorAll('.dkpop .pgemb b')].map(x => x.textContent).join(','));
    await ev(() => document.querySelectorAll('.dkpop .pgemb')[1].click()); await sleep(200);
    const act = await ev(() => document.activeElement.classList.contains('pglinkurl'));
    await p.keyboard.type('https://app.speckle.systems/projects/demo'); await p.keyboard.press('Enter'); await p.keyboard.type('Office model'); await sleep(50);
    const a = await ev(() => { const o = document.querySelector('.pglink.speckle .pglinkopen'); return [o.getAttribute('href'), o.target, o.rel]; });
    const d = await saved(), l = d.blocks.find(x => x.type === 'link');
    return opts === 'Link,3D model link,From another tool…' && act && l.kind === 'speckle' && l.url === 'https://app.speckle.systems/projects/demo' && l.text === 'Office model'
      && a[0] === l.url && a[1] === '_blank' && /noopener/.test(a[2]) && /noreferrer/.test(a[2]); });
  await check('A link only takes web addresses (javascript: is refused) and nothing is fetched from the web', async () => {
    await ev(() => document.querySelector('.pglinkurl').focus()); await ev(() => { const i = document.querySelector('.pglinkurl'); i.value = 'javascript:alert(1)'; i.dispatchEvent(new Event('input')); }); await sleep(50);
    const r = await ev(() => ({ url: PG.doc.blocks.find(x => x.type === 'link').url, bad: document.querySelector('.pglinkurl').classList.contains('bad'), href: document.querySelector('.pglinkopen').hasAttribute('href') }));
    await ev(() => { const i = document.querySelector('.pglinkurl'); i.value = 'https://app.speckle.systems/projects/demo'; i.dispatchEvent(new Event('input')); });
    if (net.length) throw new Error(net.join(' ')); return r.url === undefined && r.bad && !r.href; });
  await check('Top bar: the block type turns a text block into Heading 3; align centre is saved and shown', async () => {
    await focusText(1); await sleep(100);
    await p.select('.pgbar .pgbtype', 'h3'); await sleep(150);
    const t = await ev(() => PG.doc.blocks[1].type);
    await focusText(1); await sleep(100); await ev(() => document.querySelector('.pgbar .pgb-align').click()); await sleep(150); await ev(() => document.querySelector('.pop .pgb-al-center').click()); await sleep(150); /* #93: align is one button with a popover */
    const r = await ev(() => ({ a: PG.doc.blocks[1].align, css: document.querySelectorAll('.pgrow')[1].querySelector('.pgtext').style.textAlign, pressed: String(document.querySelector('.pgbar .pgb-align').getAttribute('aria-label') === 'Align: center'), act: document.activeElement.classList.contains('pgtext') }));
    return t === 'h3' && r.a === 'center' && r.css === 'center' && r.pressed === 'true' && r.act; });
  await check('Top bar: Link adds an address to a block (shown under it, opens in a new tab); Move down and Duplicate work', async () => {
    await focusText(1); await sleep(100); await ev(() => document.querySelector('.pgbar .pgb-link').click()); await sleep(200);
    await p.keyboard.type('https://example.org/plan'); await p.keyboard.press('Enter'); await sleep(200);
    const chip = await ev(() => { const a = document.querySelectorAll('.pgrow')[1].querySelector('.pgurl'); return a && [a.textContent, a.target, a.rel].join(' '); });
    const id = await ev(() => PG.doc.blocks[1].id);
    await focusText(1); await ev(() => { document.querySelector('.pgbar .pgb-more').click(); document.querySelector('.ctbmenu .pgb-down').click(); }); /* #93: in ··· */ await sleep(150); const moved = await ev(id => PG.doc.blocks[2].id === id, id);
    await ev(() => { document.querySelector('.pgbar .pgb-more').click(); document.querySelector('.ctbmenu .pgb-dup').click(); }); await sleep(150); const dup = await ev(() => PG.doc.blocks[3].text === PG.doc.blocks[2].text && PG.doc.blocks[3].id !== PG.doc.blocks[2].id);
    return /example\.org _blank noopener/.test(chip) && moved && dup; });
  await check('Undo in the top bar undoes the last change', async () => {
    const n = await ev(() => PG.doc.blocks.length); await ev(() => document.querySelector('.pgbar .pgb-undo').click()); await sleep(150);
    return (await ev(() => PG.doc.blocks.length)) === n - 1; });
  await check('The toolbar and the panel follow the block you are in', async () => {
    await ev(() => document.querySelector('.pgsticky .pgtext').focus()); await sleep(100);
    const a = await ev(() => [document.querySelector('.pgpanel h3').textContent, document.querySelector('.pgbar .pgbtype').value, document.querySelector('.pgrow.cur .pgsticky') !== null]);
    await ev(() => document.querySelector('.pgcoltext').focus()); await sleep(100);
    const c = await ev(() => [document.querySelector('.pgpanel h3').textContent, document.querySelector('.pgbar .pgbtype').disabled]);
    return a[0] === 'Sticky note' && a[1] === 'sticky' && a[2] && c[0] === 'Columns' && c[1] === true; });
  await check('Esc leaves the text and keeps the block selected; Del then deletes it (with Undo)', async () => {
    const n = await ev(() => PG.doc.blocks.length); await focusText(0); await p.keyboard.press('Escape'); await sleep(100); // (after a rail popup closed by picking an option, the first Esc used to be swallowed)
    const sel = await ev(() => document.activeElement.classList.contains('pgmore') && document.querySelector('.pgrow.cur') === document.activeElement.closest('.pgrow'));
    await p.keyboard.press('Delete'); await sleep(200); const n1 = await ev(() => PG.doc.blocks.length);
    await ev(() => pgHistory('undo')); await sleep(150);
    const n2 = await ev(() => PG.doc.blocks.length); if (!(sel && n1 === n - 1 && n2 === n)) throw new Error(JSON.stringify({ sel, n, n1, n2, pops: await ev(() => [...document.querySelectorAll('.pop, .modal-bg')].map(x => x.className)) })); return true; });
  await check('Trash deletes the block you are in; with none it is off and says why', async () => {
    await focusText(0); const n = await ev(() => PG.doc.blocks.length); await ev(() => document.querySelector('.pgrail [data-tool=trash]').click()); await sleep(200);
    const n1 = await ev(() => PG.doc.blocks.length); await ev(() => pgHistory('undo')); await sleep(100);
    await ev(() => { PG.focusId = null; pgChrome(); }); const off = await ev(() => { const t = document.querySelector('.pgrail [data-tool=trash]'); return t.getAttribute('aria-disabled') === 'true' && /click into a block/.test(t.getAttribute('aria-label')); });
    return n1 === n - 1 && off; });
  await check('Page background (B): a colour with readable text, saved; Wide makes the page wider', async () => {
    await ev(() => document.querySelector('.pgrail [data-tool=select]').focus()); await p.keyboard.press('b'); await sleep(200);
    await ev(() => document.querySelector('.bgpick .bgcol[title=Forest]').click()); await sleep(200);
    const r = await ev(() => { const pp = document.querySelector('.pgpaper'); return { dark: pp.classList.contains('pdark'), ink: getComputedStyle(pp.querySelector('.pgtext')).color }; });
    await ev(() => [...document.querySelectorAll('.pgpanel .pbtn')].find(x => x.textContent === 'Wide').click()); await sleep(200);
    const w = await ev(() => [document.querySelector('.pgwrap').classList.contains('pgwide'), document.querySelector('.pgwrap').getBoundingClientRect().width]);
    const d = await saved();
    await ev(() => pgSetPage({ background: null, width: null })); await sleep(150);
    return r.dark && r.ink === 'rgb(243, 236, 223)' && w[0] && w[1] > 1000 && d.background === '#0F1A16' && d.width === 'wide'; });
  await check('The panel holds the template (moved from the header), and SOP still shows its fields', async () => {
    await p.select('.pgpanel .pgtpl', 'sop'); await sleep(200); const r = await ev(() => !!document.querySelector('.pgprops') && PG.doc.props.version === '1.0');
    await p.select('.pgpanel .pgtpl', 'blank'); await sleep(150); return r && !(await ev(() => document.querySelector('.pgmeta .pgtpl'))); });
  await check('Slash menu offers Sticky note, Columns and Link', async () => {
    await focusText(2); await ev(() => pgAddAt(PG.doc.blocks.length, 'p')); await sleep(100); await p.keyboard.type('/'); await sleep(200);
    const r = await ev(() => [...document.querySelectorAll('.pgtypemenu .mitem')].map(x => x.textContent).join('|')); await p.keyboard.press('Escape'); await sleep(100);
    return /Sticky note/.test(r) && /Columns/.test(r) && /Link/.test(r); });
  await check('Sent to Slides, a sticky note, columns and a link draw in the slide copy', async () => {
    const el = await ev(() => { const e = pgStaticEl(PG.doc.blocks); return [!!e.querySelector('.pgssticky.c-pink'), e.querySelectorAll('.pgscols p').length, !!e.querySelector('.pgslink')]; });
    return el[0] && el[1] === 3 && el[2]; });
  await shot('page-toolbars.png');
  await check('Tablet width: the panel hides behind Settings in the top bar, and opens in place', async () => {
    await p.setViewport({ width: 900, height: 820 }); await sleep(300);
    const a = await ev(() => [getComputedStyle(document.querySelector('.pgpanel')).display, getComputedStyle(document.querySelector('.pgb-settings')).display]);
    await ev(() => document.querySelector('.pgb-settings').click()); await sleep(150);
    const b2 = await ev(() => [getComputedStyle(document.querySelector('.pgpanel')).display, document.querySelector('.pgb-settings').getAttribute('aria-expanded')]);
    await ev(() => document.querySelector('.pgb-settings').click()); await sleep(100);
    return a[0] === 'none' && a[1] !== 'none' && b2[0] === 'flex' && b2[1] === 'true'; });
  await check('Phone width: nothing runs off the side; the rail sits at the bottom; the top bar stays under the tool tabs', async () => {
    await p.setViewport({ width: 390, height: 820 }); await sleep(300);
    const r = await ev(() => ({ ov: document.documentElement.scrollWidth - innerWidth, tv: $('#toolView').scrollWidth - $('#toolView').clientWidth, rail: document.querySelector('.pgrail').getBoundingClientRect().bottom > innerHeight - 80 }));
    await shot('page-toolbars-phone.png'); await p.setViewport({ width: 1440, height: 900 }); await sleep(200);
    if (r.ov > 0 || r.tv > 0 || !r.rail) throw new Error(JSON.stringify(r)); return true; });

  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
