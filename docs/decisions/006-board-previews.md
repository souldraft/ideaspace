# 006 — Board cards preview their contents (tracker #62)

## Problem
A board card showed a big emoji on a colour, so you could not tell boards apart without opening them.

## Options considered
- **A. Keep the emoji tile.** Why not: the reason for this row.
- **B. A picture (screenshot) of the board.** Why not: costly to make, goes stale, and needs every card drawn.
- **C. A 2×2 grid of the board's first four cards (reading order), drawn as small minis, with the emoji as a badge.** Chosen.

## Chosen option and why
C. It is cheap (four small boxes), always current, and readable. Minis: note = first line on its own tint; link = the
site's first letter in a small ink square plus the title; image = the picture; to-do = two checkbox lines; board = a
small stacked-paper shape. An empty board shows a dashed outline with “Empty board”.

**Different from the prompt, on purpose:** the prompt asked for the link's favicon and any picture. Both would fetch
from other websites for boards you have not opened, and the owner's rule is “no network calls added”. So link minis
show a letter (the same fallback #64 uses), and only pictures kept inside Ideaspace (pasted or uploaded, data:/blob:)
are drawn; a picture that lives on the web gets a drawn picture shape.

Speed: previews are built only for board cards in view (cardEl runs only for those on big boards) and cached by board
id plus a signature of what they show. Measured in one page on a worst case (96 board cards on screen, each with 4
cards): cached render about 2–7 % slower than the emoji tile; the first render of such a board about 50 ms slower.
perf.js and bigboard.js barely contain board cards and are unchanged within their own run-to-run noise (which is
more than 50 % on this machine).

## How to go back
`git checkout before-cards-panels -- app/js/board.js app/js/core.js` and remove section “am” at the end of
app/css/skin.css.

## Screenshots
img/062-board-preview-light.png, img/062-board-preview-dark.png
