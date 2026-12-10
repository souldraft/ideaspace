// Ideaspace — the Board / Slides panel switch, and reading a board for the Map and Outline tools.
// (The board's own Map, Outline and Page views were replaced by the Map, Outline and Page tools and removed.)
// Loaded as a classic script.
function currentView() { return slidesOpen ? 'slides' : 'board'; }
function markView() {
  const v = currentView();
  document.querySelectorAll('#moreMenu [data-view]').forEach(b => { const on = b.dataset.view === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
}
/** 'board' or 'slides' (the Slides panel of the Windows app before 2.10, and of boards that still hold slides). */
async function setView(v) {
  if (v === 'slides') { if (!slidesOpen) toggleSlides(true); } else if (slidesOpen) toggleSlides(false);
  markView(); drawMinimap();
}

/** Size of a card on the board (measured when it is on the page). */
function sizeOnBoard(id) {
  const c = S.cards[id], r = rectOf(id);
  return { w: (r && r.w) || (c && c.w) || 240, h: (c && c.h) || (r && r.h) || (typeof EST_H !== 'undefined' && c && EST_H[c.type]) || 120 };
}
/** This board's nodes and lines from the model, after any pending save (the model moves at save points). */
async function boardModel() {
  if (burst || saveTimer) saveNow();
  await saveChain;
  const nodes = [...ENGINE.model.nodes.values()].filter(n => n.boardId === cur && !n.deletedAt && S.cards[n.id]);
  const ids = new Set(nodes.map(n => n.id));
  const edges = [...ENGINE.model.edges.values()].filter(e => ids.has(e.from) && ids.has(e.to));
  return { nodes, edges };
}

function outlineKey(c) {
  switch (c.type) {
    case 'note': return c.title ? 'title' : 'text';
    case 'link': return c.heading ? 'heading' : 'title';
    case 'image': return c.heading ? 'heading' : 'text';
    case 'todo': case 'board': case 'frame': return 'title';
    default: return 'text';
  }
}
