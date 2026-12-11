# Handoff

Last updated 11 Dec 2026. Branch in use: `feature/editing-collab` (pushed to GitHub, and `feature/core-model` moved up to match). Rows 43–54 added: earlier work and the paused Batch 4/5 items. Read docs/TRACKER.md first; row numbers are permanent.

## Done (checked with browser tests)
#2 new cards in free space · #3 Map Radial · #4 typing vs shortcuts · #5 add-link box · #6 link cards, Preview, Rename · #7 empty items not kept · #8 hub empty states · #14 New Page / New Outline · #15 slide heading names the slide · #16 map centre idea grows · #21 live collaboration (seen working) · #1 tracker, changelog, decision log, this file, ROADMAP.md.

## In progress
#17 stopped on request after looking into it; no code changed. The cause and the planned fix are in the tracker notes.

## Left (see ROADMAP.md)
Bugs #17, #18, #23, #26; safety #9–#11, #13; Add menu #39/#41 (decision 001, design C); older Batch 4 (connector toolbar, alignment guides, polish) and Batch 5 (minimap, zoom shortcuts).

## Next 3 rows
1. #17 top tab bar stays in the same place on every screen
2. #18 Live banner never covers the Collaborate dialog or the top of the canvas
3. #23 marquee select and canvas pan; no text selection on drag

## How to test
Serve the repo (`python -m http.server 8765`), then in tools/: `node test/<suite>.js http://localhost:8765/app/` (needs puppeteer-core and Chrome). Suites are listed in tools/package.json `test:browser`.

## Going back
Tags: `before-tracker` (before this tracker commit). Restore: `git checkout before-tracker` (look) or `git reset --hard before-tracker` (on a new branch).
