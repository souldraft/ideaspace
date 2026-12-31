# 026 — Auto-save you can rely on (#176)

## Problem (plain English)

Shiva: saving by hand is hard, and something can be missed. Ideaspace already saved after each short pause, but a test showed three gaps:
typing without a pause was not saved until the pause; what was typed just before closing or reloading was lost (every time in the test); and a
map, outline, page or deck whose save failed was not tried again.

## Options considered

- **A. Save every 5 seconds if something changed, keep the quick save after a pause, and write a small note when the window closes (chosen).**
- **B. Only a save every 5 to 10 seconds.** Rejected: up to 10 seconds of work would be at risk at every closing; the quick save is better.
- **C. Ask “Leave this page?” when something isn’t saved.** Rejected: one more question, and it doesn’t help when Windows shuts down.

## Chosen

`app/js/autosave.js`. Every 5 seconds whatever still waits is saved, also in the middle of typing, but not while a card is being dragged. Nothing
changed means nothing is written. Failed saves are tried again every 10 seconds, linked files every 30. When the window is hidden or closed, all
of it is saved at once, and what may not arrive in time is noted in localStorage, the only thing a closing page can surely write. The next start
puts it back and says so. If the same card or document was changed in another window meanwhile, theirs stays and yours is kept next to it.

Limits: if the PC loses power, up to about 5 seconds can be missing. Very big pictures added in the last moment before closing may not fit in the note.

## How to go back

`git checkout before-autosave -- app desktop` (then raise the build number; see decision 024)
