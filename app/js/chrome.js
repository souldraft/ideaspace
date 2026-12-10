// Ideaspace — the app frame (slice 4A, visual skin): the "More" menu, the Draw popover, the Select tool and Share.
// Only opens and closes things; every action is the same function the old buttons called. Classic script, after views.js.
(function () {
  const more = $('#moreBtn'), menu = $('#moreMenu'), draw = $('#drawTool'), pop = $('#rightbar'), sel = $('#selectTool');
  const setOpen = (btn, el, on) => { el.hidden = !on; btn.setAttribute('aria-expanded', String(on)); btn.classList.toggle('on', on); };
  const items = () => [...menu.querySelectorAll('button:not([hidden])')];
  more.onclick = e => { e.stopPropagation(); const on = menu.hidden; setOpen(more, menu, on); if (on) { setOpen(draw, pop, false); (items()[0] || menu).focus(); } };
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
  draw.onclick = e => { e.stopPropagation(); const on = pop.hidden; setOpen(draw, pop, on); if (on) { place(); setOpen(more, menu, false); const t = pop.querySelector('button'); t && t.focus(); } };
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
