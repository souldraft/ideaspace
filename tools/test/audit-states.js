// #97: the screens and states the audit photographs (audit-shots.js) and checks (design-lint.js).
// Each state is { id, label, setup(p, ev, sleep) }. setup leaves the screen showing that state; reset() closes it again.
// Demo content is generic. Network outside localhost is blocked by openApp(), so link cards never fetch anything.

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function openApp(browser, app, { width, dark }) {
  const ctx = browser.createBrowserContext ? await browser.createBrowserContext() : await browser.createIncognitoBrowserContext();
  const p = await ctx.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true);
  p.on('request', r => { const u = r.url(); if (/^(data|blob):/.test(u) || u.startsWith('http://localhost')) r.continue(); else r.abort(); });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('ideaspace.tourDone', '1'); });
  await p.setViewport({ width, height: width <= 400 ? 844 : 860 });
  await p.goto(app, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started && !!document.querySelector('#canvas'), { timeout: 60000 });
  await sleep(800);
  const ev = (f, ...a) => p.evaluate(f, ...a);
  await ev(d => { if (typeof toggleTheme === 'function') toggleTheme(d); }, !!dark); await sleep(300);
  // one empty board and one full demo board
  await ev(async () => {
    const sp = firstSpace();
    const empty = makeCard('board', sp, { title: 'Empty board', x: 60, y: 60 });
    const full = makeCard('board', sp, { title: 'Project plan', x: 360, y: 60 });
    const b = full.id;
    const fr = makeCard('frame', b, { x: 60, y: 60, w: 560, h: 380, title: 'Week one' });
    const n1 = makeCard('note', b, { x: 100, y: 130, text: '## Goals\nShip the first draft\nAsk for feedback' });
    const n2 = makeCard('note', b, { x: 420, y: 130, text: 'Ideas to try next week', color: 'sage' });
    const td = makeCard('todo', b, { x: 100, y: 300, title: 'Tasks', items: [{ id: 't1', t: 'Write the outline', d: true }, { id: 't2', t: 'Draw the diagram', d: false }] });
    const lk = makeCard('link', b, { x: 700, y: 120, url: 'https://example.com/', title: 'Example site' });
    const sh = makeCard('shape', b, { x: 700, y: 360, shape: 'ellipse', text: 'Review' });
    addConn(n1.id, n2.id); addConn(n2.id, sh.id);
    await saveNow();
    window.__audit = { empty: empty.id, full: b, n1: n1.id, n2: n2.id, td: td.id, lk: lk.id, sh: sh.id, fr: fr.id };
    openBoard(b); render();
  });
  await sleep(600);
  return { p, ctx, ev, errors };
}

async function reset(p, ev) {
  for (let i = 0; i < 3; i++) { await p.keyboard.press('Escape'); await sleep(80); }
  await ev(() => {
    for (const s of ['#palette', '.dlg', '.pop', '.ctbpop', '.ctbmenu']) document.querySelectorAll(s).forEach(e => { if (e.id !== 'stylePanel') e.remove?.(); });
    document.querySelectorAll('#toast, .toast').forEach(t => t.classList.remove('show', 'leaving')); // toasts from the last state
    try { if (typeof PV_BUSY !== 'undefined' && window.__audit) { PV_BUSY.delete(__audit.lk); } if (typeof selectConn === 'function') selectConn(null); if (typeof setMsel === 'function') setMsel([]); select(null); } catch (e) {}
  });
  await sleep(150);
}

const onBoard = async ev => { await ev(async () => { if (typeof tool !== 'undefined' && tool !== 'board') await setToolNow('board'); if (cur !== __audit.full) openBoard(__audit.full); render(); }); await sleep(400); };
const toTool = async (ev, t) => { await ev(async t => { await setToolNow(t); }, t); await sleep(700); };

