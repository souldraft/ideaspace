// Ideaspace — side peek (#86, decision 010). Alt+click a card (Option+click on a Mac), or "Open in side peek" in its
// right-click menu, opens it in a panel on the right without leaving the board. Notes and links can be edited there
// (the card updates as you type); a board shows as a small scrollable map of its cards with an Open button. The panel
// pushes the work area narrower (it doesn't cover it), slides in over --dur-4, is 320–720 px wide (drag its edge or
// use the arrow keys on it) and remembers its width on this device. Esc or × closes it. Classic script after focus.js.
const PEEK = { id: null, el: null, from: null, onClose: null };
const PEEK_KEY = 'ideaspace.peekWidth', PEEK_MIN = 320, PEEK_MAX = 720;
const peekNarrow = () => innerWidth < 760; // on a small screen the panel covers the board instead of squeezing it
function peekWidth() {
  if (peekNarrow()) return innerWidth;
  const saved = +localStorage.getItem(PEEK_KEY);
  return Math.round(Math.min(PEEK_MAX, Math.max(PEEK_MIN, saved || innerWidth * 0.4)));
}
function peekPlace() {
  if (!PEEK.el) return;
  const w = peekWidth(), r = $('#wrap').getBoundingClientRect();
  document.body.style.setProperty('--peek-w', (peekNarrow() ? 0 : w) + 'px');
  Object.assign(PEEK.el.style, { width: w + 'px', top: Math.round(r.top) + 'px', bottom: Math.max(0, Math.round(innerHeight - r.bottom)) + 'px' });
  const grip = PEEK.el.querySelector('.pkgrip'); if (grip) grip.setAttribute('aria-valuenow', String(w));
}
/** What the panel shows for a card. Text from cards goes in as text, never as HTML. goBoard: from another tool, how to
 *  leave it for the board (a board opens, a card is shown on its board). */
