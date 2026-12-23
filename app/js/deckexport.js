// Ideaspace — exporting a deck (step 2.9): PDF through the print window, and a self-contained web page (.html).
// Both use what the slides show now (the stored copies), never the sources: exporting never updates anything.
// The web page is built as DOM (text only through textContent) and serialised; its pictures are data: URLs, so it
// opens anywhere without loading anything. Loaded as a classic script after page.js.
const DECK_MM = { '16:9': [297, 167], '4:3': [297, 223], '1:1': [210, 210], A4: [297, 210] };

function openDeckExport(deck) {
  if (!deck || !deck.slides.length) return toast('This deck has no slides yet.');
  const notes = h('input', { type: 'checkbox', checked: localStorage.getItem('ideaspace.exportNotes') === '1' });
  notes.addEventListener('change', () => { try { localStorage.setItem('ideaspace.exportNotes', notes.checked ? '1' : '0'); } catch {} });
  let close;
  const row = (icon, title, sub, fn) => h('button', { class: 'xrow', type: 'button', onclick: async () => { close(); try { await fn(); } catch (e) { console.error(e); toast('Sorry, that export didn’t work: ' + (e.message || e)); } } },
    h('span', { class: 'xi' }, icon), h('span', {}, h('b', {}, title), sub ? h('small', {}, sub) : null));
  close = modal(`Export “${deck.title || 'Untitled deck'}”`, h('div', { class: 'xmenu' },
    h('p', { style: 'margin-top:0' }, `${plural(deck.slides.length, 'slide')}, as they look now. Items from other tools use their stored copies; nothing is updated.`),
    h('label', { class: 'agree plain', style: 'margin:0 0 6px' }, notes, h('span', {}, 'Include speaker notes')),
    row('📄', 'PDF', 'One page per slide — choose “Save as PDF” in the print window', () => printDeck(deck, { notes: notes.checked })),
    row('🌐', 'Web page (.html)', 'One file with every slide; opens in any browser, works offline', async () => downloadBlob(new Blob([await deckHtml(deck, { notes: notes.checked })], { type: 'text/html' }), safeName(deck.title || 'Ideaspace deck') + '.html'))));
}
async function deckAssets() { if (store.tools && (!DK_ASSETS || !DK_ASSETS.size)) DK_ASSETS = await store.tools.allAssets(); }