const STATES = [
  { id: 'board-empty', label: 'Board, empty', setup: async (p, ev) => { await ev(async () => { if (tool !== 'board') await setToolNow('board'); openBoard(__audit.empty); render(); }); await sleep(600); } },
  { id: 'board-full', label: 'Board with cards', setup: async (p, ev) => { await onBoard(ev); } },
  { id: 'note-selected', label: 'Selected note with its toolbar', setup: async (p, ev) => { await onBoard(ev); await ev(() => select(__audit.n1)); await sleep(400); } },
  { id: 'style-popover', label: 'Text style popover', setup: async (p, ev) => { await onBoard(ev); await ev(() => select(__audit.n1)); await sleep(300);
    await ev(() => { const b = document.querySelector('#canvas .card.sel > .ctb .tbstyle'); if (b) b.click(); else openStyle(__audit.n1); }); await sleep(500); } },
  { id: 'more-menu', label: 'The ··· menu of a card', setup: async (p, ev) => { await onBoard(ev); await ev(() => select(__audit.n1)); await sleep(300);
    await ev(() => { const b = document.querySelector('#canvas .card.sel > .ctb [aria-label="More actions"]'); b && b.click(); }); await sleep(400); } },
  { id: 'connector-selected', label: 'Selected line', setup: async (p, ev) => { await onBoard(ev); await ev(() => { const k = Object.values(S.conns).find(k => k.from === __audit.n1); selectConn(k.id); }); await sleep(400); } },
  { id: 'multi-select', label: 'Several cards selected', setup: async (p, ev) => { await onBoard(ev); await ev(() => setMsel([__audit.n1, __audit.n2, __audit.sh])); await sleep(400); } },
  { id: 'link-loading', label: 'Link card loading', setup: async (p, ev) => { await onBoard(ev); await ev(() => { PV_BUSY.add(__audit.lk); rerender(__audit.lk); }); await sleep(300); } },
  { id: 'map-empty', label: 'Map, empty', setup: async (p, ev) => { await toTool(ev, 'map'); } },
  { id: 'outline-empty', label: 'Outline, empty', setup: async (p, ev) => { await toTool(ev, 'outline'); } },
  { id: 'page-empty', label: 'Page, empty', setup: async (p, ev) => { await toTool(ev, 'page'); } },
  { id: 'slides-empty', label: 'Slides, empty', setup: async (p, ev) => { await toTool(ev, 'slides'); } },
  { id: 'map', label: 'Map made from the board', setup: async (p, ev) => { await toTool(ev, 'map'); await onBoard(ev); await ev(async () => { await mapFromBoard(); }); await sleep(900); } },
  { id: 'outline', label: 'Outline made from the board', setup: async (p, ev) => { await toTool(ev, 'outline'); await onBoard(ev); await ev(async () => { await outlineFromBoard(); }); await sleep(900); } },
  { id: 'page', label: 'Page made from the board', setup: async (p, ev) => { await toTool(ev, 'page'); await onBoard(ev); await ev(async () => { await pageFromBoard(); }); await sleep(900); } },
  { id: 'slides-text', label: 'Slides with a selected text item', setup: async (p, ev) => {
    await ev(async () => { const d = await store.tools.putToolDoc('decks', { id: 'audit-deck', title: 'Demo deck', spaceId: null, tags: [], size: '16:9',
      slides: [{ id: 's1', title: '', items: [
        { id: 'h', x: 120, y: 80, w: 700, h: 110, own: { type: 'heading', text: 'Quarterly review', style: { size: 44 } } },
        { id: 'a', x: 120, y: 230, w: 700, h: 200, own: { type: 'text', text: 'What went well\nWhat to change\nNext steps', style: { size: 24 } } }] }] });
      await setToolNow('slides'); toolDocOpen = d.id; await renderTool(); DK.sel = 'a'; drawDeck(); });
    await sleep(900); } },
  { id: 'present', label: 'Present', setup: async (p, ev) => { await onBoard(ev); await ev(() => present(null, { whole: true })); await sleep(1200); } },
  { id: 'palette', label: 'Command palette', setup: async (p, ev) => { await onBoard(ev); await ev(() => openPalette()); await sleep(400); } },
  { id: 'settings', label: 'Settings', setup: async (p, ev) => { await onBoard(ev); await ev(() => openSettings()); await sleep(500); } },
  { id: 'share', label: 'Share', setup: async (p, ev) => { await onBoard(ev); await ev(() => document.querySelector('#shareBtn').click()); await sleep(600); } },
  { id: 'collaborate', label: 'Collaborate', setup: async (p, ev) => { await onBoard(ev); await ev(() => openCollab()); await sleep(600); } },
];

// The smaller set photographed at 1000, 768 and 390 wide.
const SUBSET = ['board-full', 'note-selected', 'style-popover', 'more-menu', 'map', 'slides-text', 'palette', 'settings'];

module.exports = { openApp, reset, STATES, SUBSET, sleep };
