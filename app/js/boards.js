// Ideaspace — the Boards page (#187): the Boards button in the left rail shows every board, and only boards: no notes, no
// text, and nothing can be added here. One click picks a board (the rail then has Colour, Icon, Rename and ···), a double
// click or Enter opens it. Loaded as a classic script after cardrail.js.
Object.assign(LIC, { boards: 'M3 5h18v14H3z|M3 9h18|M9 9v10', rename: 'M4 6h9|M4 18h9|M4 6v12|M17 4v16|M15 4h4|M15 20h4|M8 15l2-6 2 6' });
let boardsOn = false, bdSel = null, bdTap = { id: null, t: 0 };
const bdView = () => $('#boardsView'), bdTile = id => id && bdView() && bdView().querySelector(`.bdtile[data-id="${CSS.escape(id)}"]`);
/** All boards, in groups: one for each space (its own boards and the boards inside them), and Unsorted if it has any. */
function bdGroups() {
  const inside = root => { const out = [], seen = new Set(), walk = (id, path) => children(id).filter(c => c.type === 'board' && !seen.has(c.id)).sort((a, b) => (a.y || 0) - (b.y || 0) || (a.x || 0) - (b.x || 0)).forEach(c => { seen.add(c.id); out.push({ c, path }); walk(c.id, [...path, c.title || 'Untitled board']); }); walk(root, []); return out; };
  return [...S.spaces.map(s => ({ id: s.id, name: s.name })), { id: 'unsorted', name: 'Unsorted' }].map(g => ({ ...g, list: inside(g.id) })).filter(g => g.list.length);
}
function openBoards() {
  if (boardsOn) return closeBoards();
  if (tool !== 'board') return;
  if (mode) setMode(null);
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  select(null); setMsel([]); selectConn(null); if (burst || saveTimer) saveNow();
  document.querySelectorAll('.pop').forEach(p => p.remove());
  boardsOn = true; bdSel = null; document.body.classList.add('boardsview');
  $('#main').append(h('div', { id: 'boardsView', role: 'region', 'aria-label': 'All boards', onclick: e => { if (!e.target.closest('.bdtile, button')) pickBoard(null); } }));
  drawBoards(); bdView().querySelector('.bdtitle').focus({ preventScroll: true });
  if (typeof screenIn === 'function') screenIn(bdView().firstElementChild, 8);
}
function closeBoards() {
  if (!boardsOn) return;
  boardsOn = false; bdSel = null; document.body.classList.remove('boardsview'); const v = bdView(); if (v) v.remove();
  drawBoardsRail();
}
function drawBoards() {
  const v = bdView(); if (!boardsOn || !v) return;
  const groups = bdGroups(), n = groups.reduce((s, g) => s + g.list.length, 0), keep = v.scrollTop, had = document.activeElement && document.activeElement.closest('.bdtile');
  if (bdSel && !groups.some(g => g.list.some(x => x.c.id === bdSel))) bdSel = null;
  v.replaceChildren(h('div', { class: 'tvwrap' },
    h('div', { class: 'tvhead' }, h('div', {}, h('h1', { class: 'tvtitle bdtitle', tabIndex: -1 }, 'Boards'), h('p', { class: 'tvblurb' }, n ? `${n} ${n === 1 ? 'board' : 'boards'}. Click one to pick it, double-click to open it.` : 'No boards yet. Boards you make appear here.')),
      h('button', { class: 'btn bdclose', type: 'button', onclick: closeBoards }, 'Close')),
    ...groups.map(g => h('section', { class: 'bdgroup', 'aria-label': g.name }, h('h2', {}, g.name, h('span', {}, String(g.list.length))),
      h('div', { class: 'bdgrid' }, ...g.list.map(bdCard))))));
  v.scrollTop = keep; if (had && bdTile(had.dataset.id)) bdTile(had.dataset.id).focus({ preventScroll: true });
  drawBoardsRail();
}
function bdCard({ c, path }) {
  const pic = boardPreview(c); pic.removeAttribute('title'); const on = c.id === bdSel, name = c.title || 'Untitled board';
  const t = h('div', { class: 'bdtile' + (on ? ' on' : ''), role: 'button', tabIndex: 0, 'aria-pressed': String(on), 'aria-label': `${name}, ${countText(c.id)}${path.length ? ', in ' + path.join(', ') : ''}`, dataset: { id: c.id } },
    pic, h('b', {}, c.locked ? [lic('lock'), ' '] : null, name), h('span', { class: 'bdmeta' }, (path.length ? 'in ' + path[path.length - 1] + ' · ' : '') + countText(c.id)));
  t.addEventListener('click', () => { const now = Date.now(), two = bdTap.id === c.id && now - bdTap.t < 450; bdTap = two ? { id: null, t: 0 } : { id: c.id, t: now }; if (two) openBoard(c.id); else pickBoard(c.id); });
  t.addEventListener('contextmenu', e => { e.preventDefault(); pickBoard(c.id); const b = $('#boardsRail [data-k=more]'); if (b) b.click(); });
  return t;
}
function pickBoard(id) {
  if (bdSel === id) return; bdSel = id;
  bdView().querySelectorAll('.bdtile').forEach(t => { const on = t.dataset.id === id; t.classList.toggle('on', on); t.setAttribute('aria-pressed', String(on)); });
  drawBoardsRail();
}
/** The rail while the page is open: only the Boards button, or the tools of the board you picked. */
function drawBoardsRail() {
  const rail = $('#tools'), btn = $('#boardsTool'), old = $('#boardsRail'); if (!rail || !btn) return;
  if (old) old.remove();
  btn.classList.toggle('active', boardsOn); btn.setAttribute('aria-pressed', String(boardsOn)); $('#selectTool').classList.toggle('on', !boardsOn && !mode);
  const c = boardsOn && bdSel && S.cards[bdSel]; rail.classList.toggle('forboard', !!c); rail.classList.toggle('forcard', !!c); if (!c) return;
  const viewer = document.body.classList.contains('co-viewer'), edit = !viewer && !c.locked;
  const set = fn => { document.querySelectorAll('.pop').forEach(p => p.remove()); if (!S.cards[c.id]) return; checkpoint(); fn(); save(); const el = canvas().querySelector(`.card[data-id="${CSS.escape(c.id)}"]`); if (el) rerender(c.id); renderCrumbs(); drawBoards(); };
  const b = (k, name, icon, run) => h('button', { type: 'button', class: 'tool crt' + (k === 'more' ? '' : ' big'), 'aria-label': name, 'aria-haspopup': ['colour', 'icon', 'more'].includes(k) ? 'menu' : null, dataset: { k }, onclick: e => run(e.currentTarget) }, icon, k === 'more' ? null : h('span', { class: 'crl', 'aria-hidden': 'true' }, name));
  const rename = async () => { const t = await ask('Rename board', 'Name', c.title || ''); if (t != null && t.trim()) set(() => { c.title = t.trim().slice(0, 200); }); };
  const colour = a => popover(a, h('div', { class: 'menu ctbpop', role: 'group', 'aria-label': 'Colour' }, h('div', { class: 'dotrow' }, ...tintDots(c.color, 2, v => set(() => { c.color = v; })))));
  const icon = a => popover(a, h('div', { class: 'menu ctbpop cricons', role: 'group', 'aria-label': 'Icon' }, ...ICONS.map(i => h('button', { type: 'button', 'aria-label': 'Icon ' + i, onclick: () => set(() => { c.icon = i; }) }, i))));
  const more = a => { const mi = (ic, label, fn, cls = '') => h('button', { type: 'button', class: 'mitem ' + cls, role: 'menuitem', onclick: () => { pop.remove(); fn(); } }, il(ic, label));
    const pop = popover(a, h('div', { class: 'menu ctbmenu', role: 'menu', 'aria-label': 'More actions' }, mi('external', 'Open', () => openBoard(c.id)),
      typeof togglePin === 'function' ? mi('pin', isPinned('board', c.id) ? 'Unpin from Home' : 'Pin to Home', () => togglePin('board', c.id, boardTitle(c.id))) : null, mi('link', 'Copy link', () => copyCardLink(c)),
      viewer ? null : mi(c.locked ? 'lockOn' : 'lock', c.locked ? 'Unlock' : 'Lock', () => set(() => { c.locked = !c.locked; })),
      edit ? h('hr') : null, edit ? mi('trash', 'Delete', () => trashCard(c.id), 'danger') : null)); const f = pop.querySelector('.mitem'); if (f) f.focus({ preventScroll: true }); };
  const box = h('div', { id: 'boardsRail', role: 'group', 'aria-label': 'Tools for this board' },
    h('button', { type: 'button', class: 'tool crback', 'aria-label': 'Back: no board picked', dataset: { k: 'back' }, onclick: () => pickBoard(null) }, lic('arrowL')), h('span', { class: 'rdiv', role: 'separator' }),
    ...(edit ? [b('colour', 'Colour', h('span', { class: 'cdot', style: `background:${c.color || 'transparent'}` }), colour), b('icon', 'Icon', h('span', { class: 'cremo', 'aria-hidden': 'true' }, c.icon || '▦'), icon), b('rename', 'Rename', lic('rename'), rename)] : [b('open', 'Open', lic('external'), () => openBoard(c.id))]),
    h('span', { class: 'rdiv', role: 'separator' }), b('more', 'More', lic('more'), more));
  box._rename = rename; rail.insertBefore(box, $('#trashTool'));
}
/* While the page is open the board behind it takes no keys, paste or dropped files. Ctrl+K, Ctrl+Z and Ctrl+Y still work. */
window.addEventListener('keydown', e => {
  if (!boardsOn || document.querySelector('.modal-bg:not(.closing), .pop:not(.closing)') || isTypingTarget(e.target) || e.altKey || e.isComposing) return;
  const mod = e.ctrlKey || e.metaKey, k = (e.key || '').toLowerCase(); if (mod) { if (['a', 'd', 'g', 'f'].includes(k)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
  if (k === 'tab' || k === 'shift' || (e.target.closest && e.target.closest('button'))) { if (k !== 'escape') { if (k.length === 1 || k === 'delete' || k === 'backspace') e.stopImmediatePropagation(); return; } }
  e.stopImmediatePropagation();
  const tiles = [...bdView().querySelectorAll('.bdtile')], at = tiles.indexOf(document.activeElement), t = tiles[at], stop = () => e.preventDefault();
  if (k === 'escape') { stop(); return bdSel ? pickBoard(null) : closeBoards(); }
  if (k === 'b') { stop(); return closeBoards(); }
  if (k === 'enter' && t) { stop(); return openBoard(t.dataset.id); }
  if (k === ' ' && t) { stop(); return pickBoard(t.dataset.id); }
  if (k === 'f2' && bdSel && $('#boardsRail')) { stop(); return $('#boardsRail')._rename(); }
  if ((k === 'delete' || k === 'backspace') && bdSel && !document.body.classList.contains('co-viewer')) { stop(); return trashCard(bdSel); }
  if (/^arrow/.test(k) && tiles.length) { stop(); let to = at < 0 ? 0 : at + ({ arrowright: 1, arrowleft: -1 }[k] || 0);
    if (at >= 0 && (k === 'arrowdown' || k === 'arrowup')) { const r = t.getBoundingClientRect(), d = k === 'arrowdown' ? 1 : -1, c = tiles.map((x, i) => [x.getBoundingClientRect(), i]).filter(([q]) => d * (q.top - r.top) > 4).sort((a, b) => d * (a[0].top - b[0].top) || Math.abs(a[0].left - r.left) - Math.abs(b[0].left - r.left))[0]; to = c ? c[1] : at; }
    const n = tiles[Math.max(0, Math.min(tiles.length - 1, to))]; n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'nearest' }); pickBoard(n.dataset.id); }
}, true);
for (const type of ['paste', 'drop', 'dragover']) window.addEventListener(type, e => { if (!boardsOn || isTypingTarget(e.target) || document.querySelector('.modal-bg')) return; e.preventDefault(); e.stopImmediatePropagation(); }, true);
window.addEventListener('hashchange', () => closeBoards());
$('#boardsTool').addEventListener('click', openBoards);
