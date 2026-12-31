# 022 — Bookmarks onto a board (#171)

## Problem (plain English)

You have saved many pages as bookmarks in your browser. You want them on a board, chosen the same way as clipping with the extension,
without opening every page.

## Options considered

- **A. A page in the extension that lists your bookmarks (chosen, 31 Dec 2026).** Tick bookmarks or whole folders, choose a board, Add.
- **B. Import the bookmarks file a browser can export.** Works in every browser, also Firefox and Safari. Rejected for now: exporting a
  file first is more steps, and it brings everything. Still possible later, next to A.
- **C. Keep a board and a bookmark folder the same all the time.** Rejected: it would need the bookmarks permission always, and a change
  on one side could remove things on the other.

## Chosen: how it behaves

- Open it from the panel (Add bookmarks to a board…), a right-click on the toolbar button, or the extension's settings page.
- The browser asks you the first time only. Its message may say “read and change”, because there is one permission for both; the extension only reads.
  “Stop letting the extension see my bookmarks” gives the permission back.
- At most 500 at a time. A page that is on that board already, or ticked twice, is left out, and the page says how many.
- The cards go in rows of four under everything on the board. Undo puts them in the Trash.
- **No preview pictures by themselves.** In the browser version, previews come from microlink.io, which would then see your list of bookmarks.
- Folders are not made into boards: everything goes to the one board you choose. That could be added later.
- Bookmarklets (javascript:) and the browser's own pages can't be cards and are not listed.

## How to go back

`git checkout before-bookmarks -- extension site/download privacy.html index.html README.md`, then `python tools/make-extension.py`. Cards already added stay as ordinary link cards.
