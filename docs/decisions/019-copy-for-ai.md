# 019 — Copy for AI (#37)

## Problem (plain English)

You want to ask an AI about what is on your board: sum it up, find gaps, plan the next steps. Copying cards one by one is
slow, and they arrive without their order, ticks and links. Ideaspace has no server, no accounts and sends nothing out,
and that should stay so.

## Options considered

- **A. Copy for AI (chosen, 29 Dec 2026).** Ideaspace puts your question and the cards together as one text and copies it.
  You paste it into the AI you already use. No key, no cost, works offline, and any AI will do.
- **B. Your own API key.** The answer would appear inside the app. Not now: each person needs a paid key kept on their
  device, and the security rule (016) and the privacy page would have to allow an AI service. It can still be added later.
- **C. A hosted AI service.** Easiest to use. Rejected: the owner would pay for everyone's questions and have to stop
  abuse, and boards would go through his server.

## Chosen: how it behaves

- Open it from ··· → Copy for AI…, a card's right-click menu, the ··· of several selected cards, or Ctrl+K.
- It takes the selected cards; with nothing selected, the whole board. A group stands for the cards in it.
- **What you see is what is copied.** The window shows the exact text. It also says that the AI service sees it once you
  paste it there.
- Boards inside can be left out. Pictures and drawings can't come along, only their captions; the window says so.
- One line asks the AI for headings, points and to-dos, so that "Paste the answer…" (018) can make an outline, a page, a map or a
  board of it. The tick box turns that line off.
- It never says "Copied" when the browser refused; then the text is selected for Ctrl+C.

## How to go back

`git checkout before-copy-for-ai -- app` (files: app/js/copyai.js, draft.js, export.js, board.js, extras.js, index.html,
sw.js, css/skin.css). It stores nothing, so nothing is left behind.

## Pictures

img/019-copy-for-ai.png
