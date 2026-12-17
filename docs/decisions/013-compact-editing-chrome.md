# 013 — Compact card toolbar (#91)

(The master plan calls this decision "005-compact-editing-chrome"; 005 was already taken by "one accent", so it is 013.)

## Problem

When you clicked a card, the bar above it showed everything at once: up to eight colour dots, size and align buttons, a Move-to box, Lock, Style, Delete, and for links, groups and frames a further row of buttons. On a small card the bar was wider than the card, it wrapped onto two lines on a phone, and the actions people use most were hard to find among the rest. The "on" state used the ember accent, the same colour as warnings and the brand.

## Options considered

- **A. Keep the full bar, just make buttons smaller.** Still too many controls; smaller targets fail the 24 px minimum. Rejected.
- **B. No bar at all; everything in a right-click menu.** Cleanest, but hides the everyday actions (colour, text style) and right-click is awkward on touch and keyboard. Rejected.
- **C. One slim row of the few things used most, everything else in a ··· menu.** Chosen.
- **D. A floating side panel (like design tools).** Takes space from the board and feels heavy for a notes app. Rejected.

## Chosen option and why (C)

One row, about 36 px tall: `[colour ▾] | [Aa ▾] [align ▾] | [··· More]`, plus each kind's own main action:
- board card: Open, icon ▾, colour ▾
- link: 👁 View and Open ↗
- shape: shape kind ▾, colours ▾ (line and fill), **B** bold, Aa size
- frame: ▶ Present, ◀ Slide n ▶, size ▾
- group: colour ▾, Ungroup

Colour, align, shape kind and frame size open small popovers (24 px dots inside 28 px targets). The ··· menu holds Move to, Arrange, Save as template, Send to Slides, Preview again, Rename, Hand-drawn, Duplicate, Copy link, Lock, the four layer moves, Opacity, then Delete last in red.

Details:
- Buttons are 28 px tall with 4 px gaps; icons are 16 px line icons.
- The "on" state uses the selection tint (`--sel-bg` with a `--sel-ring` ring), never ember.
- While typing, the bar shrinks to Aa, align and Done; popovers opened while typing keep the caret in the text.
- A locked card shows a lock in the bar (click to unlock); unlocked, Lock lives in ···.
- "In N decks" stays in the bar: it tells you something about the card rather than being an action.
- While a link's preview reloads, the card itself says "Getting the preview…" (the button that used to say so is in ··· now).
- **Bold and italic:** only shapes store bold. Notes, to-dos and links have no bold or italic setting, so there is no **B** or **I** for them yet; italic isn't stored anywhere. Adding them needs a data change, left for later.

## How to go back

- Tag `before-editing-chrome` is the app just before this change: `git checkout before-editing-chrome -- app/js/board.js app/js/core.js app/css/skin.css`
- Files touched: app/js/board.js (`toolbar(c)`, new `cardLayer`), app/js/core.js (icons more, alignL/C/R, refresh), app/css/skin.css (`.ctb`, `.ctbpop`, `.ctbmenu`, `.lk-status`).

## Tests

tools/test/chrome.js (new, 7 checks): a note's bar has at most 6 controls and is 40 px tall or less; every button and dot is at least 24×24; picking a colour works; ··· has Move to, Lock, Duplicate, Copy link, layers, Opacity and ends with Delete; Lock and Delete (with Undo) work from ···; nothing is ember when on; the typing bar is Text style, Align, Done. Updated: editing, card-colours, links, send, polish, toolbars.

## Screenshots

None saved for this row; the #89 quality gate takes before/after screens of the whole app.

---

# #92 — Compact Text style popover

## Problem
The Style panel was a tall box (about 700 px) beside the card with boxed sections, uppercase brass labels, look-alike font buttons (two "A"s), arrow glyphs for align, and Opacity, Layers, Duplicate, Copy link, Lock and Delete that now also live in ··· (#91).

## Options considered
- **A. Keep the full panel, restyled.** Still tall and still repeats the ··· menu. Rejected.
- **B. Plan as written: labels above rows, 12 px gaps, all 9 colours on one row of 28 px targets, about 200 px wide, at most 220 px tall.** These can't all fit at once: 9 × 28 px is 252 px, wider than the popover, and labels above each of 4 rows plus 12 px gaps come to over 300 px tall. Rejected as written.
- **C. Same content, laid out to fit 220 × 220.** Chosen.

## Chosen (C)
- Opens from the card's Aa button and hangs from it (below, or above when there's no room); closes on Escape, an outside click, its ✕, or when the selection changes.
- Header "Text style" (never the card's text), 13 px/500, with a 24 px ··· "More options" and a 24 px ✕.
- Labels sit beside their row (Font, Size, Colour, Align; sentence case, 12 px, muted); rows 8 px apart; no boxes.
- Font: four 28 px buttons each showing "Aa" in its own font (Hand-drawn, Sans, Serif) and "</>" for Code.
- Size S M L XL; Align with real line icons; Colour as 24 px dots in two rows (5 + 4).
- The selected state is the selection tint, never ember.
- Fades and rises 4 px over --dur-2 with --ease-out; no animation when Motion is Reduce or the device asks for reduced motion.
- Under 720 px it is a bottom sheet as tall as its content, with safe-area padding.
- ··· "More options" opens the old full panel (Opacity, Layers, Actions, Delete) so nothing is lost. **It's a candidate to remove later**, once people are used to ···.
- Size: 212 × 202 px at 1300 px wide.

## How to go back
`git checkout before-editing-chrome -- app/js/extras.js app/css/skin.css` (before #91 and #92), or revert the #92 commits.

## Tests
chrome.js #92 checks (5): size at most 220 × 220 and hanging from Aa with no Opacity, Layers or Delete; the board doesn't move or resize; four font buttons with four labels and four font families; Escape, outside click and More options; reduced motion means no animation. Updated: polish (hangs from the button; Layers and Actions under More options), controls (Delete under More options).
