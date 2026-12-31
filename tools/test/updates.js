// #173: the Update button right after the Slides tab; the Updates window (notes from version.json, as plain text); Update now
// keeps the last change; the website updates by itself only when nobody is using the window; the Windows app's side of it.
// version.json, the Windows app's /api/ and, for "the new build arrived", js/core.js are answered by this test. Nothing is
// downloaded or installed, and no Ideaspace.exe is needed. Usage: node test/updates.js [appUrl] [shotDir]
const puppeteer = require('puppeteer-core'), fs = require('fs'), path = require('path');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3], sleep = ms => new Promise(r => setTimeout(r, ms)), results = [], errors = [], asked = []; // asked: every address in the whole run
const EVIL = 'Bold <b>x</b> <img src=x onerror="window.__evil=1">';
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r === true && errors.length === n, name, JSON.stringify(r) + errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  let p, urls, web, desk; // web: what version.json says; desk: the Windows app's answers (null: the website)
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
  const started = () => p.waitForFunction(() => typeof started !== 'undefined' && started && typeof UPD !== 'undefined', { timeout: 60000 });
  const json = (r, o, status = 200) => r.respond({ status, contentType: 'application/json', headers: { 'X-Rev': String(++desk.rev) }, body: JSON.stringify(o) });
  /** A new window. build: what version.json says (default: the same as the app); arrives: the reloaded app really is that build. */
  const open = async (o = {}) => {
    if (p) await p.browserContext().close(); const ctx = await b.createBrowserContext(); p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); urls = []; desk = null;
    web = { version: '9.9.9', add: 0, notes: ['First new thing', EVIL], fail: false, arrives: false, ...o };
    await p.setRequestInterception(true);
    p.on('request', async r => { const u = new URL(r.url()); urls.push(r.url()); asked.push(r.url());
      try {
        if (u.pathname.endsWith('/version.json')) return web.fail ? r.respond({ status: 503, body: 'no' }) : r.respond({ contentType: 'application/json', body: JSON.stringify({ version: web.version, build: BUILD + web.add, date: '2026-12-31', notes: web.notes, windows: null }) });
        if (web.arrives && u.pathname.endsWith('/js/core.js')) return r.respond({ contentType: 'text/javascript', body: CORE.replace(/const APP_BUILD = \d+/, `const APP_BUILD = ${BUILD + web.add}`) });
        if (desk && u.pathname.startsWith('/api/')) return desk.answer(r, u);
        if (/^(data|blob):/.test(r.url()) || u.origin === new URL(APP).origin) return r.continue();
        r.abort();
      } catch (e) { errors.push('test: ' + e.message); } });
    await p.evaluateOnNewDocument(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); localStorage.setItem('ideaspace.previews', 'off'); });
    await p.setViewport({ width: o.width || 1300, height: 860 }); await p.goto(APP); await started(); await sleep(600);
    await ev(() => { const bd = makeCard('board', firstSpace(), { title: 'Updates' }); makeCard('note', bd.id, { id: 'nUpd', x: 300, y: 150, text: 'before' }); save(); openBoard(bd.id); }); await sleep(700); await ev(() => { window.__stay = 1; });
  };
  const APPJS = new URL('js/core.js', APP).href, CORE = await (await fetch(APPJS)).text(), BUILD = +CORE.match(/const APP_BUILD = (\d+)/)[1];
  /** Did the page reload within ms? */
  const reloaded = async (ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) { try { if (await ev(() => !window.__stay && typeof started !== 'undefined' && !!started && typeof UPD !== 'undefined')) return true; } catch {} } return false; };
  const button = () => ev(() => { const u = document.getElementById('updTop'), r = u.getBoundingClientRect(), last = document.querySelector('[data-tool-tab=slides]').getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), n = u.querySelector('.badge');
    return { gap: Math.round(r.left - last.right), row: Math.abs((r.top + r.bottom) / 2 - (last.top + last.bottom) / 2) <= 2, size: [r.width, r.height], hit: !!hit && u.contains(hit), dot: n.getClientRects().length > 0, name: u.getAttribute('aria-label') }; });
  const text = () => ev(() => (document.querySelector('.modal') || {}).innerText || '');
  const openWindow = async () => { await p.click('#updTop'); await p.waitForFunction(() => { const a = document.querySelector('.updarea'); return a && !/Looking for/.test(a.textContent); }, { timeout: 8000 }); return text(); };
  const hide = on => ev(on => { for (const [k, v] of [['hidden', on], ['visibilityState', on ? 'hidden' : 'visible']]) Object.defineProperty(document, k, { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, on);
  const toastText = () => ev(() => { const t = document.getElementById('toast'); return t.classList.contains('show') ? t.textContent : ''; });

  /* ---------- the button and the window ---------- */
  await open();
  for (const w of [1300, 900]) await check(`${w} px: the Update button is right after the Slides tab, and nothing covers it`, async () => { await p.setViewport({ width: w, height: 860 }); await sleep(350); const r = await button(); return r.gap >= 0 && r.gap <= 16 && r.row && r.size[0] >= 24 && r.hit && /^Update/.test(r.name) || r; });
  await check('390 px: Update is in the ··· menu, and opens the window', async () => { await p.setViewport({ width: 390, height: 820 }); await sleep(350); await p.click('#moreBtn'); await sleep(350); const seen = await ev(() => [document.getElementById('updateTool'), document.getElementById('updTop')].map(e => e.getClientRects().length > 0)); await p.click('#updateTool'); await sleep(600); const t = await text(); await p.keyboard.press('Escape'); await p.setViewport({ width: 1300, height: 860 }); await sleep(300); return seen[0] && !seen[1] && /^Updates/.test(t) || { seen, t }; });
  const menuDot = () => ev(() => { const c = getComputedStyle(document.getElementById('moreBtn'), '::after'); return !/^(none|normal)$/.test(c.content) && c.display !== 'none'; });
  await check('Same build: no dot, and the window says you have the newest version', async () => { const t = await openWindow(), r = await button(), now = await ev(() => !!document.querySelector('.updnow')); await p.keyboard.press('Escape'); return !r.dot && /newest version/i.test(t) && !now && /newest version/i.test(r.name) || { r, t }; });
  await check('version.json can’t be had: the window says so, and doesn’t say you have the newest version', async () => { web.fail = true; const t = await openWindow(); await p.keyboard.press('Escape'); web.fail = false; return /Couldn’t look/i.test(t) && !/newest version/i.test(t) || t; });
  await check('An older build on the website gives no dot', async () => { web.add = -1; const t = await openWindow(), r = await button(); await p.keyboard.press('Escape'); return !r.dot && /newest version/i.test(t) || { r, t }; });

  await open({ add: 1 });
  await check('A higher build: the dot comes by itself, soon after the start', async () => { await p.waitForFunction(() => UPD.ready, { timeout: 9000 }); const r = await button(); await shot('bar-new-version'); return r.dot && r.hit && /ready/.test(r.name) || r; });
  await check('800 px and below, where Update is in the ··· menu, the ··· button has the dot; above it only Update has it', async () => { const out = []; for (const w of [390, 800, 801, 1300]) { await p.setViewport({ width: w, height: 860 }); await sleep(300); out.push([w, await menuDot(), await ev(() => document.querySelector('#updTop .badge').getClientRects().length > 0)]); } return out.every(([w, m, u]) => m === (w <= 800) && u === (w > 800)) || out; });
  await check('The window shows the notes as plain text, also one with HTML in it, and an Update now button', async () => {
    urls.length = 0; const t = await openWindow(), r = await ev(() => ({ li: [...document.querySelectorAll('.updnotes li')].map(x => x.textContent), html: document.querySelectorAll('.updnotes li *').length, evil: !!window.__evil, btn: (document.querySelector('.updnow') || {}).textContent }));
    for (const dark of [false, true]) { await ev(d => document.body.classList.toggle('dark', d), dark); await sleep(250); await shot('updates-window-' + (dark ? 'dark' : 'light')); } await ev(() => document.body.classList.remove('dark')); await p.keyboard.press('Escape');
    return r.li.length === 2 && r.li[0] === 'First new thing' && r.li[1] === EVIL && !r.html && !r.evil && /Update now/.test(r.btn) && !/newest version/i.test(t) || { r, t }; });
  await check('Looking for an update asks only this website’s version.json, nothing else', async () => { const u = urls.filter(x => !/^(data|blob):/.test(x)); return u.length === 1 && u[0] === new URL('version.json', APP).href || u; });

  /* ---------- Update now ---------- */
  const updateNow = async words => { await openWindow(); await ev(w => { S.cards.nUpd.text = w; save(); document.querySelector('.updnow').click(); }, words); return reloaded(12000); };
  await check('Update now: a note changed a moment before is kept, the page reloads; the build is still the old one, so it doesn’t say “updated”', async () => { const r = await updateNow('changed just before'); await sleep(2500); const t = await toastText(), note = await ev(() => S.cards.nUpd.text); return r && note === 'changed just before' && !/was updated/.test(t) || { r, note, t }; });
  await check('When the new build really came: “Ideaspace was updated”, once', async () => {
    await ev(() => { window.__stay = 1; }); web.arrives = true; const r = await updateNow('second change'); await p.waitForFunction(() => /was updated/.test(document.getElementById('toast').textContent), { timeout: 6000 }).catch(() => {}); const t = await toastText(), g = await ev(() => [S.cards.nUpd.text, APP_BUILD]);
    await p.reload(); await started(); await sleep(2500); const again = await toastText(); return r && /Ideaspace was updated/.test(t) && g[0] === 'second change' && g[1] === BUILD + 1 && !/was updated/.test(again) || { r, t, g, again }; });

  /* ---------- by itself ---------- */
  const ready = async o => { await open({ add: 1, ...o }); await ev(() => checkUpdates(true)); return ev(() => UPD.ready); };
  await check('By itself when the window is hidden: a change made just before is kept', async () => { if (!await ready()) return 'not ready'; await ev(() => { S.cards.nUpd.text = 'then hidden'; save(); }); await hide(true); const r = await reloaded(12000); return r && await ev(() => S.cards.nUpd.text) === 'then hidden' || { r }; });
  await check('That reload didn’t bring the new build: it doesn’t reload again and again', async () => { await sleep(4500); await ev(() => { window.__stay = 1; }); await ev(() => checkUpdates(true)); await hide(true); const a = await reloaded(8000), b2 = a || (await ev(() => { UPD.active = 0; for (let i = 0; i < 3; i++) updTick(); }), await reloaded(2500)); return await ev(() => UPD.ready) && !a && !b2 || { a, b2 }; });
  await check('By itself after 10 minutes without a key, click or movement', async () => { if (!await ready()) return 'not ready'; await ev(() => { UPD.active = Date.now() - 9 * 60e3; updTick(); }); const nine = await reloaded(2000); await ev(() => { UPD.active = Date.now() - 10 * 60e3 - 1000; updTick(); }); const ten = await reloaded(); return !nine && ten || { nine, ten }; });
  await check('Not while you use it: a movement or a key starts the 10 minutes again', async () => { if (!await ready()) return 'not ready'; const out = []; for (const go of [() => p.mouse.move(500 + Math.random() * 90, 600), () => p.keyboard.press('Shift')]) { await ev(() => { UPD.active = 0; }); await go(); await ev(() => { updTick(); }); out.push(await reloaded(1500)); } return !out.some(Boolean) || out; });
  // each of these stops it; without it the same window does update, so the check can't pass for another reason
  const blocks = { 'a dialog is open': [() => { window.__close = window.__close || modal('Question', h('p', {}, 'Not finished')); }, () => window.__close()], 'the setting is off': [() => updSet('autoUpdate', false), () => updSet('autoUpdate', true)], 'in a live session': [() => document.body.classList.add('co-live'), () => document.body.classList.remove('co-live')], 'a menu is open': [() => window.__x || document.body.append(window.__x = h('div', { class: 'pop' }, 'Menu')), () => window.__x.remove()], 'the tour is on': [() => window.__x || document.body.append(window.__x = h('div', { class: 'coach' }, 'Tour')), () => window.__x.remove()], 'a board saves to a file': [() => FILES.links.set('bX', { name: 'x.json' }), () => FILES.links.delete('bX')], 'the last change isn’t saved': [() => { SAVE_STATE.failed = true; }, () => { SAVE_STATE.failed = false; }] };
  for (const [name, [on, off]] of Object.entries(blocks)) await check(`Not by itself when ${name}, hidden or idle; it does afterwards`, async () => {
    if (!await ready()) return 'not ready'; const go = f => ev(`(() => { (${f})(); UPD.active = 0; updTick(); })()`);
    await go(on); const idle = await reloaded(1500); await ev(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); }); await go(on); const hid = await reloaded(1500); await go(off); const after = await reloaded(); return !idle && !hid && after || { idle, hid, after }; });
  await check('Not by itself while a deck is presented; it does afterwards', async () => {
    if (!await ready()) return 'not ready'; await ev(async () => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('no')); await presentDeck(await store.tools.putToolDoc('decks', { id: 'dUp', title: 'Talk', spaceId: null, tags: [], size: '16:9', frozen: false, slides: [{ id: 's1', title: 'One', items: [] }] })); }); await sleep(500);
    const on = await ev(() => !!document.querySelector('#dkpresent') && !document.fullscreenElement); await ev(() => { UPD.active = 0; updTick(); }); const idle = await reloaded(1500); await hide(true); const hid = await reloaded(6500); await p.keyboard.press('Escape'); await sleep(500); const gone = await ev(() => !document.querySelector('#dkpresent')); await ev(() => { UPD.active = 0; updTick(); }); const after = await reloaded(); return on && !idle && !hid && gone && after || { on, idle, hid, gone, after }; });

  /* ---------- while the new version is being fetched ---------- */
  /** Fetching the new version takes as long as this test wants: window.__go() ends it. */
  const slow = () => ev(() => { window.__go = null; navigator.serviceWorker.getRegistration = async () => ({ update: () => new Promise(r => { window.__go = r; }) }); });
  const fetching = () => p.waitForFunction(() => !!window.__go, { timeout: 6000 });
  await check('Words typed on the board while it updates are still there after the reload', async () => {
    if (!await ready()) return 'not ready'; await slow(); await openWindow(); await p.click('.updnow'); await fetching(); await ev(() => { select('nUpd'); const t = document.querySelector('.card[data-id="nUpd"] textarea:not(.nhead):not(.nsub)'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }); await p.keyboard.type(' and typed meanwhile'); await ev(() => window.__go());
    const r = await reloaded(12000), note = await ev(() => S.cards.nUpd.text); return r && note === 'before and typed meanwhile' || { r, note }; });
  await check('Words typed in an open outline while it updates are still there after the reload', async () => {
    if (!await ready()) return 'not ready'; await ev(async () => { const d = await store.tools.putToolDoc('outlines', { id: 'oUp', title: 'Trip', spaceId: null, tags: [], items: [{ id: 'a', text: 'Pack', depth: 0, kind: 'text' }] }); await setTool('outline'); toolDocOpen = d.id; await renderTool(); }); await sleep(500);
    await slow(); await openWindow(); await p.click('.updnow'); await fetching(); await ev(() => { const t = document.querySelector('.olrow[data-id="a"] .oltext'); t.focus(); if (t.setSelectionRange) t.setSelectionRange(t.value.length, t.value.length); else getSelection().selectAllChildren(t), getSelection().collapseToEnd(); }); await p.keyboard.type(' the tent'); const shown = await ev(() => { const t = document.querySelector('.olrow[data-id="a"] .oltext'); return t.value || t.textContent; }); await ev(() => window.__go());
    const r = await reloaded(12000), kept = await ev(async () => (await store.tools.toolDoc('outlines', 'oUp')).items[0].text); return r && shown === 'Pack the tent' && kept === shown || { r, shown, kept }; });
  await check('An update by itself is given up when you come back before the reload; when you don’t, it goes on', async () => {
    const run = async back => { if (!await ready()) return 'not ready'; await slow(); await hide(true); await p.waitForFunction(() => !!window.__go, { timeout: 9000 }); if (back) { await hide(false); await p.mouse.move(520 + Math.random() * 50, 640); } await ev(() => window.__go()); return reloaded(back ? 3000 : 8000); };
    const back = await run(true), free = await ev(() => !UPD.busy), away = await run(false); return back === false && free && away === true || { back, free, away }; });
  await check('The switch in the window is what turns it off and on', async () => { if (!await ready()) return 'not ready'; await openWindow(); const flip = () => ev(() => { const c = document.querySelector('.modal .agree input'); c.click(); return [c.checked, updAuto()]; }); const a = await flip(), b2 = await flip(); await p.keyboard.press('Escape'); return JSON.stringify([a, b2]) === '[[false,false],[true,true]]' || { a, b2 }; });

  /* ---------- the Windows app ---------- */
  /** This window acts as if Ideaspace.exe serves it; every request to /api/ is answered here and written down in desk.log. */
  const desktop = async (status, o = {}) => {
    await open(); const was = await ev(() => APP_VERSION);
    desk = { rev: 1, log: [], pings: 0, status: { state: 'ready', latest: '9.9.9', version: was, notes: ['Faster start'], date: '', can: true, auto: true, error: '', ...status }, ...o };
    desk.answer = (r, u) => { const what = r.method() + ' ' + u.pathname + u.search; desk.log.push(what + (r.method() === 'PUT' && /typed in the app/.test(r.postData() || '') ? ' (with the change)' : ''));
      if (u.pathname === '/api/ping') { desk.pings++; const v = desk.ping ? desk.ping(desk.pings) : was; return v ? json(r, { app: 'x', version: v }) : r.abort(); }
      if (what === 'POST /api/update?do=install') { if (desk.refuse) return json(r, {}, 400); if (desk.after) Object.assign(desk.status, desk.after); return json(r, {}); }
      if (u.pathname === '/api/update') { if (/auto-/.test(u.search)) desk.status.auto = /on$/.test(u.search); return json(r, desk.status); }
      return json(r, {}); };
    await ev(() => { store.desktop = true; });
  };
  const installs = () => desk.log.filter(x => /do=install/.test(x)).length;
  await check('Windows app, ready: “Restart and update” saves first, then asks for the restart; the page is covered and takes no typing, and reloads when the new version answers', async () => {
    await desktop({}, { ping: n => n < 3 ? null : '9.9.9' }); const t = await openWindow(), dot = (await button()).dot, btn = await ev(() => document.querySelector('.updnow').textContent); await shot('updates-window-windows-app');
    await ev(() => { S.cards.nUpd.text = 'typed in the app'; save(); document.querySelector('.updnow').click(); }); await sleep(700); const wait = await text();
    const covered = await ev(() => { const v = document.querySelector('.updveil'), at = [[20, 20], [640, 430], [300, 200], [1280, 840]].map(a => document.elementFromPoint(...a)); return !!v && at.every(e => v.contains(e)); });
    await ev(() => document.querySelector('.card[data-id="nUpd"] textarea:not(.nhead):not(.nsub)').focus()); await p.keyboard.type('xx'); const typed = await ev(() => document.querySelector('.card[data-id="nUpd"] textarea:not(.nhead):not(.nsub)').value); const r = await reloaded(12000), put = desk.log.findIndex(x => /PUT .*with the change/.test(x)), ins = desk.log.indexOf('POST /api/update?do=install');
    return dot && /Restart and update/.test(btn) && /9\.9\.9 is ready/.test(t) && /Faster start/.test(t) && /work is saved/.test(wait) && r && put >= 0 && ins > put && installs() === 1 && !/x/.test(typed) && covered || { typed, covered, dot, btn, t, wait, r, log: desk.log }; });
  await check('Windows app: the new version did not start: no reload, it says which version you have and that your boards are fine', async () => { await desktop({}, { after: { state: 'error', error: 'did not start' } }); await openWindow(); await p.click('.updnow'); await p.waitForFunction(() => /boards are fine/.test(document.getElementById('toast').textContent), { timeout: 9000 }).catch(() => {}); const t = await toastText(), g = await ev(() => [!!window.__stay, !document.querySelector('.modal'), UPD.busy]); return /did not start/.test(t) && /stays at \d/.test(t) && g[0] && g[1] && !g[2] || { t, g }; });
  await check('Windows app: the restart is refused: it says so and goes on as it was', async () => { await desktop({}, { refuse: true }); await openWindow(); await p.click('.updnow'); await sleep(1200); const t = await toastText(), g = await ev(() => [!!window.__stay, !document.querySelector('.modal')]); return /could not start/.test(t) && g[0] && g[1] || { t, g }; });
  await check('Windows app, an error: the window says your boards are fine and offers the download; no dot', async () => { await desktop({ state: 'error', error: 'the file was damaged' }); const t = await openWindow(), r = await ev(() => ({ now: !!document.querySelector('.updnow'), a: (document.querySelector('.updarea a') || {}).href })), dot = (await button()).dot; return /the file was damaged/.test(t) && /boards are fine/.test(t) && !r.now && /releases\/latest\/download\/Ideaspace\.exe$/.test(r.a) && !dot || { t, r, dot }; });
  await check('Windows app that can’t replace itself (can: false): the download link instead of the button, and never by itself', async () => { await desktop({ can: false }); const t = await openWindow(), r = await ev(() => ({ now: !!document.querySelector('.updnow'), a: document.querySelector('.updarea a'), href: (document.querySelector('.updarea a') || {}).href })); await p.keyboard.press('Escape'); await ev(() => { UPD.active = 0; updTick(); }); await sleep(1200); return !r.now && /Ideaspace\.exe$/.test(r.href) && /Download Ideaspace 9\.9\.9/.test(t) && !installs() || { t, r, log: desk.log }; });
  await check('Windows app: while it downloads the window says you can go on, and shows the button when it is ready', async () => { await desktop({ state: 'downloading' }); const t = await openWindow(); desk.status.state = 'ready'; const ok = await p.waitForSelector('.updnow', { timeout: 6000 }).then(() => true, () => false); return /being downloaded/.test(t) && ok || { t, ok }; });
  await check('Windows app: not while you use it, nor with the switch off; by itself when idle', async () => { await desktop({}, { ping: () => '9.9.9' }); await openWindow(); await p.click('.modal .agree input'); await sleep(400); const off = desk.log.includes('POST /api/update?do=auto-off'); await p.keyboard.press('Escape'); await ev(() => { UPD.active = 0; updTick(); }); await sleep(800); const a = installs(); await ev(() => { UPD.auto = true; UPD.active = Date.now(); updTick(); }); await sleep(800); const c = installs(); await ev(() => { UPD.active = 0; updTick(); }); const r = await reloaded(); return off && !a && !c && installs() === 1 && desk.log.includes('POST /api/update?do=install-quiet') && r || { off, a, c, r, log: desk.log }; });

  await check('Windows app updated from another window: this old page reloads at a quiet moment, without installing anything', async () => { await desktop({ state: 'none', version: '9.9.9' }); await ev(() => checkUpdates(true)); await ev(() => { UPD.active = Date.now(); updTick(); }); const busy = await reloaded(1500); await ev(() => { UPD.active = 0; updTick(); }); const r = await reloaded(); return !busy && r && !installs() || { busy, r, log: desk.log }; });
  await check('Windows app updated from another window: the Updates window in the old page doesn’t say it has the newest version', async () => { await desktop({ state: 'none', version: '9.9.9' }); const t = await openWindow(); return !/You have the newest version/.test(t) || t; });

  await check('In the whole run, no request went to api.github.com', async () => { const u = asked.filter(x => /github/.test(x)); return asked.length > 100 && !u.length || u; });

  await b.close(); let bad = 0; for (const [ok, n, d] of results) { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${ok ? '' : '  ' + d}`); if (!ok) bad++; } console.log(`${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
