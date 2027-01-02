// Runs in Ideaspace's own page (in the page's world, so it can use Ideaspace's functions). It wakes up only when
// link.js, beside it, passes on a request from the extension. Works with the website and with the Windows app 2.9.2.
(() => {
  if (window === window.top) return;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const ready = async () => { for (let i = 0; i < 300; i++) { try { if (started) return; } catch { /* not loaded yet */ } if (document.querySelector('.fatal')) throw new Error('fatal'); await sleep(100); } throw new Error('slow'); };
  /** The boards as they are now: another tab may have changed them since the last request. */
  const fresh = async () => { const s = await store.load(); if (s) { S = migrate(s); Object.values(S.cards).forEach(c => { maxZ = Math.max(maxZ, c.z || 0); }); if (typeof startEngine === 'function') await startEngine(); } };
  const list = () => {
    const out = [{ id: 'unsorted', title: 'Unsorted', kind: 'unsorted', depth: 0 }];
    for (const sp of S.spaces) {
      out.push({ id: sp.id, title: sp.name, kind: 'space', depth: 0 });
      for (const b of boardTree(null, sp.id)) out.push({ id: b.id, title: b.title, kind: 'board', depth: b.depth, icon: S.cards[b.id].icon || '', color: S.cards[b.id].color || '' });
    }
    return out;
  };
  const canSaveTo = id => typeof id === 'string' && (isRoot(id) || !!(S.cards[id] && S.cards[id].type === 'board' && alive(S.cards[id])));

  /* A live session (Collaborate) runs in an Ideaspace tab. The tabs of one browser can talk to each other; ask who is live. */
  const talk = (msg, ms) => new Promise(res => {
    if (!('BroadcastChannel' in window)) return res(null);
    const ch = new BroadcastChannel('ideaspace-clip'), q = Math.random().toString(36).slice(2), end = v => { clearTimeout(t); ch.close(); res(v); }, t = setTimeout(() => end(null), ms);
    ch.onmessage = e => { if (e.data && e.data.re === q) end(e.data); };
    ch.postMessage(Object.assign({ q }, msg));
  });

  const str = (v, n) => String(v == null ? '' : v).slice(0, n);
  /** The address that opens the page at the quote. Pages that use #/… as their own address are left alone. */
  const toQuote = (u, at) => { if (!/^text=[^\s#&]+$/.test(at || '') || /#[!/]/.test(u) || u.includes(':~:')) return u; return safeUrl(u + (u.includes('#') ? '' : '#') + ':~:' + at) || u; };
  /** A clip as the fields of a card. Empty fields are left out. */
  const fields = c => {
    const note = str(c.note, 50000).trim(), p = { id: c.id };
    const put = (k, v) => { if (v) p[k] = v; };
    put('site', str(c.site, 100)); put('author', str(c.author, 200)); put('published', str(c.published, 40)); p.clipped = +c.clipped || Date.now();
    if (c.kind === 'image') { p.src = c.img; put('text', [str(c.title, 300).trim(), note].filter(Boolean).join('\n')); put('source', safeUrl(c.url)); return ['image', p]; }
    if (c.kind === 'note' || !safeUrl(c.url)) { p.text = [str(c.title, 300).trim(), str(c.quote, 200000), note].filter(Boolean).join('\n\n'); return ['note', p]; }
    p.url = safeUrl(c.url); if (c.quote) p.url = toQuote(p.url, c.at); p.title = str(c.title, 300).trim() || hostOf(c.url);
    p.text = [c.quote ? '“' + str(c.quote, 200000).trim() + '”' : '', note].filter(Boolean).join('\n\n');
    if (c.quote) p.pv = 1; // a quote needs no page picture
    else { if (safeUrl(c.img)) p.img = safeUrl(c.img); put('desc', str(c.desc, 400)); }
    return ['link', p];
  };

  /** The same page can have many addresses: without the parts that only count visitors, the #part and the last slash. */
  const plain = u => { try { const x = new URL(u); for (const k of [...x.searchParams.keys()]) if (/^(utm_.+|fbclid|gclid|msclkid|mc_cid|mc_eid|igshid)$/i.test(k)) x.searchParams.delete(k); return x.hostname.replace(/^www\./, '') + (x.port ? ':' + x.port : '') + x.pathname.replace(/\/$/, '') + x.search + (/^#[!/]/.test(x.hash) ? x.hash : ''); } catch { return ''; } };
  /** Which of these pages are on a board already: { clip id: { board, title } }. A quote from a page is not the page. */
  const have = pages => {
    const at = new Map(), out = {}; if (!pages || !pages.length) return out;
    for (const c of Object.values(S.cards)) if (c.type === 'link' && c.url && !(c.pv && /^“/.test(c.text || '')) && alive(c)) { const k = plain(c.url), w = at.get(k); if (k && (!w || (c.created || 0) > (w.created || 0))) at.set(k, c); }
    for (const p of pages.slice(0, 50)) { const c = at.get(plain(p.url)); if (c) out[p.id] = { board: c.board, title: boardTitle(c.board) }; }
    return out;
  };

  /** #185: after the move, a clip saved at the old address would be missed. The app notes the move in this address's storage. */
  const here = () => { let at = 0; try { at = +localStorage.getItem('ideaspace.movedAt') || 0; } catch { /* no storage */ } if (at && !store.desktop) throw new Error('moved-away'); };

  const ops = {
    async boards({ pages }) {
      await fresh();
      const live = await talk({ t: 'who' }, 300), l = live && live.live ? live.live : null;
      return { boards: list(), last: canSaveTo(S.lastSave) ? S.lastSave : 'unsorted', live: l, saved: have(pages) };
    },
    async create({ title, near }) {
      await fresh();
      const b = makeCard('board', near && near !== 'unsorted' && canSaveTo(near) ? path(near)[0] : firstSpace(), { title: str(title, 200).trim() });
      await saveNow(); await saved([b.id]);
      return { id: b.id, boards: list() };
    },
    async save({ board, clips }) {
      await fresh();
      if (!canSaveTo(board)) throw new Error('no-board');
      for (const c of clips) { if (S.cards[c.id]) continue; const [type, p] = fields(c); makeCard(type, board, p); } // already there: a repeated request after a slow answer
      S.lastSave = board; await saveNow(); await saved(clips.map(c => c.id));
      return { title: boardTitle(board) };
    },
    /** #171: bookmarks as link cards, four in a row, under everything on the board. A page that is on this board already is left out.
        pv: Ideaspace doesn't look up previews for them by itself, so no list of bookmarks goes to a preview service. */
    async bookmarks({ board, links }) {
      await fresh();
      if (!canSaveTo(board)) throw new Error('no-board');
      const tall = c => c.h || (c.type === 'todo' ? 110 + 34 * Math.max(1, (c.items || []).length) : c.type === 'note' || c.type === 'link' ? (c.type === 'link' ? (c.img ? 330 : 170) : 90) + 22 * String(c.text || '').split('\n').reduce((n, l) => n + 1 + Math.floor(l.length / Math.max(20, (c.w || 280) / 8)), 0) : 320);
      const mine = new Set(links.map(l => l.id)), old = Object.values(S.cards).filter(c => c.board === board && !c.trashed && !mine.has(c.id));
      const there = new Set(old.filter(c => c.type === 'link' && c.url).map(c => plain(c.url))), top = old.length ? Math.max(...old.map(c => (c.y || 0) + tall(c))) + 60 : 60, ids = []; let skipped = 0, y = top, row = 0;
      for (const l of links) {
        const url = safeUrl(l.url), k = plain(url); if (!url || !k || there.has(k)) { skipped++; continue; } there.add(k);
        const i = ids.push(l.id) - 1, title = str(l.title, 300).trim() || hostOf(url); if (i && i % 4 === 0) { y += row; row = 0; }
        row = Math.max(row, 200, 130 + 26 * Math.ceil((title.length + (title.match(/[\u2e80-\uffef]/g) || []).length) / 28)); // a long name makes the whole row taller
        if (S.cards[l.id]) continue; // a repeated request after a slow answer
        makeCard('link', board, { id: l.id, url, title, x: 60 + (i % 4) * 320, y, pv: 1 });
      }
      if (ids.length) { S.lastSave = board; await saveNow(); await saved(ids); }
      return { title: boardTitle(board), ids, skipped };
    },
    /** Take back a save: the cards go to the Trash, where you can still restore them. */
    async undo({ ids }) {
      await fresh(); const mine = ids.filter(id => S.cards[id]), now = Date.now();
      for (const id of mine) if (!S.cards[id].trashed) S.cards[id].trashed = now;
      if (mine.length) await saveNow(); const s = await store.load(); if (mine.some(id => s.cards[id] && !s.cards[id].trashed)) throw new Error('not-saved');
      return { n: mine.length };
    },
    /** A board of somebody else's live session: hand the clips to the tab in the session, which asks the owner. */
    async suggest({ board, clips }) {
      const cards = clips.map(c => { const [type, p] = fields(c); return Object.assign({ type }, p); });
      if (cards.some(c => (c.text || '').length > 6000)) throw new Error('too-long'); // the session would cut it (clipClean in clipshare.js)
      const r = await talk({ t: 'suggest', board, cards }, 9000);
      if (!r) throw new Error('no-session'); if (r.error) throw new Error(r.error);
      return { title: r.title, host: r.host };
    }
  };
  /** Only say “saved” when it can be read back from storage. */
  const saved = async ids => { const s = await store.load(); if (!s || ids.some(id => !s.cards[id])) throw new Error('not-saved'); };

  let chain = Promise.resolve(); // one request after another
  document.addEventListener('ideaspace-clip-ask', e => {
    let m; try { m = JSON.parse(e.detail); } catch { return; }
    if (!Object.hasOwn(ops, m.op)) return;
    const answer = o => document.dispatchEvent(new CustomEvent('ideaspace-clip-answer', { detail: JSON.stringify(Object.assign({ n: m.n }, o)) }));
    answer({ here: true });
    chain = chain.then(async () => { try { await ready(); here(); answer({ ok: await ops[m.op](m.args || {}) }); } catch (err) { answer({ error: String(err && err.message || err) }); } });
  });
})();
