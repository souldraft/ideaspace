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
