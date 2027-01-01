// Ideaspace — the app frame (slice 4A, visual skin): the "More" menu, the Draw popover, the Select tool and Share.
// Only opens and closes things; every action is the same function the old buttons called. Classic script, after views.js.
(function () {
  const more = $('#moreBtn'), menu = $('#moreMenu'), draw = $('#drawTool'), pop = $('#rightbar'), sel = $('#selectTool');
  /* #69: opening grows the menu from its button (after it is placed); closing fades it out (--dur-2), and a click
     while it fades reopens it at once. */
  const setOpen = (btn, el, on) => {
    btn.setAttribute('aria-expanded', String(on)); btn.classList.toggle('on', on);
    if (on) {
      if (el === menu) tidyMenu(menu);
      const was = el.hidden; if (el._out) { el._out.cancel(); el._out = null; } el.classList.remove('closing'); el.hidden = false;
      if (was) queueMicrotask(() => growFrom(el, btn.getBoundingClientRect()));
      return;
    }
    if (el.hidden || el._out) return;
    const a = shrinkOut(el); if (!a) { el.hidden = true; return; }
    el._out = a; el.classList.add('closing');
    a.finished.then(() => { if (el._out === a) { el._out = null; el.classList.remove('closing'); el.hidden = true; } }, () => {});
  };
  const shut = el => el.hidden || !!el._out; // closed, or closing
  /* #115: every item gets the same two columns: a 20px icon column (a 16px line icon, or empty) and the label, which
     then starts at the same x on every row and never wraps. Run each time the menu opens, so labels changed by other
     code are tidied again. Nodes are moved, never re-created, so references to them (e.g. a '.t' count) keep working. */
  const tidyMenu = m => {
    for (const it of m.children) {
      if (!it.matches('button, a, .tool') || (it.firstElementChild && it.firstElementChild.classList.contains('mico') && it.querySelector(':scope > .mlab'))) continue;
      const kids = [...it.childNodes], kbds = kids.filter(n => n.nodeType === 1 && n.matches('kbd'));
      let icon = kids.find(n => n.nodeType === 1 && n.matches('svg, .mic, .ic, b'));
      const mico = h('span', { class: 'mico', 'aria-hidden': 'true' });
      if (icon && icon.matches('b')) { const inner = icon.querySelector('svg, .mic'); if (inner) mico.append(inner); else if (icon.textContent.trim() === '?') mico.append(lic('help')); }
      else if (icon) mico.append(icon);
      const mlab = h('span', { class: 'mlab' }); for (const n of kids) if (n !== icon && !kbds.includes(n) && n.parentNode === it) mlab.append(n);
      it.replaceChildren(mico, mlab, ...kbds);
    }
  };
  const items = () => [...menu.querySelectorAll('button:not([hidden])')];
  more.onclick = e => { e.stopPropagation(); const on = shut(menu); setOpen(more, menu, on); if (on) { setOpen(draw, pop, false); (items()[0] || menu).focus(); } };
  menu.addEventListener('click', e => { if (e.target.closest('button')) setOpen(more, menu, false); });
  menu.addEventListener('keydown', e => {
    const list = items(), i = list.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus(); }
    if (e.key === 'Escape') { e.stopPropagation(); setOpen(more, menu, false); more.focus(); }
  });
  $('#trashMenu').onclick = () => openTrash();
  $('#shareBtn').onclick = () => shareBoard();
  const place = () => { // beside the Draw button (rail on the left), or above it (rail at the bottom on phones)
    const r = draw.getBoundingClientRect(), w = pop.offsetWidth, ht = pop.offsetHeight, phone = r.top > innerHeight - 120;
    pop.style.left = (phone ? Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) : r.right + 12) + 'px';
    pop.style.top = (phone ? r.top - ht - 12 : Math.max(72, Math.min(innerHeight - ht - 8, r.top + r.height / 2 - ht / 2))) + 'px';
  };
  addEventListener('resize', () => { if (!pop.hidden) place(); });
  draw.onclick = e => { e.stopPropagation(); const on = shut(pop); setOpen(draw, pop, on); if (on) { place(); setOpen(more, menu, false); const t = pop.querySelector('button'); t && t.focus(); } };
  pop.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(draw, pop, false); draw.focus(); } });
  pop.addEventListener('click', e => { if (e.target.closest('.dt') && e.target.closest('.dt').id !== 'penTool') setOpen(draw, pop, false); });
  pop.addEventListener('dragstart', () => setTimeout(() => setOpen(draw, pop, false), 0));
  sel.onclick = () => { setMode(null); setOpen(draw, pop, false); };
  document.addEventListener('pointerdown', e => {
    if (!menu.hidden && !e.target.closest('.menuwrap')) setOpen(more, menu, false);
    if (!pop.hidden && !e.target.closest('#rightbar, #drawTool, #penbar')) setOpen(draw, pop, false);
  }, true);
  // the Select tool shows as active whenever the pen is not
  new MutationObserver(() => { const pen = document.body.classList.contains('penmode'); sel.classList.toggle('on', !pen); draw.classList.toggle('active', pen); })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();
