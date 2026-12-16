# 005 — One job for orange (tracker #58)

## Problem
Orange (ember) was on almost everything that was "on": the active tool, the selected card, colour swatches, menu
choices, primary buttons, the "+" on cards and the link titles. With so much orange, nothing stood out, and Present
(the one button that should) competed with the rest.

## Options considered
- **A. Keep orange for every "on" state.** Why not: the reason for this row.
- **B. A second, cooler accent for "on" states.** Why not: two accents fight; the look plan asks for one.
- **C. Orange only for Present, the active tab, the keyboard focus ring and the text caret; every other "on" state
  uses the quiet selection tint (`--sel-bg`) with ink icons and a `--sel-ring` outline.** Chosen.

## Chosen option and why
C. Selected cards get an ink ring with a small gap (`--sel-strong`: near-black on light, cream on dark). Primary
buttons in dialogs are ink-filled. Link titles use `--tint-ink`. Live red (`--co-live`) and danger red stay, because they
carry meaning. The logo mark keeps its orange: it is the brand, not a state. The focus ring shows only on keyboard
focus (`:focus-visible`); text fields still show focus when clicked, because that is where you type.

## How to go back
`git checkout before-calm-chrome -- app/css/skin.css` (this also undoes #57's CSS), or remove section "ai" at the end of
app/css/skin.css. Check: `node test/accent.js` lists every orange element on screen (`--list`).

## Screenshots
None saved; `node test/accent.js --list` is the record.
