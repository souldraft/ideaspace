# 008 — Shortcut sheet and help fix (#84)

## Problem (plain English)

Ideaspace has many keyboard shortcuts on six screens (Board, Map, Outline, Page, Slides, Present), but they are
scattered through the How to use text and button tooltips, and some of those are wrong:

- How to use says Share is Ctrl+K (Ctrl+K opens the command palette).
- The ? button promises the ? key, but pressing ? did nothing.
- The Link tool promises L and the To-do tool promises T. There is no L key, and T makes a Text shape.
- The Select tool promises V, but V did nothing on the board.
- How to use says G, number + Enter and B work while presenting a deck. Only board presenting has them.

A full inventory of every key handler was made first (a read-only sweep of app/js) so the sheet lists what the
code really does.

## Options considered

- **A. One table in code (app/js/shortcuts.js), read by the sheet. A unit test checks the table against the board's
  key handler, so the sheet can't drift.** *Chosen.*
- **B. Make every key handler read its keys from the table.** It can never drift, but every screen's keyboard code
  would need rewriting: a big, risky change for a help sheet. *Not chosen.* (It can come later, screen by screen.)
- **C. A static help page.** Simple, but it goes out of date with the first new key. *Not chosen.*
- **D. List the shortcuts inside How to use.** It's already long, and you can't search it. *Not chosen.*

## Chosen option and why

A. "?" (when you're not typing) opens a searchable sheet grouped by screen. The screen you're on comes first,
and typing filters the rows. It's also in the ··· menu and the command palette as "Keyboard shortcuts".
The wrong texts are fixed to match the code:

- Share no longer claims Ctrl+K.
- The How to use button (hidden in the bar since the quiet-bar work; How to use lives in the ··· menu) no longer
  claims the ? key.
- L and T are removed from the Link and To-do tooltips; T stays Text.
- V now selects on the board, as it does in the other tools.
- The deck-presenting paragraph says which keys work there.

## How to go back

- Tag `before-premium`: `git checkout before-premium -- app/index.html app/js/panels.js app/js/chrome.js app/css/skin.css`,
  then delete app/js/shortcuts.js and its line in index.html and sw.js.
- Files touched: app/js/shortcuts.js (new), app/index.html, app/js/panels.js, app/js/chrome.js, app/js/extras.js,
  app/css/skin.css, app/sw.js, tests/unit/shortcuts.test.js, tools/test/shortcut-sheet.js.

## Screenshots

None saved; the browser test checks the behaviour.