function peekBody(c, goBoard) {
  const edit = (key, label, multi) => {
    const f = h(multi ? 'textarea' : 'input', { class: 'inp' + (multi ? ' pktext' : ''), 'aria-label': label, value: c[key] || '' }); // spellcheck follows Settings, from <body>
    if (key === 'url') f.spellcheck = false;
    if (multi) f.value = c[key] || '';
    f.addEventListener('input', () => {
      const cc = S.cards[c.id]; if (!cc || !alive(cc)) return closePeek();
      if (key === 'url') { const v = f.value.trim(); f.classList.toggle('bad', !!v && !/^https?:\/\/\S+$/i.test(v)); if (v && !/^https?:\/\/\S+$/i.test(v)) return; }
      cc[key] = f.value; save(); rerender(c.id);
    });
    return h('label', { class: 'pkfield' }, h('span', {}, label), f);
  };
  if (c.type === 'note') return [edit('text', 'Note', true)];
  if (c.type === 'link') return [edit('title', 'Title'), edit('url', 'Web address'), c.desc ? h('p', { class: 'muted' }, c.desc) : null];
  if (c.type === 'image') return [pictureEl(c.src, src => h('img', { class: 'pkimg', src, alt: c.alt || '' }), c.alt || c.text)];
  if (c.type === 'todo') return [h('ul', { class: 'pktodo' }, ...(c.items || []).map(it => h('li', { class: it.d ? 'done' : '' }, (it.d ? '☑ ' : '☐ ') + (it.t || ''))))];
  if (c.type === 'board') {
    const kids = children(c.id).filter(k => k.type !== 'frame' && k.type !== 'draw' && alive(k));
    const k = 0.32, map = h('div', { class: 'pkmap', role: 'img', 'aria-label': `${kids.length} cards on this board` });
    if (!kids.length) map.append(h('p', { class: 'muted' }, 'Empty board'));
    let mx = 0, my = 0; const x0 = Math.min(0, ...kids.map(q => q.x || 0)), y0 = Math.min(0, ...kids.map(q => q.y || 0));
    kids.slice(0, 300).forEach(q => {
      const b = bpvMini(q), x = ((q.x || 0) - x0) * k, y = ((q.y || 0) - y0) * k, w = Math.max(40, (q.w || 240) * k);
      Object.assign(b.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px' }); map.append(b);
      mx = Math.max(mx, x + w); my = Math.max(my, y + 80);
    });
    const inner = map; inner.style.width = Math.max(260, mx + 16) + 'px'; inner.style.height = Math.max(160, my + 16) + 'px';
    return [h('div', { class: 'pkmapwrap' }, inner), h('button', { class: 'btn pri', type: 'button', onclick: () => { closePeek(); if (goBoard) goBoard(); else openBoard(c.id); } }, 'Open board')];
  }
  return [h('p', {}, (typeof cardText === 'function' ? cardText(c) : c.text || '') || '—')];
}
function openPeek(id, { goBoard = null, onClose = null } = {}) { // #29: from another tool (a map), with a way to the card's board, and what to do after closing
  const c = S.cards[id]; if (!c || !alive(c)) return;
  if (typeof inFocus === 'function' && inFocus()) setFocusMode(false);
  const again = !!PEEK.el;
  if (!again) PEEK.from = document.activeElement;
  PEEK.id = id; PEEK.onClose = onClose;
  const title = c.type === 'board' ? c.title || 'Board' : c.title || c.heading || ({ note: 'Note', link: 'Link', image: 'Picture', todo: c.title || 'To-do list' }[c.type]) || 'Card';
  const grip = h('div', { class: 'pkgrip', role: 'separator', 'aria-orientation': 'vertical', 'aria-label': 'Panel width', 'aria-valuemin': String(PEEK_MIN), 'aria-valuemax': String(PEEK_MAX), tabindex: '0' });
  const body = h('div', { class: 'pkbody' }, ...peekBody(c, goBoard), goBoard && c.type !== 'board' ? h('button', { class: 'btn', type: 'button', onclick: () => { closePeek(); goBoard(); } }, il('board', 'Show on its board')) : null);
  const head = h('div', { class: 'pkhead' }, h('span', { class: 'pkicon', 'aria-hidden': 'true' }, typeIcon(c.type)), h('b', {}, title), h('small', { class: 'muted' }, boardTitle(c.board)),
    h('button', { class: 'hbtn pkclose', type: 'button', 'aria-label': 'Close side peek', title: 'Close (Esc)', onclick: () => closePeek() }, '×'));
  const panel = h('div', { id: 'peek', role: 'complementary', 'aria-label': 'Side peek: ' + title }, grip, head, body);
  if (again) PEEK.el.replaceWith(panel); else document.body.append(panel);
  PEEK.el = panel; document.body.classList.add('peekopen'); peekPlace();
  if (!again && typeof motionOK === 'function' && motionOK()) panel.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: dur(4), easing: 'cubic-bezier(.2,.8,.2,1)' });
  // drag or arrow keys on the left edge set the width (320–720 px, kept on this device)
  grip.addEventListener('pointerdown', e => {
    if (peekNarrow()) return; e.preventDefault(); grip.setPointerCapture(e.pointerId);
    const mv = ev => { localStorage.setItem(PEEK_KEY, String(Math.round(Math.min(PEEK_MAX, Math.max(PEEK_MIN, innerWidth - ev.clientX))))); peekPlace(); };
    const up = () => { grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', up); };
    grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', up);
  });
  grip.addEventListener('keydown', e => {
    const d = e.key === 'ArrowLeft' ? 16 : e.key === 'ArrowRight' ? -16 : 0; if (!d) return;
    e.preventDefault(); localStorage.setItem(PEEK_KEY, String(Math.min(PEEK_MAX, Math.max(PEEK_MIN, peekWidth() + d)))); peekPlace();
  });
  const first = body.querySelector('textarea, input, button') || panel.querySelector('.pkclose'); first && first.focus({ preventScroll: true });
}
function closePeek() {
  if (!PEEK.el) return;
  const el = PEEK.el, id = PEEK.id, after = PEEK.onClose; PEEK.el = null; PEEK.id = null; PEEK.onClose = null;
  document.body.classList.remove('peekopen'); document.body.style.removeProperty('--peek-w');
  const done = () => el.remove();
  if (typeof motionOK === 'function' && motionOK()) el.animate([{ transform: 'none' }, { transform: 'translateX(100%)' }], { duration: dur(3), easing: 'ease-in' }).finished.then(done, done); else done();
  if (after && after() !== false) return;
  const back = id && document.querySelector(`#canvas .card[data-id="${id}"]`);
  if (back) { back.setAttribute('tabindex', back.getAttribute('tabindex') || '-1'); back.focus({ preventScroll: true }); } else if (PEEK.from && PEEK.from.isConnected) PEEK.from.focus({ preventScroll: true });
}
addEventListener('resize', () => peekPlace());
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !PEEK.el || document.querySelector('.modal-bg, .pop')) return;
  if (isTypingTarget(e.target) && !PEEK.el.contains(e.target)) return; // typing on the board: Esc is the board's
  e.preventDefault(); e.stopPropagation(); closePeek();
}, true);
