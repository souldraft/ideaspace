# 018 — Paste text, get a draft (#140)

## Problem (plain English)

Notes, emails and lists often start somewhere else. Pasting them gave one long note, and turning that into an outline, a
page, a map or a board was handwork. The tracker had the idea as part of #38.

## Options considered

- **A. Fixed rules, on your own device (chosen).** The app looks for headings, points, to-dos, tables and links and shows
  the draft before anything is made. Private, free, works offline, and the same text always gives the same draft.
- **B. An AI service.** Rejected here: your text would leave your device, and it needs a key. That stays its own question (#37).
- **C. Turn every paste into a draft by itself.** Rejected: a paste on a board stays one note, as you know it. For a longer
  text the message offers "Make a draft of it".

## Chosen: how it behaves

- **No word may get lost.** 4,000 made-up texts are checked for this in all four kinds. Only marks are dropped or redrawn
  (#, -, [ ], ** and list numbers). A list that doesn't count 1, 2, 3 keeps its own numbers in the text.
- If the text has # headings, only those are headings. If not, short lines on their own, CAPITALS, "Costs:" and "2.1 Scope"
  count too; the tick box turns that off.
- A heading that stands above all others becomes the title.
- Map: a long paragraph shows its beginning and keeps the whole text in the idea's note. A map holds 1,000 ideas; the
  message says what didn't fit.
- Board: a new board inside the one you are in, a column for each part. Undo puts it in the Trash.
- It works the same in the Windows app; drafts are kept in its own files (tools.json, boards.json) on the PC.
- Closing the window keeps the text until you use it or reload.

## How to go back

`git checkout before-text-draft -- app` (files: app/js/draft.js, index.html, sw.js, board.js, extras.js, toolhost.js,
css/skin.css, css/app.css). Drafts already made are normal documents and stay.

## Pictures

img/018-draft-window.png, img/018-draft-board.png