// The Add menu from the canvas: right-click on empty space, or "/" at the pointer (or the middle of the view).
(function () {
  const wrap = $('#wrap'); let last = null;
  wrap.addEventListener('pointermove', e => { last = { clientX: e.clientX, clientY: e.clientY }; }, { passive: true });
  wrap.addEventListener('contextmenu', e => {
    const onCard = mode !== 'pen' && e.target.closest('#canvas .card');
    if (onCard && !e.target.closest('.ctb') && !(e.target.matches('input, textarea') && e.target === document.activeElement)) { e.preventDefault(); return openCardMenu(onCard.dataset.id, e); }
    if (mode === 'pen' || e.target.closest('.card, .conn, .clabel, .ctb, input, textarea')) return;
    e.preventDefault(); openAddMenu(canvasPos(e), e);
  });
  document.addEventListener('keydown', e => {
    if (document.body.classList.contains('toolmode')) return;
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-bg, .pop:not(.closing), #present')) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    const r = wrap.getBoundingClientRect(), at = last && last.clientX > r.left && last.clientY > r.top ? last : { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    openAddMenu(canvasPos(at), at);
  });
})();
// Spellcheck: off unless switched on in Settings (kept on this device). Set once on <body>; every text field inherits it,
// the one being typed in too, and other open tabs follow (#123).
const spellOn = () => { try { return localStorage.getItem('ideaspace.spellcheck') === 'on'; } catch { return false; } };
function setSpellcheck(on) { try { localStorage.setItem('ideaspace.spellcheck', on ? 'on' : 'off'); } catch {} document.body.spellcheck = !!on; }
document.body.spellcheck = spellOn();
addEventListener('storage', e => { if (e.key === 'ideaspace.spellcheck' || e.key === null) document.body.spellcheck = spellOn(); });
// typing in a card: its bar shrinks to the text controls (.card.typing)
document.addEventListener('focusin', e => { const t = e.target, card = t.closest && t.closest('#canvas .card'); if (card && t.matches('textarea, input.plain, [contenteditable="true"]')) { const was = card.classList.contains('typing'); card.classList.add('typing'); if (!was && !FIELD_SIZING) card.querySelectorAll('textarea').forEach(grow); queueOverlays(); } });
document.addEventListener('focusout', e => { const card = e.target.closest && e.target.closest('#canvas .card'); if (card && !(e.relatedTarget && card.contains(e.relatedTarget) && e.relatedTarget.matches('textarea, input.plain')) && document.activeElement !== e.target) { card.classList.remove('typing'); queueOverlays(); } }); // not when another window comes to the front: the cursor is still here
// keep the style popover beside its card while the board scrolls, zooms or the window changes size
// (and the card's bar, "+" and popovers): one pass per animation frame, on pan, zoom, resize, drag and pointer up
(function () { const later = () => queueOverlays();
  $('#wrap').addEventListener('scroll', () => { if (selected || document.querySelector('.pop')) later(); }, { passive: true }); // #128: nothing to place when no card is selected and nothing is open
  addEventListener('resize', later); window.addEventListener('pointerup', later);
  window.addEventListener('pointermove', e => { if (e.buttons) later(); }, { passive: true }); })();
// rail: Canvas background (top)
$('#bgTool').addEventListener('click', e => { const open = document.querySelector('.pop:not(.closing) .bgpick'); if (open) return open.closest('.pop').remove(); openBgPicker(e.currentTarget); });

/* #66: one highlight behind the active tool tab, and one behind the active rail tool. It slides (transform, and its
   width/height: the one exception in docs/decisions/004-motion.md) in --dur-4 with --ease-spring; under reduced
   motion it jumps (CSS). A watcher follows the active class however it changes, so no caller has to know. */
(function slidingHighlights() {
  const make = (box, cls, pick) => {
    if (!box) return;
    const pill = document.createElement('span'); pill.className = 'hlpill ' + cls; pill.setAttribute('aria-hidden', 'true');
    box.prepend(pill); box.classList.add('haspill');
    let placed = false;
    const place = () => {
      const t = pick();
      if (!t || !t.offsetWidth) { pill.style.opacity = '0'; return; }
      pill.style.opacity = '';
      pill.style.width = t.offsetWidth + 'px'; pill.style.height = t.offsetHeight + 'px';
      pill.style.transform = `translate(${t.offsetLeft}px, ${t.offsetTop}px)`;
      if (!placed) { placed = true; requestAnimationFrame(() => requestAnimationFrame(() => pill.classList.add('ready'))); } // the first placement never slides
    };
    new MutationObserver(place).observe(box, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    if (window.ResizeObserver) { const ro = new ResizeObserver(place); ro.observe(box); [...box.children].forEach(c => c !== pill && ro.observe(c)); }
    addEventListener('resize', place);
    document.fonts && document.fonts.ready.then(place);
    place();
  };
  make(document.getElementById('viewSwitch'), 'tabpill', () => document.querySelector('#viewSwitch .ttab.on'));
  make(document.getElementById('tools'), 'railpill', () => document.querySelector('#tools .tool.active') || document.querySelector('#tools #selectTool.on'));
})();

/* #69: dialogs. The backdrop fades in (--dur-3); the dialog rises 8px and fades in (--dur-4). Watching the page catches
   every dialog, however it was made (modal(), the command palette, Settings…). */
new MutationObserver(list => {
  document.body.classList.toggle('hasmodal', !!document.querySelector('body > .modal-bg')); // #126: messages move to the top while a dialog is open
  for (const m of list) for (const n of m.addedNodes) {
    if (!(n instanceof HTMLElement) || !n.classList.contains('modal-bg')) continue;
    enter(n, { from: 'fade', dur: 3 });
    const box = n.querySelector(':scope > .modal') || n.firstElementChild; if (box) enter(box, { from: 'up', dur: 4 });
  }
}).observe(document.body, { childList: true });
