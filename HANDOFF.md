# Handoff

**2 Jan 2027, release 2.12.8, sw step2-151.** The switch to https://getideaspace.com is live (DOMAIN_MOVE = true, decision 031, tag before-domain-switch). Left for #185: when the Chrome store serves 1.4.0, compare its package with site/download/ideaspace-extension.zip, close #154, merge branch `extension-1.5.0`, run clipper.js and clip-share.js, then Shiva uploads it (he said yes to the merge on 2 Jan). No other open rows.

**2 Jan 2027, release 2.12.7, sw step2-150.** #186 (link viewer: openViewer, canFrame in board.js, /api/frame in Ideaspace.py) and the preparation of #185 (decision 031, option B, app/js/move.js, hidden until DOMAIN_MOVE). **Never set an own address or a CNAME file on this repo.** getideaspace.com is served by souldraft/getideaspace; after every release run `python tools/new-address.py <clone>`, commit and push there. https://getideaspace.com is live with HTTPS since 2 Jan (records and how to go back: decision 031). Left for #185: the switch (docs/VISION.md 0b) and extension 1.5.0 from branch `extension-1.5.0` (after 1.4.0 is through review).

**31 Dec 2026.** #172 (toolbar switches to the clicked card, app/js/cardrail.js, decision 023) is live, sw step2-142. Then #173 (Update button, automatic updates: app/js/updates.js, desktop/updater.py, app/version.json, decision 024), #174 (tip: QR code only, decision 025) and #175 (release 2.12.0), sw step2-143. **For every push that changes the app: raise APP_BUILD in core.js and the number in sw.js together, write the notes in app/version.json and run `python tools/make-version.py`; with a Windows release publish it first, then `--windows` (decision 024).** The release test runs on its own port, so an open Ideaspace can stay open. #176 auto-save: app/js/autosave.js, decision 026, release 2.12.1, sw step2-144. A new editor must save through putOpenDoc() and be added to autoEditors(). #178: updates install right after opening (updFresh in updates.js), decision 028, release 2.12.3, sw step2-146. #179: the window is opened again after a crash (window_watch.py, decision 029), release 2.12.4, sw step2-147. #180 to #183 and #187: one click selects, alignment per part (c.la), resizing, the Boards page (app/js/boards.js), decision 030, release 2.12.5, sw step2-148. 2.12.5 and 2.12.6 are published for website and Windows and installed on Shiva’s PC (1 Jan, cards identical). #188, #189: the window watch is patient after sleep and on a busy PC, release 2.12.6, sw step2-149. Next: #185 (decision 031: Shiva chooses whether the old address stays alive; nothing is switched yet), #186. **Steps and “Failed” (#184):** a step that only looks something up must not end with an error code; tests, builds, publishing and installing must still fail visibly, and the reason is given in the next line. #177: the Save window never waits for previews, pictures are converted once (V2Store.pics), decision 027, release 2.12.2, sw step2-145. #154: the store’s developer page (screenshot, 31 Dec) showed only extension 1.2.0; later that day Shiva reported 1.4.0 as pending review. When the public store serves it, close the row.

**29 Dec 2026, #154, extension 1.2.1** is merged to main (pull request 1, decision 020), and #155 made it 1.3.0. It joins two versions both called 1.2.0: the laptop one (#153, on main) and the one with Pick pictures and Collaborate. The Web Store has 1.0.0 live (it opens a separate window) and is reviewing the second 1.2.0. Left: when 1.2.0 is through review, upload 1.3.0 (texts in extension/STORE.md, pictures in docs/store/); then put the store link on the website and in the README. Only one session should work on extension/ at a time.

Last updated 17 Dec 2026. Branch in use: `feature/editing-collab` (pushed to GitHub, and `feature/core-model` moved up to match). Rows 55–89 (look and motion plan, file ui-motion-prompts-2026-12-16.md) and #90 added. Read docs/TRACKER.md first; row numbers are permanent.

