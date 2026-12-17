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
