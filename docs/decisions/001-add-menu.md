# 001 — Add menu design

- **Status:** CONFIRMED by Shiva Abhi on 11 Dec 2026. Built on 23 Dec 2026 (tracker #39, #41; app/js/board.js openAddMenu, app/css/skin.css).
- **When:** after the bug-fix batch, because new cards landing on top of other cards (#2) is part of the same placement work.
- **Pictures:** put mock-ups in docs/decisions/img/.

## Chosen: design C
- A small box that opens where you right-click.
- Search first.
- Pinned chips: Note, Link, To-do, plus a dashed “+ Pin” chip.
- A short scroll list below, each row with a one-line description.
- A small pin icon on each row: shows on hover on desktop; always visible once pinned; always visible (lighter) on touch.
- Pins saved per user.
- One-key shortcuts.

## Rejected (kept so we can go back)
- **A:** grouped list with sticky headings.
- **B:** two panes (categories left, items right).
- **2-column icon grid** with shortcut letters N/T/L/I/V/B/D. Keep its idea of a “Paste link from clipboard” row.

## Going back
Tag: `before-batch-19`. To bring the old menu back: `git revert -m 1 8771812` (the merge of this menu).

## Choices made while building
- Keys: the search has the cursor, so letters must type. 1 to 9 add a pinned item while the search is empty; P pins the focused row.
- No separate Paste link row: the Paste row does it, without asking for permission when the menu opens.
- On a phone the search is not focused on opening, so the keyboard does not cover the sheet.
