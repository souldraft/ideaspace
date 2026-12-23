// Ideaspace — templates and growth. Loaded as a classic script, in order, by index.html (all files share one global scope).
/* --- templates --- */
function builder(board) {
  const add = (type, props) => makeCard(type, board, props).id;
  return {
    shape: (kind, x, y, w, hh, text, o = {}) => add('shape', Object.assign({ kind, x, y, w, h: hh, text }, o)),
    text: (x, y, w, text, o = {}) => add('shape', Object.assign({ kind: 'text', x, y, w, text, sketch: false, fs: 20 }, o)),
    note: (x, y, w, text, color = 'white') => add('note', { x, y, w, text, color }),
    todo: (x, y, w, title, items) => add('todo', { x, y, w, title, items: items.map(t => ({ id: uid(), t, d: false })) }),
    frame: (x, y, w, hh, title) => add('frame', { x, y, w, h: hh, title }),
    link: (from, to, o = {}) => addConn(from, to, o),
  };
}
const TEMPLATES = [
  { id: 'mind', icon: '🧠', title: 'Mind map', desc: 'A central idea with branches. Press Tab on any idea to grow it.', boardIcon: '🧠', color: '#a88de2', build(T) {
    const fill = ['#dbe9fd', '#def3d4', '#fde0e3', '#ebe2fc'], o = i => ({ sketch: false, fill: fill[i], fs: 16 });
    const L = { head: 'none', color: '#8a8580' };
    const c = T.shape('ellipse', 560, 300, 240, 120, 'Main idea', { sketch: false, fill: '#fff4bf', fs: 22, bold: true });
    const b = [T.shape('rect', 920, 150, 200, 70, 'Branch one', o(0)), T.shape('rect', 920, 460, 200, 70, 'Branch two', o(1)), T.shape('rect', 240, 150, 200, 70, 'Branch three', o(2)), T.shape('rect', 240, 460, 200, 70, 'Branch four', o(3))];
    b.forEach(x => T.link(c, x, L));
    T.link(b[0], T.shape('rect', 1210, 90, 170, 56, 'Idea', Object.assign(o(0), { fs: 14 })), L);
    T.link(b[0], T.shape('rect', 1210, 180, 170, 56, 'Idea', Object.assign(o(0), { fs: 14 })), L);
    T.link(b[2], T.shape('rect', 20, 110, 150, 56, 'Idea', Object.assign(o(2), { fs: 14 })), L);
    T.text(240, 650, 760, 'Tip: click an idea and press Tab to add a child, Enter for a sibling. Drag the ⊕ handle to connect anything.', { fs: 14, stroke: '#5d5953' });
  } },
  { id: 'pitch', icon: '🚀', title: 'Pitch deck', desc: '11 slides: problem, solution, market, business model, team, the ask. Press ▶ Present.', boardIcon: '🚀', color: '#f0b44c', build(T) {
    const W = 800, H = 450, GX = 120, GY = 140;
    const slides = [
      ['Title', 'Your company', 'One sentence: what you do, and for whom.'],
      ['Problem', 'The problem', 'What hurts today? Tell one real story about a real customer.'],
      ['Solution', 'Our solution', 'How you make the pain go away. Show, don’t tell.'],
      ['Why now', 'Why now?', 'What changed (technology, rules, habits) that makes this possible today?'],
      ['Market', 'Market size', ''],
      ['Product', 'The product', 'Paste screenshots or a demo link here.'],
      ['Business model', 'How we make money', 'Who pays, how much, how often?'],
      ['Traction', 'Traction', ''],
      ['Competition', 'Competition', ''],
      ['Team', 'The team', ''],
      ['The ask', 'The ask', 'How much are you raising, and what will it achieve?'],
    ];
    slides.forEach(([name, title, prompt], i) => {
      const x = 60 + (i % 3) * (W + GX), y = 80 + Math.floor(i / 3) * (H + GY);
      T.frame(x, y, W, H, `${i + 1}. ${name}`);
      T.text(x + 50, y + 44, W - 100, title, { fs: i ? 34 : 48, bold: true, stroke: '#1e1e1e' });
      if (prompt) T.text(x + 50, y + (i ? 120 : 150), W - 100, prompt, { fs: 18, stroke: '#5d5953' });
      if (name === 'Problem') ['Pain 1', 'Pain 2', 'Pain 3'].forEach((p, k) => T.shape('rect', x + 50 + k * 240, y + 230, 210, 140, p, { fill: '#fde0e3' }));
      if (name === 'Solution') { const a = T.shape('rect', x + 60, y + 230, 260, 140, 'Before', { fill: '#ececec' }), b = T.shape('rect', x + 480, y + 230, 260, 140, 'After', { fill: '#def3d4' }); T.link(a, b, { color: '#1e1e1e' }); }
      if (name === 'Market') [['TAM', 'everyone who could use it', 300], ['SAM', 'who you can reach', 230], ['SOM', 'who you will win first', 170]].forEach(([t, d, s], k) => T.shape('ellipse', x + [30, 350, 600][k], y + 120 + (300 - s) / 2, s, s, `${t}\n${d}`, { fill: ['#dbe9fd', '#def3d4', '#fff4bf'][k], fs: 15 }));
      if (name === 'Traction') T.todo(x + 50, y + 130, 360, 'Milestones', ['First 10 users', 'First paying customer', 'Monthly growth %']);
      if (name === 'Competition') ['Us — fast & simple', 'Competitor A', 'Competitor B', 'Doing nothing'].forEach((t, k) => T.shape('ellipse', x + 70 + (k % 2) * 360, y + 140 + Math.floor(k / 2) * 135, 300, 105, t, { fill: k ? 'none' : '#fff4bf', fs: 15 }));
      if (name === 'Team') ['Name — role', 'Name — role', 'Name — role'].forEach((t, k) => T.shape('ellipse', x + 60 + k * 240, y + 150, 200, 200, t + '\nwhy you', { fill: '#ebe2fc', fs: 15 }));
      if (name === 'The ask') T.todo(x + 50, y + 200, 380, 'Use of funds', ['Product — 40%', 'Growth — 40%', 'Team — 20%']);
    });
  } },
  { id: 'kanban', icon: '📋', title: 'Project plan', desc: 'To do · Doing · Done columns with task lists.', boardIcon: '📋', color: '#4f7df3', build(T) {
    [['To do', '#fde0e3'], ['Doing', '#fff4bf'], ['Done', '#def3d4']].forEach(([t, f], i) => {
      const x = 60 + i * 380;
      T.text(x + 10, 50, 300, t, { fs: 24, bold: true });
      T.shape('rect', x, 100, 340, 620, '', { sketch: false, fill: f, stroke: '#d6d0c8' });
      T.todo(x + 20, 120, 300, t === 'Done' ? 'Finished' : 'Tasks', t === 'To do' ? ['Plan the first step', 'Collect references'] : t === 'Doing' ? ['Draft version'] : ['Kick-off']);
    });
  } },
  { id: 'journal', icon: '🌱', title: 'Learning journal', desc: 'Remember what you learn and build, week by week.', boardIcon: '🌱', color: '#7fb77e', build(T) {
    T.text(60, 40, 700, 'This week I built & learned…', { fs: 30, bold: true, sketch: true });
    const c = T.shape('ellipse', 470, 210, 240, 120, 'Week of …', { fill: '#fff4bf', fs: 20, bold: true });
    [['🏆 Wins', '#def3d4', 820, 120], ['💡 What I learned', '#dbe9fd', 820, 330], ['❓ Questions', '#fde0e3', 120, 120], ['➡️ Next week', '#ebe2fc', 120, 330]]
      .forEach(([t, f, x, y]) => T.link(c, T.shape('rect', x, y, 240, 110, t, { fill: f, fs: 17 }), { head: 'none', color: '#8a8580' }));
    T.note(380, 480, 420, 'Save useful links here with the 📌 Ideaspace button. In a few months, open 📈 Growth to see how much you have built.', 'yellow');
  } },
  /* #30: starter boards for writing and finding out. Notes hold a prompt to write over. */
  { id: 'thesis', icon: '🎓', title: 'Thesis plan', desc: 'Question, sources, argument and chapters, with a list of next steps.', boardIcon: '🎓', color: '#8fb3d9', build(T) {
    const L = { head: 'none', color: '#8a8580' };
    T.text(60, 30, 700, 'Thesis plan', { fs: 30, bold: true });
    const q = T.shape('ellipse', 480, 110, 340, 130, 'Your research question', { fill: '#fff4bf', fs: 20, bold: true });
    const why = T.note(60, 120, 300, 'Why it matters\nWho needs the answer, and what is not known yet?', 'yellow');
    const claim = T.note(940, 120, 300, 'Your answer in one sentence\nChange it as you learn more.', 'green');
    T.link(why, q, L); T.link(q, claim, { color: '#2f9e44', label: 'leads to' });
    T.text(60, 310, 300, 'Sources', { fs: 22, bold: true }); T.text(480, 310, 300, 'Argument', { fs: 22, bold: true }); T.text(940, 310, 300, 'Chapters', { fs: 22, bold: true });
    const src = ['Source 1\nWhat does it say? Where can I use it?', 'Source 2\nDoes it agree with source 1?', 'Source 3\nWhat is missing here?'].map((t, i) => T.note(60, 360 + i * 150, 300, t, 'blue'));
    const arg = ['Point 1', 'Point 2', 'What speaks against it'].map((t, i) => T.shape('rect', 500, 360 + i * 150, 300, 90, t, { sketch: false, fill: i < 2 ? '#def3d4' : '#fde0e3', fs: 16 }));
    src.forEach((x, i) => T.link(x, arg[i], { color: '#1971c2', label: i ? '' : 'supports' }));
    T.todo(940, 360, 300, 'Chapters', ['Introduction', 'What others have found', 'Method', 'Results', 'Discussion', 'Conclusion']);
    T.todo(940, 660, 300, 'Next steps', ['Agree the question', 'Read three key sources', 'Write one rough page']);
  } },
  { id: 'investigation', icon: '🔎', title: 'Investigation', desc: 'What you know, what you think and what to check, on one timeline.', boardIcon: '🔎', color: '#c9a678', build(T) {
    T.text(60, 30, 800, 'Investigation: what happened?', { fs: 30, bold: true });
    [['What we know', '#def3d4', ['A fact, and where it comes from', 'Another fact']], ['What we think', '#fff4bf', ['A possible reason', 'Another possible reason']], ['What to check', '#dbe9fd', ['Who can confirm this?', 'Which record shows it?']]].forEach(([t, f, notes], i) => {
      const x = 60 + i * 400; T.text(x, 95, 300, t, { fs: 22, bold: true }); T.shape('rect', x, 145, 360, 325, '', { sketch: false, fill: f, stroke: '#d6d0c8' });
      if (i < 2) notes.forEach((n, k) => T.note(x + 30, 175 + k * 140, 300, n, 'white')); else T.todo(x + 30, 175, 300, 'To check', notes);
    });
    T.text(60, 520, 300, 'Timeline', { fs: 22, bold: true });
    const steps = ['First sign', 'What changed', 'When it was noticed', 'Now'].map((t, i) => T.shape('rect', 60 + i * 300, 580, 220, 90, t, { sketch: false, fill: '#ececec', fs: 16 }));
    steps.slice(1).forEach((x, i) => T.link(steps[i], x, { color: '#1971c2', straight: true }));
    T.note(60, 730, 560, 'Conclusion\nWrite it only when every line above has a source.', 'pink');
  } },
  { id: 'blog', icon: '✍️', title: 'Blog post', desc: 'From idea to published: reader, outline, pictures and a checklist.', boardIcon: '✍️', color: '#e8a87c', build(T) {
    T.text(60, 30, 400, 'Blog post', { fs: 30, bold: true });
    const idea = T.note(60, 110, 320, 'The idea in one sentence\nWhat will the reader know or do at the end?', 'yellow'), who = T.note(60, 290, 320, 'The reader\nWho are they, and what do they search for?', 'pink');
    T.text(500, 70, 320, 'Outline', { fs: 22, bold: true });
    const parts = ['Opening: a short story or a question', 'Main point 1', 'Main point 2', 'Main point 3', 'Ending: one thing to try today'].map((t, i) => T.shape('rect', 500, 110 + i * 130, 340, 80, t, { sketch: false, fill: i === 0 || i === 4 ? '#fff4bf' : '#dbe9fd', fs: 16 }));
    parts.slice(1).forEach((x, i) => T.link(parts[i], x, { color: '#1971c2', straight: true })); T.link(idea, parts[0], { color: '#1971c2' });
    T.text(960, 70, 320, 'Pictures and links', { fs: 22, bold: true });
    T.shape('rect', 960, 110, 320, 200, 'Paste or drop\na picture here', { stroke: '#b5aea6', fs: 15 });
    T.note(960, 340, 320, 'Links to mention\nPaste them on the board to save them as cards.', 'blue');
    T.todo(960, 500, 320, 'Before you publish', ['Read it aloud once', 'Cut what is not needed', 'Check names, dates and links', 'Add a clear title', 'Describe each picture in words']);
  } },
  { id: 'mood', icon: '🎨', title: 'Mood board', desc: 'Colours, words and pictures for a look and feel.', boardIcon: '🎨', color: '#e9a6b3', build(T) {
    T.text(60, 40, 600, 'Mood board', { fs: 30, bold: true });
    ['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'].forEach((f, i) => T.shape('ellipse', 60 + i * 120, 110, 96, 96, '', { sketch: false, fill: f, stroke: f }));
    T.note(700, 110, 300, 'Mood words:\ncalm · warm · natural · bold', 'pink');
    for (let i = 0; i < 6; i++) T.shape('rect', 60 + (i % 3) * 330, 260 + Math.floor(i / 3) * 250, 300, 220, 'Paste or drop\na picture here', { stroke: '#b5aea6', fs: 15 });
  } },
];
function openTemplates() {
  const grid = h('div', { class: 'tgrid' }), mine = h('div', { class: 'tgrid' });
  let close;
  const fillMine = () => {
    mine.replaceChildren(h('button', { class: 'tcard add', title: 'Save the board you are on as a template you can reuse', onclick: async () => { if (await saveAsTemplate()) fillMine(); } },
      h('div', { class: 'ti' }, '+'), h('b', {}, 'Create your own'), h('small', {}, `Save “${boardTitle(cur === 'unsorted' ? curSpace : cur)}” as a template to reuse any time.`)));
    S.myTemplates.slice().sort((a, b) => b.created - a.created).forEach(t => mine.append(h('div', { class: 'tcard mine', role: 'button', tabindex: 0, onclick: () => { close(); t.kind === 'group' ? useGroupTemplate(t) : useMyTemplate(t); } },
      h('div', { class: 'tact' },
        h('span', { title: 'Rename', onclick: async e => { e.stopPropagation(); const n = await ask('Rename template', 'Name', t.title); if (n) { t.title = n.slice(0, 60); save(); fillMine(); } } }, '✎'),
        h('span', { title: 'Delete template', onclick: e => { e.stopPropagation(); if (confirm(`Delete the template “${t.title}”? Boards you already made from it stay.`)) { S.myTemplates = S.myTemplates.filter(x => x !== t); save(); fillMine(); } } }, lic('trash'))),
      h('div', { class: 'ti' }, t.icon || '⭐'), h('b', {}, t.title), h('small', {}, `${t.cards.length} card${t.cards.length === 1 ? '' : 's'} · saved ${new Date(t.created).toLocaleDateString()}`))));
  };
  TEMPLATES.forEach(t => grid.append(h('button', { class: 'tcard', onclick: () => { close(); useTemplate(t); } }, h('div', { class: 'ti' }, t.icon), h('b', {}, t.title), h('small', {}, t.desc))));
  fillMine();
  close = modal('Start from a template', h('div', {}, h('p', {}, 'Each template becomes a new board here, ready to edit.'),
    h('div', { class: 'tsec' }, 'YOUR TEMPLATES'), mine, h('div', { class: 'tsec' }, 'READY-MADE'), grid));
  const m = document.querySelectorAll('.modal'); m[m.length - 1].classList.add('wide');
}
/* Your own templates: a copy of a board (and the boards inside it), kept with your data so backups include them. */
async function saveAsTemplate() {
  const root = cur === 'unsorted' ? curSpace : cur;
  const ids = descendants(root).filter(id => S.cards[id] && !S.cards[id].trashed && alive(S.cards[id]));
  if (!ids.length) { toast('This board is empty — add some cards first, then save it as a template.'); return false; }
  const rb = S.cards[root];
  const name = await ask('Save this board as a template', 'Template name', boardTitle(root));
  if (!name) return false;
  const set = new Set(ids);
  const cards = ids.map(id => { const c = JSON.parse(JSON.stringify(S.cards[id])); if (c.board === root) c.board = '@root'; delete c.trashed; return c; });
  const conns = Object.values(S.conns).filter(k => set.has(k.from) && set.has(k.to)).map(k => JSON.parse(JSON.stringify(k)));
  S.myTemplates.push({ id: 't' + uid(), title: name.slice(0, 60), icon: (rb && rb.icon) || '⭐', color: (rb && rb.color) || '#f0b44c', created: Date.now(), cards, conns });
  save(); toast(`Saved “${name}” as a template. Find it under Templates → Your templates.`);
  return true;
}
function useMyTemplate(t) {
  if (cur === 'unsorted') { openBoard(curSpace); return setTimeout(() => useMyTemplate(t), 50); }
  const b = makeCard('board', cur, Object.assign({ title: t.title, icon: t.icon, color: t.color }, freeSpot(cur)));
  const map = { '@root': b.id }; t.cards.forEach(c => map[c.id] = uid());
  const now = Date.now();
  t.cards.forEach(c => { const n = JSON.parse(JSON.stringify(c)); n.id = map[c.id]; n.board = map[c.board] || b.id; n.created = now; S.cards[n.id] = n; maxZ = Math.max(maxZ, n.z || 0); });
  t.conns.forEach(k => { const id = uid(); S.conns[id] = Object.assign(JSON.parse(JSON.stringify(k)), { id, from: map[k.from], to: map[k.to] }); });
  save(); openBoard(b.id);
  setTimeout(() => { showContent(); toast(`“${t.title}” is ready — a fresh copy you can change freely.`); }, 80);
}
function useTemplate(t) {
  if (cur === 'unsorted') { openBoard(curSpace); return setTimeout(() => useTemplate(t), 50); }
  const b = makeCard('board', cur, Object.assign({ title: t.title, icon: t.boardIcon, color: t.color }, freeSpot(cur)));
  t.build(builder(b.id));
  save(); openBoard(b.id);
  setTimeout(() => { showContent(); toast(`“${t.title}” is ready. It’s a new board, so you can rename it.`); }, 80);
}

