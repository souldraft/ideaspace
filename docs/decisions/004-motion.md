# 004 — Motion helper, reduced motion and the Motion setting (#56)

16 Dec 2026 · tracker row #56 · tag to go back: `before-motion`

## Problem (plain English)
The coming look rows (#66–#82) add movement: menus growing from their button, cards popping in, the camera gliding.
Each one written by hand would time things differently and could forget people who switch motion off. And the old
"reduce motion" rule stopped every transition, including gentle fades, which are not "motion" (WCAG 2.3.3 counts
movement, not opacity or colour) and help people see what changed.

## Options considered
- **A. Keep writing CSS transitions per feature.** No shared timing, no way to interrupt a glide. Not chosen.
- **B. A library (Motion "mini", 3–5 KB, MIT).** Good springs and interruption, but one more vendored file, and the
  browser already has what we need. Kept as the fallback if hand-made springs get messy.
- **C. A small helper on the browser's own tools (Web Animations API, View Transitions, requestAnimationFrame).**
  Chosen.

## Chosen: C — app/js/motion.js
- `motionOK()`, `dur(name)`, `enter(el, {from, origin})`, `exit(el)`, `flip(elements, change)`, `viewChange(update)`,
  `glide({ms, onFrame, onDone})`. Any wheel, pointer press or key cancels a glide where it is.
- Reduced motion is `body[data-motion="reduce"]`: movement jumps, nothing loops, fades last 140 ms or less. The
  Live glow stays steady (#46).
- Settings → Motion: **Match my device** (default), **Reduced**, **Full**; kept in this browser
  (`ideaspace.motion`), nothing is sent anywhere.
- `?slowmo` in the address makes every duration 5 times longer, to check animations by eye.
- Performance rules (also at the top of motion.js): transform and opacity only; shadow changes fade a ::after layer;
  will-change only while running; skip when more than 40 elements would move; the board's zoom stays one transform.
- Allowed exceptions, recorded here when their rows are built: the tab highlight's width (#66) and the Outline
  section height (#75). Built: the tab and rail highlights (#66) move with transform and also change width/height
  (one small element each), in --dur-4 with --ease-spring.

## Going back
`git checkout before-motion -- app/css app/js/motion.js app/js/panels.js app/js/slides.js app/index.html app/sw.js`
(then delete app/js/motion.js from index.html and sw.js if going back fully). Files touched: app/js/motion.js (new),
app/css/skin.css, app/css/app.css, app/js/panels.js, app/js/slides.js, app/index.html, app/sw.js.

## Screen change between tools (#67), 16 Dec 2026
**Problem.** Switching Board, Map, Outline, Page and Slides should feel like one place changing, not a page reload.

- **A. View transition (`document.startViewTransition`), as the plan asked.** The old screen fades out and the new one
  fades in, with the header and rail held still. Tried and **dropped**: while a view transition runs (about 0.3 s),
  Chrome sends every click and tap to the page itself, not to the button under the pointer, so a quick click after
  switching (for example “New map”) is lost. `::view-transition{pointer-events:none}` does not change this. The Map,
  Outline and Page test suites caught it (a click 300 ms after switching did nothing).
- **B. Chosen: switch at once, then the new work area fades in from 8px on the side of the tab you moved to.**
  `screenIn(el, dx)` in motion.js (Web Animations, --dur-4, --ease-out) on `#toolView` or the board's `#wrap`; the
  header and rail are outside it, so they never move. Clicks work the whole time. The old screen does not fade out:
  it is replaced at once. Reduced motion: no movement.
- `viewChange()` stays in motion.js for later uses where nothing can be clicked during the change.

Going back to option A: the first #67 attempt is not committed; rebuild it from this note (`screenChange()` in
app/js/toolhost.js calling `viewChange(update)`, plus `view-transition-name` on the header and `#tools`).

## Opening a board zooms into it (#73), 16 Dec 2026

**Problem.** Clicking a board card should feel like going *into* it, and Back should feel like coming back *out* to the card, without ever making a click or a key wait.

**Options considered**
- A. A view transition (`document.startViewTransition`, with `view-transition-name` on the card and on the new board), as the spec suggested. Rejected for the same reason as #67: while a view transition runs, Chrome sends clicks to the page root, so a quick click right after opening a board is lost.
- B. Plain transforms (chosen). Opening: #wrap plays from the card's rectangle (translate + scale) to the full work area in --dur-5, fading in over the first third. Back: the board card on the parent plays from the size of the work area down to its own place, while the rest of the board fades up. Reduced motion, or a card that is not on screen: a plain crossfade in --dur-3.
- C. Esc as Back (nothing selected → go up a level), as the spec listed. Built and tested, then taken out: Esc is the reflex key for "clear", and people press it twice; the second press would throw them out of the board they are working on. The editing tests (which press Esc twice to reset) caught it. Back stays on the breadcrumb and on the browser's Back (Alt+←), which plays the same zoom-out because boards live in the address.

**Also:** each board's scroll is remembered for the visit, so Back lands where you left the parent; a new last breadcrumb slides in from the right.

**Going back.** `git checkout before-canvas-feel -- app/js/board.js` restores the instant switch. To bring back option C, put the Esc branch from the #73 work back in the board keydown handler in app/js/panels.js (described above).

## Outline and Page lines (#75, #76), 16 Dec 2026

**Problem.** The spec asked for sections that open and close by animating their height (grid-template-rows 0fr → 1fr) and for rows and blocks that open a gap while you drag them.

**Options considered**
- A. Height animation with grid-template-rows. Rejected: the Outline is one flat list of lines (a section's lines are siblings, not inside a box), so there is no box to animate; wrapping them would change the structure every other part of the Outline relies on.
- B. Flip on the flat list (chosen). After a redraw, lines that moved glide from where they were (transform only); lines that appear open downwards from their top edge (clip-path) and fade in; they never move, so typing in a new line never jumps. Indenting slides sideways in --dur-2.
- C. Add drag-to-reorder to Outline and Page. Not built: neither tool has row dragging today (lines move with Alt+Shift+↑↓ and the toolbar or block menu), and adding a new way to edit is beyond a motion batch. The glide covers the moves that exist. A possible later row.

**Going back.** `git checkout before-tools-motion -- app/js/outline.js app/js/page.js`.
