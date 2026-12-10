// v2 -> v3 (step 2.2): slides that live on boards move to the Slides tool. Pure function, no DOM, no storage.
// See docs/five-tools-plan.md §5.
//   - every board with slides (frame nodes whose role is not 'group') gets ONE deck "<board> — slides", in slide order
//   - every card whose centre is inside a slide becomes a slide item that REFERS to that card, with a snapshot of it
//     (srcRev = the card's updatedAt, so later edits on the board show as "source changed"; never updated by itself)
//   - the slide's notes and transition move to the deck; the frame stays on the board as a GROUP titled like the slide,
//     so the board looks the same
//   - a link record per item, for backlinks
// Nothing else changes: boards, cards, lines, pictures, templates and spaces are kept as they are.
import { validateDeck, validateLink } from '../model/tools.js';

export const V3_SCHEMA = 3;
/** Slide sizes the app offers (frame width x height) -> deck size and its canvas. */
export const DECK_CANVAS = { '16:9': [960, 540], '4:3': [800, 600], '1:1': [700, 700], A4: [842, 595] };

/** The board presenter's transitions -> the Slides tool's. */
export const OLD_FX = { dissolve: 'fade', push: 'slide', move: 'zoom', none: 'none', fade: 'fade', slide: 'slide', zoom: 'zoom' };
export const isSlide = n => n && n.type === 'frame' && !n.deletedAt && (n.content || {}).role !== 'group';
const rectOf = n => ({ x: n.x || 0, y: n.y || 0, w: n.w || 200, h: n.h || 100 });
const cut = (s, max = 64) => s.length <= max ? s : s.slice(0, max);
/** The deck size whose shape is closest to this frame. */
export function deckSizeFor(w, h) {
  const r = (w || 960) / (h || 540);
  return Object.entries(DECK_CANVAS).reduce((best, [k, [cw, ch]]) => Math.abs(cw / ch - r) < Math.abs(DECK_CANVAS[best][0] / DECK_CANVAS[best][1] - r) ? k : best, '16:9');
}
/** Slide order as the Slides panel shows it: order, then top to bottom, then left to right. */
export const slideOrder = (a, b) => (a.order || 0) - (b.order || 0) || (a.y || 0) - (b.y || 0) || (a.x || 0) - (b.x || 0);
/** What a slide item keeps of its source card: enough to draw it without the board. */
export function snapshotOf(n) {
  const s = { type: n.type, w: n.w || 200, content: structuredClone(n.content || {}), style: structuredClone(n.style || {}) };
  if (n.h) s.h = n.h;
  return s;
}

/**
 * doc: a v2 document (boards, nodes, edges, …). Returns { doc, decks, links, changedNodes, report } — doc is a new
 * object (the input is not changed) with nodes updated and decks/links added. Running it on a v3 doc changes nothing.
 */
export function slidesToDecks(doc, { now = Date.now() } = {}) {
  const nodes = (doc.nodes || []).map(n => n), byBoard = new Map();
  for (const n of nodes) if (isSlide(n)) { if (!byBoard.has(n.boardId)) byBoard.set(n.boardId, []); byBoard.get(n.boardId).push(n); }
  const boards = new Map((doc.boards || []).map(b => [b.id, b]));
  const decks = [], links = [], changed = new Map(), report = [];
  const usedIds = new Set([...(doc.decks || []).map(d => d.id)]), linkIds = new Set((doc.links || []).map(l => l.id));
  const uniqueId = (base, set) => { let x = cut(base); for (let i = 2; set.has(x); i++) x = cut(base, 58) + '-' + i; set.add(x); return x; };
  for (const [boardId, frames] of byBoard) {
    frames.sort(slideOrder);
    const board = boards.get(boardId) || {}, size = deckSizeFor(frames[0].w, frames[0].h), [CW] = DECK_CANVAS[size];
    const deckId = uniqueId('deck-' + boardId, usedIds), itemIds = new Set();
    const cards = nodes.filter(n => n.boardId === boardId && n.type !== 'frame' && !n.deletedAt);
    const slides = frames.map((f, si) => {
      const fr = rectOf(f), k = CW / fr.w, c = f.content || {};
      const inside = cards.filter(n => { const r = rectOf(n), cx = r.x + r.w / 2, cy = r.y + r.h / 2; return cx > fr.x && cx < fr.x + fr.w && cy > fr.y && cy < fr.y + fr.h; })
        .sort((a, b) => (a.style?.z || 0) - (b.style?.z || 0));
      const items = inside.map(n => {
        const r = rectOf(n), itemId = uniqueId(`s${si + 1}-${n.id}`, itemIds);
        links.push({ id: uniqueId('ln-' + itemId, linkIds), from: { tool: 'board', doc: boardId, part: n.id }, to: { tool: 'slides', doc: deckId, part: itemId }, mode: 'send', at: now });
        return { id: itemId, x: Math.round((r.x - fr.x) * k), y: Math.round((r.y - fr.y) * k), w: Math.round(r.w * k), h: Math.round(r.h * k),
          ref: { tool: 'board', doc: boardId, part: n.id, snapshot: snapshotOf(n), srcRev: n.updatedAt || 0, takenAt: now } };
      });
      const slide = { id: f.id, title: c.title || `Slide ${si + 1}`, items };
      if (c.notes) slide.notes = c.notes;
      if (c.transition && OLD_FX[c.transition]) slide.transition = OLD_FX[c.transition];
      // the frame stays on the board as a group with the slide's title; its notes / transition now live in the deck
      const g = structuredClone(f); g.content = { title: c.title || `Slide ${si + 1}`, role: 'group' };
      if (g.ext) { delete g.ext.kind; if (!Object.keys(g.ext).length) delete g.ext; }
      g.updatedAt = now; changed.set(g.id, g);
      return slide;
    });
    const deck = validateDeck({ id: deckId, title: `${board.title || 'Board'} — slides`, spaceId: board.spaceId ?? null, tags: [], rev: 1, createdAt: now, updatedAt: now, size, frozen: false, slides });
    if (!deck || deck.slides.length !== slides.length) throw new Error('A deck for board ' + boardId + ' did not pass the checks.');
    decks.push(deck);
    report.push({ boardId, deckId, slides: slides.length, items: slides.reduce((s, x) => s + x.items.length, 0) });
  }
  const cleanLinks = links.map(validateLink);
  if (cleanLinks.some(l => !l)) throw new Error('A link did not pass the checks.');
  const out = { ...doc, nodes: nodes.map(n => changed.get(n.id) || n), decks: [...(doc.decks || []), ...decks], links: [...(doc.links || []), ...cleanLinks] };
  return { doc: out, decks, links: cleanLinks, changedNodes: [...changed.values()], report };
}