## Done (checked with browser tests)
#2 new cards in free space · #3 Map Radial · #4 typing vs shortcuts · #5 add-link box · #6 link cards, Preview, Rename · #7 empty items not kept · #8 hub empty states · #14 New Page / New Outline · #15 slide heading names the slide · #16 map centre idea grows · #17 top bar stays put (decision 002) · #9 share links capped and checked · #13 Not saved banner · #10 one safe opener · #11 Markdown quotes · #18 Live chip in the top bar, below dialogs · #23 board always has room to pan · #26 Page “/” and “[ ] ” in lists · #55 design tokens (decision 003) · #56 motion helper and Settings → Motion (decision 004) · #21 live collaboration (seen working) · #1 tracker, changelog, decision log, this file, ROADMAP.md · #57 quieter top bar · #58 one accent job · #59 one shadow and corner scale · #60 hover, press and focus states · #61 placeholders, scrollbars, floating islands · #62 board card previews · #63 rail panels beside their button · #64 link and image cards · #65 empty states (and #25) · #66 sliding tab and rail highlight · #67 smooth screen change · #68 cards enter and leave · #69 menus, popovers, dialogs and toasts · #70 camera glide (works; its 500-card speed check passes 6 of 9 runs, see In progress) · #71 pick up and drop · #72 connectors · #73 zoom into a board · #74 Map glide · #75 Outline motion · #76 Page motion · #77 Present and transition previews · #78 Save status dot · #79 Collaborate polish · #80 Button success states · #81 Theme switch reveal · #82 Drop zone · #91 Undo merges steps when saves queue up · #83 Command palette upgrade · #84 Shortcut sheet and help fix · #92 False 'couldn’t open' on slow starts · #85 Focus mode · #86 Side peek · #87 Recent and pinned on Home · #88 Card colours and type · #91 slim card toolbar · #92 compact Text style popover · #93 slim bars for connector, multi-select, Map, Page, Slides · #109 to-do text wraps · #108 disabled buttons look disabled · #105 screen change without see-through · #106 empty hubs · #110 card bar never covers other cards · #94 slide text toolbar · #107 calm first run · #96 empty deck start, layouts and themes · #95 Slides arrange tools · #111 board arrange · #112 snap and smart guides · #113 picture tool · #97 audit screenshots and design lint · #102 button hierarchy · #98 type scale · #101 one icon set · #118 website scroll story · #116 short header hints · #117 tile grows into the editor · #114 one inspector · #115 menu clean-up · #99 colour roles, contrast and shadows · #121 domain-move backup · #103 phone and tablet pass.

## Plan (agreed 18 Dec 2026; state on 23 Dec 2026)