/** PDF: every slide on its own page (and its notes on the page after, if asked), then the print window. */
async function printDeck(deck, { notes = false } = {}) {
  await deckAssets();
  const [CW, CH] = DECK_PX[deck.size] || DECK_PX['16:9'], [W, H] = DECK_MM[deck.size] || DECK_MM['16:9'], k = (W * 96 / 25.4) / CW;
  document.querySelectorAll('#print, #deckPrintSize').forEach(e => e.remove());
  const size = h('style', { id: 'deckPrintSize' }); size.textContent = `@page{size:${W}mm ${H}mm;margin:0}@media print{#print .ppage{width:${W}mm;height:${H}mm}}`;
  const box = h('div', { id: 'print', 'data-deck': deck.id });
  deck.slides.forEach((s, i) => {
    const c = slideCanvas(deck, s); c.style.transform = `scale(${k})`; c.style.transformOrigin = '0 0'; c.style.position = 'absolute'; c.style.left = '0'; c.style.top = '0';
    box.append(h('div', { class: 'ppage dkppage', 'aria-label': `Slide ${i + 1}` }, c));
    if (notes) box.append(h('div', { class: 'ppage dkpnotespage' }, h('h2', {}, `${i + 1}. ${s.title || 'Slide ' + (i + 1)}`), h('p', {}, s.notes || 'No notes for this slide.')));
  });
  document.head.append(size); document.body.append(box);
  const done = () => { box.remove(); size.remove(); removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  toast('In the print window choose “Save as PDF”.');
  setTimeout(() => window.print(), 350);
  return box;
}

/** The CSS a slide needs, taken from this page's own style sheets (no file is fetched), with light-theme values. */
function deckCss() {
  const want = /\.(dk|mp|pgstatic|pgs|pgembed)/, skip = /#dkpresent|\.dkp(stage|bar|notes|count)|\.dkstrip|\.dkside|\.dkhead|\.dkbody|\.dkthumb|\.dkslide|body\.dark|\.dkwrap|\.edit/;
  let css = '';
  // #104: the rules live in @layer blocks; the layers and their order go along, so the same rule wins in the file
  const pick = rules => { let out = '';
    for (const r of rules) {
      if (r.nameList) out += r.cssText + '\n';
      else if (r.cssRules && typeof r.name === 'string' && /^@layer/.test(r.cssText)) { const inner = pick(r.cssRules); if (inner) out += `@layer ${r.name}{\n${inner}}\n`; }
      else if (r.selectorText && want.test(r.selectorText) && !skip.test(r.selectorText)) out += r.cssText + '\n';
    } return out; };
  for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch { continue; } css += pick(rules); }
  const vars = [...new Set([...css.matchAll(/var\((--[\w-]+)/g)].map(m => m[1]))];
  const dark = document.body.classList.contains('dark'); if (dark) document.body.classList.remove('dark');
  const cs = getComputedStyle(document.body), root = vars.map(v => `${v}:${cs.getPropertyValue(v).trim() || 'inherit'}`).join(';');
  if (dark) document.body.classList.add('dark');
  return `:root{${root}}\n${css}`;
}
/** The deck as one web page: a title, then each slide (scaled to the window) with its title and, if asked, notes. */
async function deckHtml(deck, { notes = false } = {}) {
  await deckAssets();
  const [CW, CH] = DECK_PX[deck.size] || DECK_PX['16:9'], title = deck.title || 'Untitled deck';
  const doc = document.implementation.createHTMLDocument(title);
  const meta = doc.createElement('meta'); meta.setAttribute('name', 'viewport'); meta.setAttribute('content', 'width=device-width, initial-scale=1'); doc.head.append(meta);
  const gen = doc.createElement('meta'); gen.setAttribute('name', 'generator'); gen.setAttribute('content', 'Ideaspace'); doc.head.append(gen);
  doc.documentElement.setAttribute('lang', document.documentElement.lang || 'en');
  const style = doc.createElement('style');
  style.textContent = `@layer page{body{margin:0;background:#EDE6D8;color:#14110F;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1100px;margin:0 auto;padding:32px 20px 64px}h1{font:400 40px/1.15 Georgia,serif;margin:0 0 6px}.xmeta{color:#5E564C;margin:0 0 28px}
.xslide{margin:0 0 36px}.xslide h2{font:600 16px/1.3 system-ui,sans-serif;margin:0 0 8px;color:#3B342D}
.xbox{position:relative;width:100%;aspect-ratio:${CW}/${CH};overflow:hidden;border-radius:10px;box-shadow:0 2px 10px rgba(0,0,0,.18);background:#F7F1E5}
.xbox>.dkcanvas{position:absolute;left:0;top:0;transform-origin:0 0}.xnotes{margin:10px 0 0;padding:10px 14px;border-left:3px solid #8E6E33;background:#fff;white-space:pre-wrap}
@media print{body{background:#fff}main{padding:0;max-width:none}.xslide{break-after:page;margin:0}.xbox{box-shadow:none;border-radius:0}}}
` + deckCss();
  doc.head.append(style);
  const main = h('main', {}, h('h1', {}, title), h('p', { class: 'xmeta' }, `${plural(deck.slides.length, 'slide')} · exported from Ideaspace on ${new Date().toLocaleDateString()}`));
  deck.slides.forEach((s, i) => main.append(h('section', { class: 'xslide', 'aria-label': `Slide ${i + 1}` }, h('h2', {}, `${i + 1}. ${s.title || 'Slide ' + (i + 1)}`),
    h('div', { class: 'xbox' }, slideCanvas(deck, s)), notes && s.notes ? h('div', { class: 'xnotes' }, s.notes) : null)));
  doc.body.append(doc.importNode(main, true));
  const js = doc.createElement('script');
  js.textContent = 'function fit(){document.querySelectorAll(".xbox").forEach(function(b){var c=b.firstElementChild;c.style.transform="scale("+(b.clientWidth/' + CW + ')+")"})}addEventListener("resize",fit);addEventListener("beforeprint",fit);fit();';
  doc.body.append(js);
  return '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
}
