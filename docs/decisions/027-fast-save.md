# 027 — “Save to Ideaspace” saves at once (#177)

## Problem (plain English)

Shiva: saving a page to Ideaspace takes a lot of time. Measured on 31 Dec 2026:
- The bookmark window looked up a preview of the page **before** saving. Without a picture it even waited for a screenshot of the website, up to a minute.
- Every loading and every saving converted all pictures of all boards again. With 160 cards and 40 pictures, the extension needed 4.6 s to
  open and about 2.7 s for each save.

## Options considered

- **A. Save first; the preview comes when the board is opened. Convert each picture once, and never one that is stored already (chosen).**
- **B. A shorter time limit for the preview.** Rejected: still a wait for something the person didn’t ask for.
- **C. Keep the clips in the extension and save them later.** Rejected: “Saved” must mean that it is in Ideaspace.

## Result

Bookmark window: 0.02 s. Extension with the same boards: opens in 0.8 s, saves in about 0.1 s. The fix is in the website and the Windows app, so it
works with the extension version people already have. Not fixed by it: the extension still opens a hidden Ideaspace the first time.

## How to go back

`git checkout before-fast-save -- app desktop` (then raise the build number; see decision 024)
