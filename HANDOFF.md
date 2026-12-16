# Handoff

Last updated 16 Dec 2026. Branch in use: `feature/editing-collab` (pushed to GitHub, and `feature/core-model` moved up to match). Rows 43–54 added: earlier work and the paused Batch 4/5 items. Read docs/TRACKER.md first; row numbers are permanent.

## Done (checked with browser tests)
#2 new cards in free space · #3 Map Radial · #4 typing vs shortcuts · #5 add-link box · #6 link cards, Preview, Rename · #7 empty items not kept · #8 hub empty states · #14 New Page / New Outline · #15 slide heading names the slide · #16 map centre idea grows · #17 top bar stays put (decision 002) · #9 share links capped and checked · #13 Not saved banner · #10 one safe opener · #11 Markdown quotes · #21 live collaboration (seen working) · #1 tracker, changelog, decision log, this file, ROADMAP.md.

## In progress
Nothing half-done. Next: the owner's screen-bugs batch: #18, #23, #26.

## Left (see ROADMAP.md)
Bugs #18, #23, #26; safety #9–#11, #13; Add menu #39/#41 (decision 001, design C); older Batch 4 (connector toolbar, alignment guides, polish) and Batch 5 (minimap, zoom shortcuts).

## Next 3 rows
1. #18 Live banner never covers the Collaborate dialog or the top of the canvas
2. #23 box select and pan; no text selection on drag
3. #26 Page: "/" menu in lists; "[ ] " makes a to-do

## How to test
Serve the repo (`python -m http.server 8765`), then in tools/: `node test/<suite>.js http://localhost:8765/app/` (needs puppeteer-core and Chrome). Suites are listed in tools/package.json `test:browser`.

## Going back
Tags: `before-tracker` (before the tracker commit), `before-tabbar` (before #17), `before-share-caps` (before #9). Restore: `git checkout before-tracker` (look) or `git reset --hard before-tracker` (on a new branch).
