# 001 — Add menu design

- **Status:** CONFIRMED by Shiva Abhi on 11 Dec 2026. Not built yet (tracker #39, #41).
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
Nothing is built yet. Before building, tag `before-add-menu`; to undo the build later:
`git reset --hard before-add-menu` (on a branch of its own), or `git revert <commits>` to keep history.
