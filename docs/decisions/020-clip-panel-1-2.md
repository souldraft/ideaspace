# 020 — Clip panel 1.2.1: pictures, Collaborate, Undo (#154)

## Problem (plain English)

The panel could save a page, but it didn't help to choose things on the page. Live sessions were hidden in the board list, and a
clip saved to the wrong board had to be found and moved in Ideaspace.

## Options considered

**Collaborate button**
- **A. A door to the session (chosen).** It opens Ideaspace with its Collaborate window. While a session runs it shows Live, the
  people, Copy invite link and Go to session.
- **B. Run the session inside the extension.** Rejected: the panel disappears with every page, and a second copy of the live code
  would have to be kept safe.

**Pictures**
- **A. Point and click on the page (chosen).** You choose where you see them. Arrow keys and Enter work too.
- **B. A grid of all pictures in the panel.** Rejected: many tiny icons and adverts, and you lose the context.

**Undo**
- **A. The cards go to Ideaspace's Trash and the clips come back to the panel (chosen).** Nothing is lost for good.
- **B. Wait a few seconds before really saving.** Rejected: closing the browser in between would lose the clip.

## Two versions called 1.2.0

The laptop session published its own 1.2.0 (#153) on the same day. Both are joined in 1.2.1; Undo is the one from #153. The Web Store
got this session's 1.2.0 first.

## Limits

- The Ideaspace tab must stay open during a session. Sessions in the Windows app don't show in the panel (as in decision 017).
- The PIN is never shown in the panel: it is told to people separately.
- Pictures inside embedded frames, and pictures without a web address of their own, can't be picked.
- "Capture an area", card colours and tags were left for 1.3.

## How to go back

`git checkout 1941993 -- extension site/download privacy.html`
Files: extension/panel.js, extension/background.js, extension/app/boards.js. No app code changed, no new permissions since 1.1.0.

## Pictures

docs/store/store-1-panel.png, store-2-pictures.png, store-3-live.png
