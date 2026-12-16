# 003 — One set of design tokens (#55)

16 Dec 2026 · tracker row #55 · tag to go back: `before-foundation`

## Problem (plain English)
The two stylesheets had grown apart: 14 different animation speeds (from 0.09 s to 0.7 s), about 30 different corner
sizes (2 px to 20 px) and shadows written out by hand. That is why buttons, menus and cards feel slightly different
from each other, and why every later design change would have meant hunting through 150 KB of CSS.

## Options considered
- **A. Leave the values and only add new tokens for new work.** Cheapest, but the old mix stays forever and the later
  look rows (#59, #60) would fight it. Not chosen.
- **B. A new tokens file (tokens.css).** Clean, but one more file to load and keep in the offline list, and app/css
  already has a place where tokens live (the top of skin.css). Not chosen.
- **C. Tokens at the top of skin.css, old names kept as aliases, and every raw speed and corner swept onto them.**
  Chosen.
- **D. A small animation library (Motion "mini", 3–5 KB).** Not needed: browser transitions, the Web Animations API
  and CSS linear() cover it with no new file. Kept as a fallback if #56's helper gets messy.

## Chosen: C
- Motion: --dur-1 80 ms, --dur-2 140, --dur-3 200, --dur-4 280, --dur-5 420, each multiplied by --motion-scale
  (?slowmo in #56 sets 5). Long effects that are not interface motion have their own names: --dur-flash (found-card
  highlight), --dur-loop-shim, --dur-loop-blink, --dur-loop-pulse, --dur-join. Easing: --ease-out, --ease-in,
  --ease-in-out, --ease-spring (a CSS linear() curve made by tools/make-spring.mjs; damping 0.8, overshoot 1.5 %).
- Elevation: --elev-0 to --elev-3 (light and dark). Corners: --r-xs 6, --r-s 8, --r-m 12, --r-l 18, --r-pill.
- Colour roles: --sel-bg, --sel-ring, --placeholder, --focus-ring, and 8 warm card tints (for #88), each 4.5:1 or
  more with ink text.
- Old names still work: --t, --ease, --shadow, --shadow-hi, --r-card, --r-ctl.
- Sweep rule for corners: 2–7 px → xs, 8–10 → s, 11–14 → m, 15–20 → l. Speeds go to the nearest token.

What you may notice: some corners are 1–4 px rounder or squarer (for example 10 px controls are now 8 px). In the
before/after screenshots no screen changed by more than 0.03 % of its pixels.

## Going back
- Whole batch: `git checkout before-foundation -- app/css` (then bump the cache name in app/sw.js).
- Files touched: app/css/skin.css, app/css/app.css, tools/make-spring.mjs, tests/unit/tokens.test.mjs.

## Screenshots
Before/after pairs were taken with tools/test/skin-shots.js (dark and light: welcome, full board, empty, selected,
menu, draw, settings, phone). The side-by-side set for launch is row #89.
