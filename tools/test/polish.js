// Polish pass, group B: the style popover opens only from the palette button and closes on Esc / another selection;
// a minimal text bar while typing; Layers and Actions icons have words and labels; spellcheck is off unless switched on.
// Usage: node test/polish.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await sleep(1500);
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
  await check('The palette button opens a compact popover beside the card, inside the view', async () => {
    await p.click('.card.sel > .ctb .tbstyle'); await sleep(300); await shot('polish-style.png');
    return ev(id => { const s = $('#stylePanel'), btn = document.querySelector('.card.sel > .ctb .tbstyle'); if (!s) return false;
      const a = s.getBoundingClientRect(), r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect();
      return (a.left >= r.right || a.right <= r.left) && a.top >= 0 && a.bottom <= innerHeight && a.width <= 240 && btn.classList.contains('on') && btn.getAttribute('aria-expanded') === 'true' && s.contains(document.activeElement); }, todo);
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
  await check('Layers and Actions: every icon has a word under it and a label', async () => {
    await ev(id => { select(id); openStyle(id); }, todo); await sleep(200);
    const r = await ev(() => [...document.querySelectorAll('#stylePanel .sts')].filter(s => /Layers|Actions/i.test(s.querySelector('label').textContent))
      .flatMap(s => [...s.querySelectorAll('.strow .pbtn')]).map(btn => [btn.querySelector('.pcap') && btn.querySelector('.pcap').textContent, btn.getAttribute('aria-label'), btn.title]));
    await shot('polish-layers.png'); await ev(() => closeStyle());
    const words = r.map(x => x[0]).join(',');
    if (words !== 'Back,Down,Up,Front,Duplicate,Copy link,Lock' || !r.every(x => x[1] && x[2])) throw new Error(JSON.stringify(r)); return true;
  });
  await check('Typing in a note: the bar shrinks to size, align, style and Done; size changes without leaving the text', async () => {
    await ev(id => { select(id); document.querySelector(`.card[data-id="${id}"] textarea`).focus(); }, note); await sleep(300);
    await p.keyboard.type('Hi'); await sleep(150); await shot('polish-typing.png');
    const shown = await ev(() => [...document.querySelectorAll('.card.sel > .ctb > *')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.getAttribute('aria-label') || e.textContent.trim()));
    const sizeBtn = await p.$('.card.sel > .ctb .tb-text[aria-label="Text size"]'); await sizeBtn.click(); await sleep(150);
    const after = await ev(id => [S.cards[id].tsize, document.activeElement.tagName, document.querySelector('.card.sel').classList.contains('typing'), document.querySelector('.card.sel .tbv').textContent], note);
    if (shown.join('|') !== 'Text size|Align text|Style|Done' || !(after[0] === 20 && after[1] === 'TEXTAREA' && after[2] && after[3] === 'L')) throw new Error(JSON.stringify({ shown, after })); return true;
  });
  await check('Done ends typing and the full bar comes back', async () => {
    await p.click('.card.sel > .ctb .tbdone'); await sleep(200);
    return ev(() => !document.querySelector('.card.typing') && document.activeElement.tagName !== 'TEXTAREA' && !!document.querySelector('.card.sel > .ctb select') && getComputedStyle(document.querySelector('.card.sel > .ctb .tbdone')).display === 'none');
  });
  await check('Spellcheck is off by default', async () => ev(id => document.body.spellcheck === false && document.querySelector(`.card[data-id="${id}"] textarea`).spellcheck === false, note));
  await check('Settings → Spellcheck turns it on, and it stays on after a reload', async () => {
    await ev(() => openSettings()); await sleep(300);
    const label = await ev(() => { const t = $('#spellToggle'); return t && !t.checked && /Spellcheck/.test(t.parentNode.textContent); });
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
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
