# 011: Recent and pinned on Home (#87)

## Problem (plain English)

Home (the Ideaspace logo) had a Recent list, but it only held boards, with no previews and no times. Maps, outlines,
pages and decks didn't appear on Home at all, and you couldn't keep a favourite at the top.

## Options considered

Where the lists live:

- **A. On Home (the start screen the logo opens): Pinned on top, then Recent.** *Chosen.* Home is the one place
  that covers every kind of work, and it already had a Recent list in that spot.
- **B. A Recent strip at the top of each tool's list (Maps, Outlines…).** Each list would only show its own kind, so it
  wouldn't answer "what was I working on?". The lists also already sort by last edited. *Not chosen.*
- **C. A new Home tab next to Board · Map · Outline · Page · Slides.** It adds a sixth tab and moves the tab bar, which
  #66 and the topbar test keep steady. *Not chosen.*

Where it's stored:

- **D. This browser's localStorage (ideaspace.recentAll, last 30 opened; ideaspace.pinned, up to 24).** *Chosen,
  as the spec asks ("stored locally").* It holds ids, kinds and times only, never content, and it isn't part of
  exports or backups. The old board-only list (ideaspace.recent) is read once to fill it, and it's still kept up to date.
- **E. In the boards data, so it syncs and exports.** That would put what you looked at into files you share.
  *Not chosen.*

## Chosen option and why

A + D.

- Each row has:
  - a small preview: boards use #62's 2×2 preview; maps, outlines, pages and decks get their tool's icon;
  - the name;
  - what it is and its size ("Map · 12 ideas");
  - when you opened it ("opened 2h ago");
  - a ☆/★ pin button.
- Recent shows the last 8, with pinned items left out. If there's room, your spaces fill the rest, as before.
- You can pin from Home, from a board card's right-click menu, from a document's ⋯ menu, or with the palette's
  "Pin or unpin this on Home".
- Anything deleted or in the Trash drops off.

## How to go back

- Tag `before-premium`.
- Files touched:
  - app/js/recent.js (new);
  - app/js/files.js (openStart and noteRecent);
  - app/js/toolhost.js (records opened documents; Pin in the ⋯ menu);
  - app/js/board.js (card menu);
  - app/js/extras.js (palette);
  - app/js/core.js (pin icon);
  - app/index.html, app/sw.js, app/css/skin.css;
  - tools/test/home-recent.js.
- The old Recent list is `recentBoards()` in files.js, which is still there.

## Screenshots

None saved; the browser test checks the behaviour.
