// Ideaspace — Copy for AI (#37, decision 019). Puts your question and the chosen cards (or the whole board) together as
// one text, shows exactly that text, and copies it. You paste it into the AI you like. Ideaspace itself sends nothing:
// no AI service, no key. The answer comes back with "Paste text to draft" (draft.js).
// Loaded as a classic script after draft.js. Text only ever goes into textContent and values.

const AI_ASKS = [['Summarise', 'Summarise this in a few short points.'], ['Next steps', 'What are the next steps? Give me a to-do list, the most important first.'], ['What is missing?', 'What is missing or unclear here? Ask me the questions that matter most.'], ['Make a plan', 'Turn this into a clear plan with headings and points.']];
const AI_BACK = 'Please answer in plain Markdown: # for headings, - for points and [ ] for to-dos.';
let aiAsked = ''; // your last question, kept until you reload

/** The cards meant: a group stands for the cards in it. null = the whole board. */
function aiCards(ids) {
  if (!ids || !ids.length) return null;
  const out = new Set();
  for (const id of ids) { const c = S.cards[id]; if (!c || c.trashed) continue; if (c.type === 'frame') inFrame(c).forEach(k => out.add(k.id)); else out.add(id); }
  return out;
}
/** The cards inside a group, the locked ones too. By their top part: a card that grew after grouping (a preview that came late, more text) still counts. */
const inFrame = f => children(f.board).filter(k => { if (k.type === 'frame') return false; const r = rectOf(k.id) || modelRect(k), x = r.x + r.w / 2, y = r.y + Math.min(r.h / 2, 40); return x > f.x && x < f.x + f.w && y > f.y && y < f.y + f.h; });
/** The exact text that is copied. */
function aiText(question, only, subs, back) {
  const md = toMarkdown(docBlocks(cur, subs, 0, new Set(), only), true).trim(), q = question.trim();
  return [q, back ? AI_BACK : '', q || back ? '---' : '', md].filter(Boolean).join('\n\n');
}
function openCopyForAI(ids) {
  if (document.querySelector('.aibox')) return;
  const only = aiCards(ids), list = only ? [...only].map(id => S.cards[id]) : children(cur).filter(c => c.type !== 'frame');
  const words = docBlocks(cur, false, 0, new Set(), only).filter(b => b.card).length;
  if (!words) return toast(only ? 'There are no words in these cards to copy.' : 'There are no words on this board to copy yet.');
  const before = document.activeElement, boards = list.some(c => c.type === 'board' && children(c.id).length), quiet = list.some(c => c.type === 'image' || c.type === 'draw');
  const q = h('textarea', { class: 'inp aiq', rows: 2, placeholder: 'What do you want to ask? For example: what should I do first?', 'aria-label': 'Your question' }); q.value = aiAsked;
  const back = h('input', { type: 'checkbox', checked: true }), subs = h('input', { type: 'checkbox', checked: true });
  const view = h('textarea', { class: 'inp aiview', readOnly: true, 'aria-label': 'This is what gets copied', spellcheck: false }), count = h('p', { class: 'aihint', role: 'status' });
  const draw = () => {
    aiAsked = q.value; view.value = aiText(q.value, only, boards && subs.checked, back.checked);
    const n = (view.value.match(/\S+/g) || []).length;
    count.textContent = `${plural(words, 'card')}, ${plural(n, 'word')}.` + (n > 20000 ? ' That is a lot: some AI tools take less at once.' : '') + (quiet ? ' Pictures and drawings can’t come along, only their captions.' : '');
  };
  q.addEventListener('input', draw); back.addEventListener('change', draw); subs.addEventListener('change', draw);
  const go = h('button', { class: 'btn pri', type: 'button', onclick: async () => {
    draw(); let ok = false;
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(view.value); ok = true; } } catch {}
    if (!ok) { view.focus(); view.select(); try { ok = document.execCommand('copy'); } catch {} }
    if (ok) doneFlash(go, 'Copied ✓'); else toast('Your browser didn’t allow copying. The text is selected: press Ctrl+C.');
  } }, 'Copy');
  const body = h('div', { class: 'aibox' },
    h('p', {}, 'Copy this, then paste it into the AI you use. Ideaspace doesn’t send it anywhere; the AI service sees it once you paste it there.'),
    h('label', { class: 'dklab' }, 'Your question', q),
    h('div', { class: 'aiasks', role: 'group', 'aria-label': 'Questions to start from' }, ...AI_ASKS.map(([name, text]) => h('button', { class: 'btn', type: 'button', title: text, onclick: () => { q.value = text; draw(); q.focus(); } }, name))),
    h('label', { class: 'agree plain' }, back, h('span', {}, 'Ask for an answer I can paste back here')),
    boards ? h('label', { class: 'agree plain' }, subs, h('span', {}, 'Include the boards inside')) : null,
    h('label', { class: 'dklab' }, 'This is what gets copied', view), count);
  const shut = modal('Copy for AI', body, [
    h('button', { class: 'btn tert aiback', type: 'button', title: 'Turn the answer into an outline, a page, a map or a board', onclick: () => { shut(); openDraft(); } }, 'Paste the answer…'),
    h('button', { class: 'btn tert', type: 'button', onclick: () => { shut(); if (before && before.isConnected) before.focus(); } }, 'Close'), go], 'wide');
  dialogBox(body.closest('.modal'), 'Copy for AI');
  draw(); setTimeout(() => { q.focus(); q.select(); }, 30);
}
/** From the ··· menu and Ctrl+K: the selected cards, or the whole board when nothing is selected. */
const copyForAI = () => openCopyForAI(msel.size ? [...msel] : selected ? [selected] : null);
{ const b = document.querySelector('#copyAiBtn'); if (b) b.addEventListener('click', () => { $('#moreMenu').hidden = true; copyForAI(); }); }