1. Done: #100 spacing, #122 canvas background, #123 top bar, #124 storage on this device, #125 a toolbar for every tool, #127 full Export backup. All merged on `feature/editing-collab`.
2. Done: #104 CSS layers (new rules go inside an @layer block, see the note at the end of skin.css; before it: tag `before-104-css-layers`), #126 smoothness pass (VISION 7a).
3. Done: #89 final check; merged to main and live on 23 Dec 2026 (sw step2-104).
   Then #90 (a new card always comes into view) and #128 (big boards move at about 60 frames a second), 23 Dec, sw step2-105. Before them: tag `before-smooth-pan`.
   Full run on that version: 106 of 106 suites; board-zoom and smoothness needed a second try. board-zoom's crumb check is a timing weakness in the test (2 of 12 on the version before, 0 of 12 now, three at a time); smoothness compared pictures too strictly, now fixed; its Ctrl+wheel check counts drawn frames and can fail (2 of 9) with three tests at once.
   Then the next open rows (#24, #29, #30, #34, #36, #39, #41, #47 to #52, #70, #129 to #131, #134), 23 Dec, sw step2-106. Before them: tag `before-batch-19`.
   Full run on that version: 113 of 113 suites; camera-glide and note-in-view needed a second try (timing, with three suites at once). Unit tests 108/108.
   Then #27, #28 (page + menu, footnotes and sources), #132, #133 (Fit, Note tag), 23 Dec, sw step2-107. Before them: tag `before-batch-20`. The board's view is read with camXY() and set with camTo(), not from the raw scroll. 
   Full run on that version: 115 of 115 suites; four needed a second try (three were cut off when the computer slept, note-in-view is timing). Unit tests 109/109, website 15/15.
   Hosted relay (#12, #19; Shiva's go on 23 Dec, decision 015, tag `before-hosted-relay`), sw step2-108: the code is ready. Left: Shiva makes the Cloudflare account (relay/README.md) and gives the address; then set CO_RELAY_ONLINE, run relay-online.js on the real address, try two networks, update privacy.html and README, bump sw, close #12, #19 and #53.
   Full run on that version: 117 of 117 suites; page-motion and note-in-view needed a second try (timing). Unit tests 116/116, website 15/15.
   The relay is online (ideaspace-relay.souldraft.workers.dev, built by Cloudflare from `main`, folder relay/) and the app uses it, 23 Dec, sw step2-109; #12, #19, #53 closed. Before it: tag `before-relay-on`.
   Full run on that version: 117 of 117 suites; camera-glide, board-zoom and note-in-view needed a second try (timing). After it, two small changes (coWarm in collab.js, one privacy sentence); the live-session suites, null-text, website and unit tests were run again on them. collab.js through the real relay: 36/36, also with direct connections blocked.
   Not tried yet: two people on two different networks; Safari and Firefox. The first direct connection after Chrome starts can still hold the page for a few seconds; coWarm() moves it to the waiting time.
   #135 the page's security rule (decision 016, tag `before-csp`), 24 Dec, sw step2-110. Any new outside address must be added to the rule in app/index.html, or the browser refuses it; tests/unit/csp.test.mjs checks this. Tests can't use fetch('data:...') in the page any more.
   Full run on that version: 117 of 118 suites; picture-storage failed because its own helper used fetch('data:...'); fixed, 32/32 (no app change). Unit tests 121/121, website 15/15. The browser refused nothing the app does in any suite.
   The tip QR library now comes with the app (24 Dec, sw step2-111).
   #136 and #137, the in-page web clipper (decision 017, extension 1.1.0, sw step2-112): merged to main on Shiva's yes, 24 Dec. Extension 1.1.0 is the download since 24 Dec (#138; site/download/, made by tools/make-extension.py), not in the Web Store yet. Full run: 119 of 120 suites, five needed a second try; camera-glide failed on frame times, and fails as often on the version before (3 of 5 each). Before it: tag `before-inpage-clipper`. Left: the Web Store upload (Shiva's account), shared boards for the Windows app.
   #140 and #141 (24 Dec, sw step2-114): Paste text to draft (app/js/draft.js: reader, four makers, window; decision 018) and note headings above formatted text. Before them: tag `before-text-draft`. Full run: 123 of 123 suites, unit tests 138/138. camera-glide needed a second try (frame times); collab-hosted passed (36/36) on a rerun, because the test server had been put on port 8795, which that suite needs itself: never use 8795 or 8788 for the server.
   #31, #32, #35 and #139 (24 Dec, sw step2-113). Before them: tag `before-sort-unsorted`. Full run: 122 of 122 suites; camera-glide needed a second try (frame times). Still open in the tracker: #37 and #38 (Later, need Shiva's choice), #40 (how we work), #42 (Shiva's Claude Doc), #54 (needs a screenshot).
4. Only after Shiva's "go": the domain move (set DOMAIN_MOVE, then VISION 0b and 0c).
5. Open choices for Shiva: orange for selected tabs and tools; the storage chip's words ("Saved here" or "Browser only").

**Ready for launch? (#89, 23 Dec 2026)**
- Tests: 103 suites on the merged version, 102 passed; save-location failed on timing only and passes 25/25 with its wait fixed (app code unchanged). Unit tests 107/107, offline list OK, website 15/15.
- Design audit: 0 problems in contrast, focus rings, tap sizes, text sizes and sideways scroll. Reduced motion 10/10.
- Not checked: Safari and Firefox (all checks ran in Chrome), and rare live-collaboration states after #104.
- Live website and app opened at desktop and phone size after the merge. That found "nullnull" on the start screen: fixed, and null-text.js now guards every screen.
- Speed against 18 Dec on 500 cards: slowest panning frames 311 to 64 ms, a zoom step 544 to 74 ms. The usual panning frame was still about 45 ms then; #128 brought it to 17 ms.
- Shiva still has to make a fresh Export backup (#127).
- Pushing: gh's saved token no longer works. Use `git -c credential.https://github.com.helper= -c credential.https://github.com.helper=manager push ...`.

**Frames per second on a 100-card board (goal 55; `node test/fps.js`, 23 Dec, hidden Chrome on Shiva's laptop):** menus 58. Under the goal: Ctrl+wheel zoom 44 (was 12; the graphics side redraws newly shown parts of the board, and there is one real resize when the wheel rests), dragging a card 51 (snap guides and lines are worked out on each move), switching tools 39 (the new screen is built in one go: one frame of about 250 ms). Next to try: build the tool screen before the cross-fade starts.

**Running the tests:** put the browser profiles on the fast drive (set TMP and TEMP to a folder on C:) and block the internet in the test browser (`--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost`). On the slow drive D: three suites at once gave dozens of false failures; on C: they pass in a third of the time. Don't click at 1250,840 as "empty canvas": the minimap is there.

## Where things stand (18 Dec 2026, near the weekly limit)

Read docs/VISION.md (v1.2) first. Nothing merges to main while any suite is red (VISION 5).

**Done (on main since 23 Dec):** #91–#98, #101, #102, #105–#118 (Batches 10, 11, 15, 16, 17 and 18; #97, #98, #101, #102 of Batches 12–13), plus fixes: reduced-motion caps (#89 prep), zoom bar kept on screen at high zoom (#89 prep), test:browser entries given their `node test/` prefix (18 suites added since #91 had been skipped), card-colours expects 15 px (#98).

**Merged and checked since:** #99 colours (design check: contrast 0, focus 0), #103 phone and tablet (devices 12/12), #121 domain-move backup (domain-backup 11/11), and test fixes for savefile (15/15, waits instead of fixed pauses) and editing (14/14, waits after the touch reload). Both had been timing problems in the tests, not app bugs.

**Watch in the #89 full run:** typing once failed 'click at the start puts the caret first' ('worldhello'), then passed 9/9 twice; design check still lists 8 small click targets (for #100). save-location once failed its outside-edit check under heavy load.

**Not started:** #100 spacing scale (after #99), #104 CSS clean-up (after #100), then #89 final quality gate: one full run of all 92 suites on a quiet machine (one Chrome at a time; earlier runs with 4–5 helpers in parallel gave false timeouts), `npm run audit`, then merge to main (standing yes from Shiva, 17 Dec, only when everything is green).

## In progress
none — #100 next.

## Left (see ROADMAP.md)
Bug #90 (owner's choice); safety #9–#11, #13; Add menu #39/#41 (decision 001, design C); older Batch 4 (connector toolbar, alignment guides, polish) and Batch 5 (minimap, zoom shortcuts).

## Next 3 rows
1. #100 Spacing scale
2. #104 CSS clean-up
3. #89 Final quality gate

## Notes on overlaps with the master plan
- #88 (done before the plan) already moved card titles to --fs-l and notes to 14 px at 1.45. The plan now puts type in #98 (six sizes, --fs-m becomes 15 px), so #98 will revisit these sizes.
- #84 (done) already made the ? shortcut sheet from one table, with search; #116 only needs the short Map hint line.
- #86 side peek opens with Alt+click, not Shift+click (Shift+click is multi-select; decision 010).

## Candidates to remove later
- The "More options" (···) button in the Text style popover (#92) opens the old full Style panel. Once people are used to the card's ··· menu, it can go.

## Questions for Shiva
- VISION 11.1, the orange rule: the app still uses orange only where #99/#58 left it; confirm selected tabs/tools must never be orange, then #99 follows it everywhere.
- VISION 5c says the storage chip shows "Browser only" until saved to a file, but #107 (from the master plan v1.1) renamed it "Saved here". Which wording?
- Domain move ON HOLD (Shiva, 18 Dec): the #121 banner is off (DOMAIN_MOVE = false in app/js/storage-ui.js). To move: set it true, release, let people download backups, then do VISION 0b.
- VISION 0a: after #121 is live at the old address, download your own backup and check it opens at the new address before switching the domain (0b step 2). The bookmarklet still points at the old address; per 0c it stays unchanged until you decide.
- Row numbers: before the plan arrived, two bug fixes were added as #91 (Undo taking back several steps) and #92 (false "couldn't open" on slow starts), and committed with those numbers. The plan gives #91 and #92 to other rows and says never renumber, so the plan's rows keep #91–#118 and the two bug rows were moved to #119 and #120 (each row says which number its commit used). Tell me if you'd rather have it the other way.

## How to test
Serve the repo (`python -m http.server 8765`), then in tools/: `node test/<suite>.js http://localhost:8765/app/` (needs puppeteer-core and Chrome). Suites are listed in tools/package.json `test:browser`.

## Going back
Tags: `before-tracker` (before the tracker commit), `before-tabbar` (before #17), `before-share-caps` (before #9), `before-livechip` (before #18), `before-boxselect` (before #23), `before-pagelists` (before #26), `before-foundation` (before Batch 1 of the look and motion plan), `before-motion` (before #56), `before-calm-chrome` (before Batch 2), `before-cards-panels` (before Batch 3), before-core-motion, before-core-motion, before-core-motion, before-core-motion, before-canvas-feel, before-tools-motion, before-delight. Restore: `git checkout before-tracker` (look) or `git reset --hard before-tracker` (on a new branch).

## Full test run (17 Dec 2026, after Batches 7 and 8: #78–#88, #119, #120)
- Unit 106/106, service-worker list OK, and all 73 browser suites run one at a time on 48e5cfc (nothing else running): 736 checks passed, 1 failed.
- The one failure was in editing.js: it listed the card right-click menu item by item and didn't know about #86's new "Open in side peek". The test was updated (the item is meant to be there) and editing now passes 14/14.
- An earlier Batch 7 run was stopped: tests running side by side loaded the computer, and the false "couldn't open" page (#120, now fixed) made suites fail at random. This run replaces it.
- polish.js's "at 143% a new note is in view" check failed once under load before #120 and passed 18/18 since.

## Merged to main and live (17 Dec 2026)
- On the owner's go-ahead, feature/editing-collab was fast-forwarded into main at 5264d10 (156 commits since 2.9.2; main had nothing of its own). GitHub Pages rebuilt; the live app serves sw cache ideaspace-2.9.2-step2-69, and the website shows the "Smooth, calm motion" tile.
- Checked on the live site in Chrome: the app loads with the new code, the service worker is active with the new cache, no console errors. (The in-app browser pane can't register service workers; that error is the pane's, not the site's.)
- Release 2.10.0 (#142, 24 Dec, sw step2-115) is out: tag v2.10.0, Ideaspace-Windows.zip, Ideaspace.exe and extension 1.1.0. The public files are byte for byte the tested ones (windows-exe.js 8/8). gh is signed in again. Next release: bump APP_VERSION, VERSION and the sw cache, write docs/release-X.md, build (build.bat), run tools/test/windows-exe.js on the exe, push main, WAIT until the website shows the new version, then `gh release create`. Not tested by hand: the Yes in the install window, the tray menu.
- Open rows (31 Dec): only #154, the Web Store upload: now extension 1.4.0, which has everything of 1.3.0. Texts and pictures are ready; only Shiva can upload. 1.2.0 is live in the store (checked 31 Dec with Google’s update service), so nothing blocks it. Store page: https://chromewebstore.google.com/detail/efgkogmmomnijpfcampomebmnlcokfdh. That link is on the website, README and in the old Save window since 31 Dec (sw step2-141, tag `before-store-link`; the Windows app gets it with its next release). Shiva said 1.4.0 was live, but the public store and the update service still gave 1.2.0; check again, then #154 is done. Shiva closed #38 (Speckle and Power BI dropped), #40 and #42.
- #171 bookmarks onto a board (31 Dec, extension 1.4.0; tag `before-bookmarks`; decision 022): extension/bookmarks.html and bookmarks.js, op `bookmarks` in extension/app/boards.js. Tests: clip-bookmarks.js. The store pictures show it (store-6-bookmarks.png).
- #170 release 2.11.1 (31 Dec, sw step2-140; tag `before-2.11.1`): #168 and #169 in the Windows app. Published; the public files are byte for byte the tested ones.
- #168 line in the old Save window (30 Dec, sw step2-139; tag `before-save-tip`; pull request 2, where it was called #157): web app only, the Windows app gets it with its next release. When the Web Store has the new extension, change its link in app/js/savepopup.js to the store page.
- #167 release 2.11.0 (30 Dec, sw step2-138; tag `before-2.11.0`): #166 in the Windows app. Published; the public files are byte for byte the tested ones (windows-exe.js 12/12).
- #166 AI connector (30 Dec; tag `before-ai-connector`; decision 021): desktop/ai_connector.py, started by an AI app as `Ideaspace.exe --mcp`; reads and adds only. In the Windows app since 2.11.0. Tested inside the Claude app on 30 Dec (all five tools). Still to try: the tray menu by hand. The clearer “Connect an AI app…” message (#169) is in 2.11.1. Before running windows-exe.js, the owner’s own Ideaspace and the --mcp copies Claude started must be closed (ask first), and open Ideaspace again after it.
- #165 release 2.10.6 (30 Dec, sw step2-137; tag `before-2.10.6`): #164 and #54 in the Windows app. Published; the public files are byte for byte the tested ones (windows-exe.js 11/11).
- #164 drag the sides of the selected card to resize it (30 Dec, sw step2-137; tag `before-edge-resize`, which is the same commit as `before-orange-outlines`): edgeGrips() and startResize() in board.js; test edge-resize.js. A note has no bottom side to drag, because its height follows its text. In the Windows app since 2.10.6.
- #54 orange outlines (30 Dec, sw step2-137; tag `before-orange-outlines`): reproduced at last: selected shapes and pen drawings, and drop targets. Now ink, one dashed box. In the Windows app since 2.10.6.
- #163 release 2.10.5 (30 Dec, sw step2-134; tag `before-2.10.5`): #161 and #162 in the Windows app. Published; the public files are byte for byte the tested ones (windows-exe.js 11/11).
- #161 smoothness (30 Dec, sw step2-133; tag `before-smooth-boards2`): backToBoard() keeps an unchanged board, .dragcover instead of body.carddrag, --iz only on the cards that show it (izOn). Still under the goal of 55: dragging (about 53) and the first zoom on boards with 280 cards (about 43); both are mostly graphics work, not the app's own code. Compare zoom speeds only on freshly opened boards: the first zoom is always the slowest. In the Windows app since 2.10.5.
- #162 pasted documents on a board (29 Dec, sw step2-132; tag `before-paste-text`): tables, list lines, width. In the Windows app since 2.10.5.
- #158, #159, #160 (29 Dec, sw step2-131; tags `before-firefox-zoom`, `before-empty-map`, `before-2.10.4`): zoom exact in Firefox, an empty map is thrown away whichever way you leave, release 2.10.4 with everything since 2.10.3.
- #157 fonts inside exported pictures (29 Dec, sw step2-129; tag `before-export-fonts`). In the Windows app since 2.10.4.
- #156 start buttons on empty screens in one line (29 Dec, sw step2-128; tag `before-empty-buttons`). In the Windows app since 2.10.4.
- #155 extension 1.3.0 (29 Dec, sw step2-127; tag `before-extension-1.3`): items 5 and 6, so the extension list is done. Joined with #154 (1.2.1, from the other session), so 1.3.0 has everything. Full run: 127 of 127 suites, 4 needed a second try alone (card-motion, camera-glide, outline-motion, note-in-view: timing). The app part (atQuote in board.js) is in the Windows app since 2.10.4. Run tools/make-extension.py before the unit tests: two of them compare the zip with extension/.
- #153 extension 1.2.0 (29 Dec; tag `before-extension-1.2`), items 1 to 4 of the extension list for #38. Items 5 and 6 are #155. #38 still has: a connector for AI apps (MCP) or a command line, and Speckle and Power BI (Claude suggests dropping them; Shiva hasn’t decided).
- #149, #150, #151 (29 Dec, sw step2-126; tag `before-sort-focus`): redraws you didn't cause no longer take focus, stop a drag or blink (pvRedraw, routeKeep, PICS_SEEN); the Windows app and the Save popup no longer overwrite each other (X-Based-On, 409, outsideChanges/applyOutside in core.js). Release 2.10.3 (#152) has all of it and #37; tag `before-2.10.3`. build.bat must be called with its full path from a script. Full run: 127 of 127 suites, 5 needed a second try alone (timing: camera-glide, grow-menus, board-zoom, note-in-view; migration had a fixed wait that was too short, now it waits for the page). Unit tests 145/145.
- #37 Copy for AI (29 Dec, sw step2-120; tag `before-copy-for-ai`, decision 019): done in the web code, not yet in a Windows release. New file app/js/copyai.js; docBlocks() can take a set of card ids. Full run: 125 of 126 suites, 8 needed a second try (four at a time); sort-unsorted is flaky, in 2.10.2 too (1 of 3 runs): that was #149, fixed. Unit tests 137/137 (older notes say 139: that count had two helper files in it). Still open and waiting for Shiva: #38 (a choice), #40, #42 (the Claude Doc), #54 (a screenshot). The scratch folder is cleared now and then: the test runner and puppeteer-core have to be set up again.
- Release 2.10.2 (#147, #148, 27 Dec, sw step2-119) is out, with #146 and the reload fault of the Windows app. Before it: tag `before-2.10.2`. Full run: 125 of 125 suites, in two parts because the computer restarted in between; 4 needed a second try alone (timing: smoothness, minimap-live, minimap-size, note-in-view); unit tests 139/139. If Ideaspace.exe shows an "Error" window at start, look at the free space on C: first (it unpacks itself into Temp).
- #146 (26 Dec, sw step2-118): very big content is kept whole. Before it: tag `before-big-content`. In the web app and in the Windows app 2.10.2 (2.10.1 still cuts it). Full run: 125 of 125 suites, board-zoom needed a second try (timing); unit tests 139/139.
- Release 2.10.1 (#145, 25 Dec, sw step2-117) is out, with #143 and #144. windows-exe.js now also takes 2.10 as the old version (OLD=<folder>).
- #143 and #144 (24 Dec, sw step2-116; tag `before-paste-all`): in the web app and in the Windows app 2.10.1. Full run: 124 of 124 suites, 9 needed a second try (the computer slept during the run, then was very busy; mostly motion timing). Every row still open needs Shiva: #37 and #38 (a choice), #40 (how we work), #42 (the Claude Doc), #54 (a screenshot).
- From now on: keep main and feature/editing-collab level, or ask before pushing to main again.

## Full test run (16 Dec 2026, after Batch 5 and Batch 6, #70–#77)
- Unit tests: 98 of 99 in the run. The one failure was mine: the #77 preview box used a 6 px corner, which is not one of the app's corner sizes; it now uses --r-xs. Rerun: 99/99. Service-worker file list: OK (44 files).
- Browser suites: 60 run. 56 passed in full. Four had failing checks:
  - map-glide (lines follow the glide): a real bug. The lines were redrawn for a fixed 280 ms; the glide is set up before the map is on the page, and on a busy machine it starts late, so the lines could stop following and jump. The lines now follow until the ideas' animations have finished. Rerun 3 times: 5/5 each; map 20/20, map-radial 3/3.
  - elevation: one check failed in the run, a different one on the first rerun, all 11 on the second; timing on a busy machine.
  - camera-glide: the 500-card frame check (worst frame 107 ms). Known since #70: it is not steady on this machine (#70 stays In progress).
  - polish 17/18: the known #90 check, waiting on the owner's choice.
- npm run perf (times in ms): 500 cards render 303 / 277, switch board 390 / 286, pan frame median 56 / 64; 5000 cards render 280 / 249, pan frame median 75 / 71. These are about twice the earlier runs, so I ran the same test on the version from before Batch 5 (commit 83b0143), on the machine at the same time: 500 cards render 270, pan frame median 55; 5000 cards render 278, pan 72; the current version right after: 206 / 55 and 267 / 74. The same, so the machine was slower today; Batches 5 and 6 did not slow the app down.

## Full test run (16 Dec 2026, after Batch 4, #66–#69 and the overview-map fix)
- Unit tests: 99 passed, 0 failed. Service-worker file list: OK (44 files).
- Browser suites: 52 run. 48 passed in full in the run. Four had one failing check each:
  - note-headings and zoom: the tests looked for "no menu" the instant after Esc or scrolling away; since #69 a closing menu fades for 140 ms. The tests now count a fading menu as closed. Rerun: note-headings 33/33, zoom 9/9.
  - save-location: the file check read the file before the slow test browser had written it. Rerun alone: 25/25.
  - polish 17/18: the known #90 check (a new note at 143 % zoom lands 10 px below the visible area; no animation involved). Waiting on the owner's choice.
- New test browsers on this machine take 15–25 s to load the page (the live tab loads in under a second); the tests now wait for the app's data instead of a fixed time.
- npm run perf: not run this time (the spec asks for it after Batch 5).

## Full test run (16 Dec 2026, after Batch 3, #62–#65)
- Unit tests: 99 passed, 0 failed. Service-worker file list: OK (44 files).
- Browser suites: 47 of 48 pass in full. The one failure is the known polish check for #90 (a new note at 143 % zoom; waiting on the owner's choice), polish 17/18.
- npm run perf (two runs printed results; times in ms, this machine is noisy):
  - 500 cards: render 64 / 167, switch board 174 / 192, pan frame median 27 / 33.
  - 5000 cards: render 132 / 249, switch board 156 / 376, pan frame median 37 / 52.
  - In the same range as the run before #62 (render about 132–175 ms), so no slowdown from Batch 3 beyond the noise.

## Full test run, 16 Dec 2026 (after Batch 2: #57–#61)
Unit: 99 pass, 0 fail. Service-worker list: OK (44 files).
Browser suites, pass: baseline 20/20, save-location 25/25, note-headings 33/33, migration 15/15, operations 13/13, bigboard 11/11, views 6/6, controls 19/19, storage-upgrade 6/6, tools-shell 11/11, slides 17/17, send 9/9, outline 23/23, map 20/20, page 19/19, export 10/10, desktop 9/9, toolbars 26/26, savefile 15/15, pagetools 21/21, collab 35/35, editing 14/14, placement 6/6, map-radial 3/3, typing 9/9, links 11/11, empties 9/9, slide-title 5/5, map-centre 5/5, topbar 7/7, share-import 4/4, not-saved 6/6, open-links 6/6, md-quotes 7/7, box-select 8/8, page-lists 10/10, motion-setting 10/10, quiet-bar 7/7, accent 22/22, elevation 11/11, states 7/7, islands 8/8.
Fail in the run: polish 17/18 (the #90 check, owner's choice pending); zoom 8/9 (the 300 % check measured the card's bar 150 ms after zooming, before it was re-placed; it failed the same way once at #58 under load). The zoom test now re-measures for up to about 1 s; zoom 9/9 after that change.

## Full test run, 16 Dec 2026 (after #9, #13, #10, #11)
Unit (node --test tests/unit): 94 pass, 0 fail. Service-worker list: OK.
Browser suites, pass: not-saved 6/6, baseline 20/20, save-location 25/25, note-headings 33/33, migration 15/15, operations 13/13, bigboard 11/11, views 6/6, controls 19/19, storage-upgrade 6/6, tools-shell 11/11, slides 17/17, send 9/9, outline 23/23, map 20/20, page 19/19, export 10/10, desktop 9/9, toolbars 26/26, zoom 9/9, savefile 15/15 (crashed once during the full run, passed alone), pagetools 21/21, collab 35/35 (alone; it clashed with a second copy during the full run), editing 14/14, placement 6/6, map-radial 3/3, typing 9/9, links 11/11, empties 9/9, slide-title 5/5, map-centre 5/5, topbar 7/7, share-import 4/4, not-saved 6/6, open-links 6/6, md-quotes 7/7.
Fail: polish 17/18. The failing check is #90 (a new note at 143% zoom can land out of sight). It is older than this session; the polish checks were updated to #2's free-space rule.

## Full test run, 16 Dec 2026 (after Batch 1: #55, #56)
Unit: 99 pass, 0 fail (5 new in tokens). Service-worker list: OK (44 files, motion.js included).
Browser suites, pass: not-saved 6/6, baseline 20/20, bigboard 11/11, box-select 8/8, controls 19/19, desktop 9/9, editing 14/14, empties 9/9, export 10/10, links 11/11, map 20/20, map-centre 5/5, map-radial 3/3, md-quotes 7/7, migration 15/15, motion-setting 10/10, note-headings 33/33, open-links 6/6, operations 13/13, outline 23/23, page 19/19, page-lists 10/10, pagetools 21/21, placement 6/6, save-location 25/25, savefile 15/15, send 9/9, share-import 4/4, slide-title 5/5, slides 17/17, toolbars 26/26, tools-shell 11/11, topbar 7/7, typing 9/9, views 6/6, zoom 9/9.
Also pass when run alone: storage-upgrade 6/6 (failed once in the full run with “RAIL_ICONS is not defined” after its reload; looks like a timing flake, watch it), collab 35/35 (its reduced-motion check now waits for the device change event).
Fail: polish 17/18, the known #90.

