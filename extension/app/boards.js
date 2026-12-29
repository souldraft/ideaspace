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
    chain = chain.then(async () => { try { await ready(); answer({ ok: await ops[m.op](m.args || {}) }); } catch (err) { answer({ error: String(err && err.message || err) }); } });
  });
})();
