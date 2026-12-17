// #118: captures the website's pictures and clips from the running app (no mock-ups).
// It opens app/ with the generic demo board in tools/site-demo/board.json, takes stills at 2x and records short
// clips, then writes WebP (+ AVIF) with a JPEG fallback and 720-wide copies into site/media/, and
// site/media/manifest.json (size and alt text of every file). Needs ffmpeg on PATH for the clips and AVIF;
// without it, it saves 4 to 6 still frames per clip instead.
// Usage: node tools/site-shots.js [appUrl]   (npm run site:shots, from tools/)
// The app must be served from the repo root, e.g. python -m http.server 8765 → http://localhost:8765/app/
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/';
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'site', 'media'), TMP = path.join(ROOT, 'site', '.frames');
const DEMO = JSON.parse(fs.readFileSync(path.join(__dirname, 'site-demo', 'board.json'), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hasFfmpeg = (() => { try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
const ff = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
const dataUrl = f => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'site-demo', f)).toString('base64');
const manifest = { made: 'tools/site-shots.js from tools/site-demo/board.json', files: {} };

async function openApp(browser, { width = 1280, height = 720, dpr = 2, dark = true, slow = false } = {}) {
  const ctx = browser.createBrowserContext ? await browser.createBrowserContext() : await browser.createIncognitoBrowserContext();
  const p = await ctx.newPage();
  await p.setRequestInterception(true);
  p.on('request', r => { const u = r.url(); if (/^(data|blob):/.test(u) || u.startsWith('http://localhost')) r.continue(); else r.abort(); });
  await p.evaluateOnNewDocument(() => { for (const [k, v] of [['saveme.seenHowTo', '1'], ['ideaspace.seenStart', '1'], ['ideaspace.checkUpdates', '0'], ['ideaspace.tourDone', '1'], ['ideaspace.motion', 'full']]) localStorage.setItem(k, v); });
  await p.setViewport({ width, height, deviceScaleFactor: dpr });
  await p.goto(APP + (slow ? '?slowmo' : ''), { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started, { timeout: 60000 });
  await sleep(600);
  const ev = (f, ...a) => p.evaluate(f, ...a);
  await ev(d => toggleTheme(d), dark);
  const demo = JSON.parse(JSON.stringify(DEMO));
  for (const c of demo.cards) if (c.img) c.img = dataUrl(c.img);
  const ids = await ev(async demo => {
    const sp = firstSpace();
    const bd = makeCard('board', sp, { title: demo.board.title, icon: demo.board.icon, x: 60, y: 60 });
    const ids = { board: bd.id };
    for (const c of demo.cards) { const { key, type, ...props } = c; ids[key] = makeCard(type, bd.id, props).id; }
    for (const [a, b] of demo.conns) addConn(ids[a], ids[b]);
    S.lastSave = bd.id;
    await saveNow(); openBoard(bd.id); render();
    window.__demo = ids; return ids;
  }, demo);
  await sleep(500);
  return { p, ctx, ev, ids };
}

// the board fitted to the view, nothing selected
async function showBoard(ev) {
  await ev(async () => { if (tool !== 'board') await setToolNow('board'); if (cur !== __demo.board) openBoard(__demo.board); select(null); if (typeof setMsel === 'function') setMsel([]); render(); zoomFitNow(); });
  await sleep(900);
}

async function still(p, name, alt, { clip } = {}) {
  const png = path.join(TMP, name + '.png');
  await p.screenshot({ path: png, clip });
  const vw = p.viewport(), w = Math.round((clip ? clip.width : vw.width) * vw.deviceScaleFactor);
  const sizes = [Math.min(w, 2080), 720];
  for (const sw of sizes) {
    const base = path.join(OUT, `${name}-${sw}`);
    if (hasFfmpeg) {
      ff(['-i', png, '-vf', `scale=${sw}:-2:flags=lanczos`, '-c:v', 'libwebp', '-quality', '78', base + '.webp']);
      ff(['-i', png, '-vf', `scale=${sw}:-2:flags=lanczos`, '-q:v', '4', base + '.jpg']);
      try { ff(['-i', png, '-vf', `scale=${sw}:-2:flags=lanczos,format=yuv420p`, '-c:v', 'libaom-av1', '-still-picture', '1', '-crf', '34', '-cpu-used', '6', base + '.avif']); } catch {}
    } else fs.copyFileSync(png, base + '.png');
  }
  const h = (clip ? clip.height : vw.height) / (clip ? clip.width : vw.width);
  for (const sw of sizes) manifest.files[`${name}-${sw}`] = { width: sw, height: Math.round(sw * h / 2) * 2, alt, kinds: fs.readdirSync(OUT).filter(f => f.startsWith(`${name}-${sw}.`)).map(f => path.extname(f).slice(1)) };
  console.log('still', name);
}

// Records the page while act() runs, through the DevTools screencast (frames with their real timestamps).
const SLOW = 5; // clips are recorded with ?slowmo (every animation 5× longer) and sped up again, for smooth frames
async function clip(p, name, alt, act, { seconds = 6, overlayOn = null } = {}) {
  const w = ms => sleep(ms * SLOW);
  const dir = path.join(TMP, name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const cdp = await p.createCDPSession(), frames = [];
  cdp.on('Page.screencastFrame', async f => { frames.push({ t: f.metadata.timestamp, data: f.data }); try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch {} });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 1 });
  const t0 = Date.now(); await act(w); const left = seconds * 1000 * SLOW - (Date.now() - t0); if (left > 0) await sleep(left);
  await cdp.send('Page.stopScreencast'); await cdp.detach();
  if (frames.length < 2) throw new Error('no frames for ' + name);
  const list = [];
  let sum = 0;
  frames.forEach((f, i) => { const fn = path.join(dir, String(i).padStart(4, '0') + '.jpg'); fs.writeFileSync(fn, Buffer.from(f.data, 'base64')); const d = i + 1 < frames.length ? (frames[i + 1].t - f.t) / SLOW : Math.max(1 / 30, seconds - sum); sum += d; list.push(`file '${fn.replace(/\\/g, '/')}'\nduration ${Math.max(d, 1 / 60).toFixed(4)}`); });
  list.push(`file '${path.join(dir, String(frames.length - 1).padStart(4, '0') + '.jpg').replace(/\\/g, '/')}'`);
  const listFile = path.join(dir, 'list.txt'); fs.writeFileSync(listFile, list.join('\n'));
  for (const sw of [1280, 720]) {
    const base = path.join(OUT, `${name}-${sw}`);
    // overlayOn: a small window (the save window) is shown over a blurred, darkened picture of the board
    const src = overlayOn ? ['-loop', '1', '-i', overlayOn, '-f', 'concat', '-safe', '0', '-i', listFile] : ['-f', 'concat', '-safe', '0', '-i', listFile];
    const fc = overlayOn
      ? `[0:v]scale=1280:720,boxblur=10:2,eq=brightness=-0.18[bg];[1:v]fps=30[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2:shortest=1,scale=${sw}:-2:flags=lanczos,format=yuv420p[v]`
      : `[0:v]scale=${sw}:-2:flags=lanczos,fps=30,format=yuv420p[v]`;
    ff([...src, '-filter_complex', fc, '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', sw === 1280 ? '30' : '31', '-movflags', '+faststart', '-t', String(seconds), base + '.mp4']);
    ff([...src, '-filter_complex', fc, '-map', '[v]', '-an', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '42', '-row-mt', '1', '-t', String(seconds), base + '.webm']);
    // the poster is the clip's first frame
    ff(['-i', base + '.mp4', '-frames:v', '1', '-c:v', 'libwebp', '-quality', '75', base + '-poster.webp']);
    ff(['-i', base + '.mp4', '-frames:v', '1', '-q:v', '5', base + '-poster.jpg']);
    manifest.files[`${name}-${sw}`] = { width: sw, height: Math.round(sw * 720 / 1280 / 2) * 2, alt, clip: true, seconds, kinds: ['mp4', 'webm'], poster: ['webp', 'jpg'] };
  }
  console.log('clip', name, frames.length, 'frames');
}

// Clips without ffmpeg: 5 still frames spread over the action, shown with crossfades.
async function stillFrames(p, name, alt, act) {
  const shots = []; const tick = setInterval(async () => { if (shots.length < 5) shots.push(await p.screenshot({ type: 'jpeg', quality: 80 }).catch(() => null)); }, 900);
  await act(); await sleep(4000); clearInterval(tick);
  shots.filter(Boolean).forEach((b, i) => { const f = `${name}-1280-f${i}.jpg`; fs.writeFileSync(path.join(OUT, f), b); manifest.files[`${name}-1280-f${i}`] = { width: 1280, height: 720, alt, kinds: ['jpg'] }; });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(TMP, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (f !== '.gitkeep') fs.rmSync(path.join(OUT, f));
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--hide-scrollbars'] });
  try {
    // ---- stills at 2x, dark walnut theme ----
    let { p, ev, ctx } = await openApp(browser, { dark: true });
    await showBoard(ev);
    await still(p, 'board', 'The Ideaspace board “Trip to Goa”: notes, a packing list and four saved web pages with pictures, joined by lines');
    // the card the Edit scene zooms into, as a fraction of the picture
    manifest.focus = await ev(() => { const r = document.querySelector(`.card[data-id="${__demo.beach}"]`).getBoundingClientRect(); return { x: +((r.left + r.width / 2) / innerWidth).toFixed(3), y: +((r.top + r.height / 2) / innerHeight).toFixed(3) }; });
    await ev(() => { select(__demo.beach); }); await sleep(500);
    await ev(() => { const b = document.querySelector(`.card[data-id="${__demo.beach}"] .ctb .tbstyle`) || document.querySelector('.ctb .tbstyle'); if (b) b.click(); }); await sleep(700);
    await still(p, 'edit', 'A saved web page card selected on the board, with its slim toolbar and the small Text style popover');
    await ev(() => { select(null); document.querySelectorAll('#stylePanel').forEach(x => x.classList.remove('open')); }); await sleep(300);
    await ev(async () => { await setToolNow('map'); }); await sleep(600);
    await ev(async () => { if (cur !== __demo.board) openBoard(__demo.board); await mapFromBoard(); }); await sleep(1600);
    await still(p, 'map', 'The same Trip to Goa board turned into a mind map, with the trip in the middle and branches for beaches, the fort, food and the market');
    await ev(async t => {
      const deck = { id: 'site-deck', title: t.title, spaceId: null, tags: [], size: '16:9', slides: t.slides.map((s, i) => ({ id: 's' + i, title: '', items: s.items })) };
      await store.tools.putToolDoc('decks', deck); await setToolNow('slides'); toolDocOpen = deck.id; await renderTool(); DK.sel = 't'; drawDeck();
    }, DEMO.deck); await sleep(1200);
    await still(p, 'slides', 'A slide in the Slides tool with a serif title and a bulleted text item selected, and its slim text toolbar');
    await ev(async () => { DK.sel = null; drawDeck(); await presentDeck(DK.deck, 0); }); await sleep(1800);
    if (!(await ev(() => !!document.querySelector('#dkpresent')))) throw new Error('Present did not open');
    await still(p, 'present', 'Presenting full screen: the Trip to Goa slide fills the screen');
    await p.keyboard.press('Escape'); await sleep(500);
    // Open Graph picture, 1200×630, light theme
    await ctx.close();
    ({ p, ev, ctx } = await openApp(browser, { width: 1200, height: 630, dpr: 1, dark: true }));
    await showBoard(ev);
    await p.screenshot({ path: path.join(OUT, 'og-1200.jpg'), type: 'jpeg', quality: 82 });
    manifest.files['og-1200'] = { width: 1200, height: 630, alt: 'The Ideaspace board Trip to Goa', kinds: ['jpg'] };
    // the save window as the 📌 button opens it (a small window)
    await ctx.close();
    ({ p, ev, ctx } = await openApp(browser, { width: 1280, height: 720, dpr: 1, dark: true }));
    const sv = DEMO.save, img = new URL('../tools/site-demo/' + sv.img, APP).href;
    const saveUrl = APP + '?save=1&url=' + encodeURIComponent(sv.url) + '&title=' + encodeURIComponent(sv.title) + '&desc=' + encodeURIComponent(sv.desc) + '&img=' + encodeURIComponent(img);
    const pop = await ctx.newPage(); await pop.setViewport({ width: 460, height: 640, deviceScaleFactor: 2 });
    await pop.setRequestInterception(true); pop.on('request', r => { const u = r.url(); if (/^(data|blob):/.test(u) || u.startsWith('http://localhost')) r.continue(); else r.abort(); });
    await pop.goto(saveUrl, { waitUntil: 'load' }); await sleep(1500);
    await still(pop, 'save', 'The Save to Ideaspace window: the page’s picture, title and description, a board to save into, and a Save button');
    await pop.close();

    // ---- clips at 1x, 1280×720, recorded in slow motion ----
    if (hasFfmpeg) {
      await ctx.close();
      ({ p, ev, ctx } = await openApp(browser, { width: 1280, height: 720, dpr: 1, dark: true, slow: true }));
      await showBoard(ev);
      // 1. save a page: the save window fills in, Save, and the card lands on the board
      const bgPng = path.join(TMP, 'save-bg.png'); await p.screenshot({ path: bgPng });
      const pop2 = await ctx.newPage(); await pop2.setViewport({ width: 460, height: 640, deviceScaleFactor: 1 });
      await pop2.setRequestInterception(true); pop2.on('request', r => { const u = r.url(); if (/^(data|blob):/.test(u) || u.startsWith('http://localhost')) r.continue(); else r.abort(); });
      await pop2.goto(saveUrl.replace('?save=1', '?slowmo&save=1').replace(encodeURIComponent(sv.title), encodeURIComponent('Sunset spots by the sea')), { waitUntil: 'load' }); await sleep(1200);
      await clip(pop2, 'clip-save-a', 'The save window filling in a note and saving the page', async w => {
        await w(700); const note = await pop2.$('textarea'); if (note) { await note.click(); await pop2.keyboard.type(sv.note, { delay: 70 * SLOW }); }
        await w(500); const btn = await pop2.$('.savebtn'); if (btn) await btn.click(); await w(800);
      }, { seconds: 4, overlayOn: bgPng });
      await pop2.close(); await p.bringToFront();
      await ev(() => { render(); }); await sleep(300);
      await clip(p, 'clip-save-b', 'The saved page lands on the board as a card with its picture', async w => { await w(400); await ev(async () => { S = migrate((await store.load()) || S); render(); }).catch(() => {}); await w(600); }, { seconds: 3 });
      // 2. make a map from this board
      await showBoard(ev);
      await clip(p, 'clip-map', 'The board becomes a mind map in one click', async w => { await w(600); await ev(async () => { await setToolNow('map'); await mapFromBoard(); }); }, { seconds: 6 });
      // 3. send cards to Slides
      await ev(async () => { await setToolNow('board'); openBoard(__demo.board); }); await showBoard(ev);
      await clip(p, 'clip-slides', 'Cards sent to Slides become a slide, then present full screen', async w => {
        await w(400); await ev(() => setMsel([__demo.goal, __demo.beach, __demo.food])); await w(900);
        const r = await ev(async () => { const r = await sendToSlides([__demo.goal, __demo.beach, __demo.food].map(id => S.cards[id]), { deckTitle: 'Trip to Goa', title: 'Trip to Goa' }); return r && { id: r.deck.id, i: r.index }; }); await w(1200);
        if (r) await ev(async r => { await openDeckAt(r.id, r.i); }, r); await w(1800);
      }, { seconds: 6 });
    } else {
      await showBoard(ev);
      await stillFrames(p, 'clip-map', 'The board becomes a mind map in one click', async () => { await ev(async () => { await setToolNow('map'); await mapFromBoard(); }); });
    }
    await ctx.close();
  } finally { await browser.close(); }
  // join the two save clips into one
  if (hasFfmpeg) for (const sw of [1280, 720]) for (const ext of ['mp4', 'webm']) {
    const a = path.join(OUT, `clip-save-a-${sw}.${ext}`), b = path.join(OUT, `clip-save-b-${sw}.${ext}`), out = path.join(OUT, `clip-save-${sw}.${ext}`);
    const lst = path.join(TMP, `join-${sw}-${ext}.txt`); fs.writeFileSync(lst, `file '${a.replace(/\\/g, '/')}'\nfile '${b.replace(/\\/g, '/')}'`);
    ff(['-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', ...(ext === 'mp4' ? ['-movflags', '+faststart'] : []), out]);
  }
  if (hasFfmpeg) for (const sw of [1280, 720]) {
    for (const k of ['webp', 'jpg']) fs.renameSync(path.join(OUT, `clip-save-a-${sw}-poster.${k}`), path.join(OUT, `clip-save-${sw}-poster.${k}`));
    for (const f of fs.readdirSync(OUT)) if (new RegExp(`^clip-save-[ab]-${sw}`).test(f)) fs.rmSync(path.join(OUT, f));
    manifest.files[`clip-save-${sw}`] = { ...manifest.files[`clip-save-a-${sw}`], alt: 'Saving a web page: the save window fills in, then the page lands on the board as a card', seconds: 7 };
    delete manifest.files[`clip-save-a-${sw}`]; delete manifest.files[`clip-save-b-${sw}`];
  }
  fs.rmSync(TMP, { recursive: true, force: true });
  for (const k of Object.keys(manifest.files)) manifest.files[k].bytes = Object.fromEntries(fs.readdirSync(OUT).filter(f => f.startsWith(k + '.') || f.startsWith(k + '-poster.')).map(f => [f, fs.statSync(path.join(OUT, f)).size]));
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
  const total = fs.readdirSync(OUT).reduce((s, f) => s + fs.statSync(path.join(OUT, f)).size, 0);
  console.log(`${Object.keys(manifest.files).length} entries, ${(total / 1048576).toFixed(2)} MB in site/media/`);
})().catch(e => { console.error(e); process.exit(1); });
