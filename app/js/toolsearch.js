// Ideaspace — search across the tools (step 2.9). The top search box already finds cards on boards (panels.js);
// this adds maps, outlines, pages and decks: titles, lines, ideas and notes, blocks and table cells, slide titles,
// notes and text. The documents are read from this device when the box is used (no index is kept, nothing leaves
// the device). A result opens the document at the matching line, idea, block or slide.
// Loaded as a classic script after deckexport.js; runSearch() in panels.js calls toolHits().
const TS = { docs: null, at: 0, loading: null };
const TS_LIC = { outline: 'list', map: 'map', page: 'page', slides: 'slides' };   // #101
const TS_ICON = { outline: '☰', map: '🧠', page: '📄', slides: '🎞' }, TS_NAME = { outline: 'Outline', map: 'Map', page: 'Page', slides: 'Slides' };

/** Read the four tools' documents (at most every 2 s); runs the search again when they arrive. */
function toolSearchLoad() {
  const st = typeof store !== 'undefined' && store.tools; if (!st || typeof st.toolDocs !== 'function' || !SLIDES_TOOL) return;
  if (TS.loading || Date.now() - TS.at < 2000) return;
  TS.loading = Promise.all(['outlines', 'maps', 'pages', 'decks'].map(s => st.toolDocs(s))).then(([outlines, maps, pages, decks]) => {
    TS.docs = { outlines, maps, pages, decks }; TS.at = Date.now(); TS.loading = null;
    if ($('#q').value.trim() && document.activeElement === $('#q')) runSearch();
  }, () => { TS.loading = null; });
}
/** Every searchable piece of text: [tool, doc, part, text]. */
function* toolTexts() {
  const d = TS.docs; if (!d) return;
  const s = v => typeof v === 'string' ? v : '';
  for (const o of d.outlines) { yield ['outline', o, null, s(o.title)]; for (const it of o.items) yield ['outline', o, it.id, s(it.text)]; }
  for (const m of d.maps) { yield ['map', m, null, s(m.title)]; for (const [k, n] of Object.entries(m.nodes)) { yield ['map', m, k, s(n.text)]; if (n.note) yield ['map', m, k, s(n.note)]; } for (const e of m.edges) if (e.label) yield ['map', m, e.from, s(e.label)]; }
  for (const p of d.pages) {
    yield ['page', p, null, s(p.title)];
    for (const b of p.blocks) {
      if (typeof b.text === 'string') yield ['page', p, b.id, b.text];
      for (const it of b.items || []) yield ['page', p, b.id, typeof it === 'string' ? it : s(it && it.t)];
      for (const r of b.rows || []) for (const c of r) yield ['page', p, b.id, s(c)];
      if (b.caption) yield ['page', p, b.id, s(b.caption)];
      for (const c of b.cols || []) yield ['page', p, b.id, s(c)];
      for (const n of b.notes || []) yield ['page', p, b.id, [s(n.text), s(n.url)].filter(Boolean).join(' ')];
      for (const m of b.mentions || []) if (m.title) yield ['page', p, b.id, s(m.title)];
    }
    for (const v of Object.values(p.props || {})) yield ['page', p, null, s(v)];
  }
  for (const k of d.decks) {
    yield ['slides', k, null, s(k.title)];
    for (const [i, sl] of k.slides.entries()) {
      yield ['slides', k, i, s(sl.title)]; if (sl.notes) yield ['slides', k, i, s(sl.notes)];
      for (const it of sl.items) {
        if (it.own) { yield ['slides', k, i, s(it.own.text)]; for (const x of it.own.items || []) yield ['slides', k, i, s(x)]; }
        const c = it.ref && it.ref.snapshot && it.ref.snapshot.content; if (c) for (const f of ['title', 'heading', 'text', 'caption', 'pageTitle']) if (c[f]) yield ['slides', k, i, s(c[f])];
        if (c) for (const x of [...(Array.isArray(c.items) ? c.items : []), ...(Array.isArray(c.blocks) ? c.blocks : [])]) yield ['slides', k, i, typeof x === 'string' ? x : s(x && (x.text || x.t))];
        if (c && Array.isArray(c.nodes)) for (const n of c.nodes) yield ['slides', k, i, Array.isArray(n && n.lines) ? n.lines.join('') : ''];
      }
    }
  }
}
/** Result rows for the search box (cards are listed first by panels.js). */
function toolHits(q, max = 30) {
  toolSearchLoad();
  const out = [], seen = new Set();
  for (const [tool, doc, part, text] of toolTexts()) {
    if (out.length >= max) break;
    if (!text || !text.toLowerCase().includes(q)) continue;
    const key = tool + doc.id + part; if (seen.has(key)) continue; seen.add(key);
    const i = text.toLowerCase().indexOf(q), from = Math.max(0, i - 30), snip = (from ? '…' : '') + text.slice(from, i + q.length + 50).replace(/\s+/g, ' ') + (i + q.length + 50 < text.length ? '…' : '');
    const where = TS_NAME[tool] + ' › ' + (doc.title || 'Untitled ' + (tool === 'slides' ? 'deck' : tool)) + (tool === 'slides' && part != null ? ` › slide ${part + 1}` : '');
    out.push(h('div', { class: 'res rtool', role: 'option', tabindex: '-1', onclick: () => openToolHit(tool, doc.id, part) },
      h('span', { 'aria-hidden': 'true' }, lic(TS_LIC[tool])), h('div', { style: 'min-width:0' }, h('div', { class: 'rt' }, snip), h('div', { class: 'rp' }, where))));
  }
  return out;
}
async function openToolHit(tool, docId, part) {
  $('#results').hidden = true; $('#q').value = '';
  if (tool === 'slides') return openDeckAt(docId, part == null ? 0 : part);
  if (tool === 'outline') { await setTool('outline'); OL.focusId = part; }
  if (tool === 'map') { await setTool('map'); MP.sel = part; }
  if (tool === 'page') { await setTool('page'); PG.focusId = part; }
  toolDocOpen = docId; await renderTool();
}
$('#q').addEventListener('focus', () => { TS.at = 0; toolSearchLoad(); });