/* --- growth: how much you have built --- */
function openGrowth() {
  const all = Object.values(S.cards).filter(c => alive(c));
  const n = t => all.filter(c => c.type === t).length;
  const byDay = {};
  all.forEach(c => { if (c.created) { const k = new Date(c.created).toDateString(); byDay[k] = (byDay[k] || 0) + 1; } });
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const start = new Date(today); start.setDate(start.getDate() - 7 * 26 + 1); start.setDate(start.getDate() - start.getDay());
  const heat = h('div', { class: 'heat' });
  for (const d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) { const v = byDay[d.toDateString()] || 0; heat.append(h('i', { class: v ? 'l' + (v < 2 ? 1 : v < 4 ? 2 : v < 8 ? 3 : 4) : '', title: `${d.toLocaleDateString()}: ${v} added` })); }
  let streak = 0; for (const d = new Date(today); byDay[d.toDateString()]; d.setDate(d.getDate() - 1)) streak++;
  const week = all.filter(c => c.created > Date.now() - 7 * 864e5).length;
  const first = all.reduce((m, c) => c.created && c.created < m ? c.created : m, Date.now());
  const sites = {}; all.filter(c => c.type === 'link').forEach(c => { const h0 = hostOf(c.url); if (h0) sites[h0] = (sites[h0] || 0) + 1; });
  const top = Object.entries(sites).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const stat = (v, t) => h('div', { class: 'stat' }, h('b', {}, String(v)), h('span', {}, t));
  const body = h('div', {},
    h('p', {}, `Since ${new Date(first).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })} you have collected ${all.length} ideas in ${S.spaces.length} space${S.spaces.length > 1 ? 's' : ''}.`),
    h('div', { class: 'stats' }, stat(n('board'), 'boards'), stat(n('link'), 'links saved'), stat(n('note') + n('shape'), 'notes & ideas'), stat(Object.keys(S.conns).length, 'connections'), stat(week, 'added this week'), stat(streak, streak === 1 ? 'day streak' : 'days streak')),
    h('h4', {}, 'Last 6 months'), heat,
    top.length ? h('h4', {}, 'Sites you save from most') : null,
    top.length ? h('div', {}, top.map(([s0, v]) => h('div', { class: 'trow' }, h('span', { class: 'tl' }, s0), h('b', {}, String(v))))) : null);
  modal('Your growth', body, [h('button', { class: 'btn pri', onclick: () => document.querySelector('.modal-bg').remove() }, 'Close')]);
}
