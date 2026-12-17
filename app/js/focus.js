// Ideaspace — focus mode (#85, decision 009). Ctrl+. (or ··· → Focus mode, or the palette) fades the bars away on
// every screen and leaves only the work area and a small "Exit focus" pill. Nothing moves: the bars fade in place
// (--dur-4) and are then out of reach (no clicks, no Tab). Esc (when not typing and nothing is open) or Ctrl+. exits.
// Loaded as a classic script after shortcuts.js.
let FOCUS_PILL = null;
const inFocus = () => document.body.classList.contains('focusmode');
function setFocusMode(on = !inFocus()) {
  if (on === inFocus()) return;
  document.body.classList.toggle('focusmode', on);
  if (on) {
    if (!FOCUS_PILL) {
      FOCUS_PILL = h('button', { id: 'focusPill', type: 'button', title: 'Exit focus (Esc or Ctrl+.)', 'aria-keyshortcuts': 'Control+. Escape' }, 'Exit focus');
      FOCUS_PILL.addEventListener('click', () => setFocusMode(false));
    }
    FOCUS_PILL.classList.remove('rest'); document.body.append(FOCUS_PILL);
    clearTimeout(FOCUS_PILL._t); FOCUS_PILL._t = setTimeout(() => FOCUS_PILL.classList.add('rest'), 2000); // fades to 30% after 2 s
    const a = document.activeElement; if (a && a !== document.body && a.closest && a.closest('header, #tools, .trail, #spaces, #minimap, #zoompill, #bottombar, #rightbar')) a.blur(); // focus never stays on a hidden bar
    toast('Focus mode — Esc or Ctrl+. to come back');
  } else {
    if (FOCUS_PILL) { clearTimeout(FOCUS_PILL._t); FOCUS_PILL.remove(); }
    // the bars fade back in place (opacity only: some are centred with a transform of their own)
    const ms = typeof motionOK === 'function' && !motionOK() ? 80 : typeof dur === 'function' ? dur(4) : 280; // reduced motion: a short fade at most
    document.querySelectorAll('header, #tools, .trail, #spaces, #minimap, #zoompill, #bottombar, #rightbar, #penbar').forEach(el => { if (el.getClientRects().length && el.animate) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-out' }); });
  }
}
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === '.' || e.code === 'Period')) { e.preventDefault(); e.stopPropagation(); return setFocusMode(); }
  if (e.key === 'Escape' && inFocus() && !isTypingTarget(e.target) && !document.querySelector('.modal-bg, .pop, #present, #dkpresent')) { e.preventDefault(); e.stopPropagation(); setFocusMode(false); }
}, true);
