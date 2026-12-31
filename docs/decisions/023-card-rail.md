# 023 — The left toolbar switches to the card you click (#172)

## Problem (plain English)

Shiva sent a picture of another board app: click a card there, and the toolbar on the left changes to that card's own tools (text style,
insert, bold, italic, lists…), with an arrow to go back. In Ideaspace the left toolbar always stayed the same, and notes had no buttons
for bold, italic, lists or links at all.

## Options considered

- **A. The left toolbar switches (chosen, 31 Dec 2026).** One place to look, room for names under the main buttons.
- **B. Put the new buttons in the small bar above the card.** Rejected: decision 013 made that bar slim on purpose.
- **C. A second toolbar beside the first.** Rejected: takes room from the board.

## Chosen: how it behaves

- Click one card: its tools. The arrow, a click on empty board, several cards, the pen or another tool (Map, Page…): the normal tools.
  After the arrow, the normal tools stay until you choose another card.
- The Trash stays at the bottom, so a card can still be dragged onto it.
- Every kind of card has its own set. The buttons are the same ones as in the small bar above the card, so both always do the same.
- Bold, italic, lists and link write Markdown marks (`**bold**`), which notes already understood. You see the marks while the note is
  selected and the finished text when you click away. From the heading, the first press only takes you into the text.
- Enter goes on with a list; an empty item ends it. Ctrl+B and Ctrl+I work while typing.
- The small bar above the card stays for now. On a phone the toolbar along the bottom doesn't switch.

## How to go back

`git checkout before-card-rail -- app/js/board.js app/js/extras.js app/js/core.js app/js/shortcuts.js app/css/skin.css app/index.html app/sw.js`, and delete `app/js/cardrail.js`. Notes keep their text and marks.

## Screenshot

`img/023-card-rail.png`
