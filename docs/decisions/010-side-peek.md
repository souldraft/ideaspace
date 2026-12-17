# 010 — Side peek (#86)

## Problem (plain English)

To read or fix one card you have to work on it in place, and to look inside a board card you have to leave the
board you're on. A side panel that shows one card (or a board's contents) next to the board saves that trip.

## Options considered

How to open it:

- **A. Alt+click a card (Option+click on a Mac), or “Open in side peek” in the card's right-click menu.**
  Alt+click is free: Alt and Ctrl only copy a card when it is dragged more than 4 px, so a click that doesn't
  move does nothing today. *Chosen.*
- **B. Shift+click, as the batch prompt suggests.** Shift+click already adds and removes cards from a multiple
  selection (board.js), and the selection tests rely on it. Taking it would break multi-select. *Not chosen;*
  to switch to it later, change the one line in peek.js marked `PEEK_CLICK` and drop Shift from the
  selection toggle in board.js.
- **C. A small ⤢ button on every card.** Easy to find, but it adds clutter to every card, against the
  minimalist look. *Not chosen.*

How it sits:

- **D. A panel on the right that pushes the work area narrower (it slides in over --dur-4).** Nothing on the board
  is covered, so you can still see the card you're peeking. *Chosen (the spec asks for this).*
- **E. A panel over the board.** Simpler, but it covers the right side of the board. *Not chosen.*

## Chosen option and why

A + D. The panel starts at 40% of the window, can be dragged (or moved with the arrow keys on its edge) between
320 and 720 px, and remembers its width on this device.

- Notes and links can be edited in it, and the card on the board updates as you type.
- A board shows as a small scrollable map of its cards, with an Open button.
- Other cards show their contents.
- Esc or × closes it, and focus goes back to the card.

With reduced motion it appears without sliding.

## How to go back

- Tag `before-premium`. Files touched: app/js/peek.js (new), app/index.html, app/sw.js, app/js/board.js (menu item
  and Alt+click), app/js/shortcuts.js, app/css/skin.css, tools/test/side-peek.js.

## Screenshots

None saved; the browser test checks the behaviour.
