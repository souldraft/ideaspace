# 002 — Top bar stays the same on every screen (#17)

- **Status:** chosen and built 16 Dec 2026.

## Problem
The Board / Map / Outline / Page / Slides tabs moved sideways when you left the Board (307 px vs 484 px from the left at 1300 px wide). The top bar is a 3-column grid, and on the other screens Undo, Redo, Share and Present were hidden, so the right side got narrower and the tabs slid over. Those screens also lost Undo, Share and Present.

## Options considered
- **A. Fixed equal widths for the left and right sides.** Why not alone: the tabs would stop moving, but the buttons would still vanish on the other screens, and fixed widths break at in-between window sizes.
- **B. Keep the four buttons on every screen and make each one useful there (chosen).** Undo / Redo work on the open map, outline, page or deck. Present plays the open deck in Slides. Share links are for boards, so in the other tools Share looks quiet (half-strength) and says so with a tooltip and a message when clicked. Same buttons means the same widths, so the tabs cannot move.
- **C. Absolute centring of the tabs.** Why not: at narrow widths the tabs would sit on top of the logo or the buttons.

## Chosen: B
Checked with tools/test/topbar.js: the tab position is identical on all five screens (lists and open documents) at 1300, 1000, 800 and 390 px wide; Undo/Redo undo an outline; Present plays a deck; the Board's own Undo, Share and Present still work.

## Going back
Tag `before-tabbar`. Files touched: app/js/toolhost.js (end of the file), app/css/skin.css (sections "toolmode" and "ae"), tools/test/topbar.js, tools/test/tools-shell.js.
Restore: `git checkout before-tabbar -- app/js/toolhost.js app/css/skin.css` (then commit), or `git revert <the #17 commit>`.
