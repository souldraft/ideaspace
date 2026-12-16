# Ideaspace tracker

Row numbers are permanent IDs: never renumber. Commit messages carry them, e.g. “Fix new cards landing on top (#2)”.
A row is Done only when it was run and checked (browser test or by hand); the check is named in docs/CHANGELOG.md.

| # | Item | Type | Priority | Status | Version | Commit |
|---|---|---|---|---|---|---|
| 1 | Push feature/core-model to GitHub after every batch; keep HANDOFF.md and ROADMAP.md in the repo | Miss | P0 | Done | 2.9.2 | 16584a5 |
| 2 | New cards land on top of other cards (note, to-do, link, right-click Add) | Bug | P0 | Done | 2.9.2 (sw step2-27) | a7e78d0 |
| 3 | Map Radial layout stacks ideas in one vertical line | Bug | P0 | Done | 2.9.2 (sw step2-28) | 3aa84ea |
| 4 | Typing fires tool shortcuts when a field is not focused; first characters dropped | Bug | P0 | Done | 2.9.2 (sw step2-29) | 11679e1 |
| 5 | Add-link box keeps or glues the old address; accepts bad input | Bug | P0 | Done | 2.9.2 (sw step2-30) | 387ee31 |
| 6 | Link preview fails silently; grey "Heading"; Preview and Rename buttons do nothing | Bug | P0 | Done | 2.9.2 (sw step2-30) | 387ee31 |
| 7 | Empty notes and "Untitled" maps, outlines, pages and decks persist | Bug | P0 | Done | 2.9.2 (sw step2-31) | 95080a2 |
| 8 | Hub empty states say "editor arrives in a later step" | Bug | P0 | Done | 2.9.2 (sw step2-32) | 18a1aa5 |
| 9 | Share import is not validated (fields, javascript: URLs, size cap, decompression cap) | Security | P0 | Done | 2.9.2 (sw step2-36) | 605db98 |
| 10 | Open and View buttons skip the safeUrl check | Security | P0 | Done | 2.9.2 (sw step2-38) | 7c8aef6 |
| 11 | Markdown link href: confirm quotes are escaped | Security | P1 | Done | 2.9.2 (sw step2-39) | see changelog |
| 12 | Hosted wss:// relay + TURN; PIN is only an admission code, key travels in the link fragment | Security | P0 | Todo |  |  |
| 13 | "Not saved" warning if browser storage fails; prominent backup | Miss | P0 | Done | 2.9.2 (sw step2-37) | 5aa332b |
| 14 | New Page: Enter in title should go to body; New Outline: focus the title | Bug | P1 | Done | 2.9.2 (sw step2-31) | 95080a2 |
| 15 | Slide heading does not set the slide title | Bug | P1 | Done | 2.9.2 (sw step2-33) | 088cff8 |
| 16 | Map centre node clips its text | Bug | P1 | Done | 2.9.2 (sw step2-34) | c32ce3c |
| 17 | Top tab bar changes position between Board and other screens; hub and editors lose Undo/Share/Present | UX | P1 | Done | 2.9.2 (sw step2-35) | fecdb1c |
| 18 | Live banner draws on top of the Collaborate dialog; banner covers top of canvas | Bug | P1 | Todo |  |  |
| 19 | Remove the "Test version, relay runs on this computer" note once the relay is hosted | UX | P1 | Todo |  |  |
| 20 | Collaborate icon: add a visible "Live" label | UX | P2 | Todo |  |  |
| 21 | Live collaboration: role dropdown (Viewer/Editor), colours per person, host approval, lock, guest copy, share scope | Idea | P0 | Done (seen working in video) | 2.9.2 | 683cf8c |
| 22 | Verify a Viewer truly cannot edit, PIN entry as 6 boxes, reconnect, own-only undo | Miss | P0 | Todo (needs test video) |  |  |
| 23 | Marquee select and canvas pan; text selection on drag | Bug | P1 | Todo |  |  |
| 24 | Fit centres content; Draw flyout contrast; Add-menu scrollbar; link text clipping | UX | P2 | Todo |  |  |
| 25 | Present with no frames: friendly screen | UX | P2 | Todo |  |  |
| 26 | Page: "/" menu in lists; "[ ] " on a to-do line leaves literal text | Bug | P1 | Todo |  |  |
| 27 | Floating bar + "+" Insert menu (Link, Image, Table, Divider, Code, Date, Footnote, Mention, Send to...) | Idea | P1 | Todo |  |  |
| 28 | Cite source / footnote from a Board link card; Sources footer in Present | Idea | P1 | Todo |  |  |
| 29 | Map node can link to a Board card or URL | Miss | P1 | Todo |  |  |
| 30 | First-run tour and starter boards (thesis, investigation, blog post) | Idea | P1 | Todo |  |  |
| 31 | Research Inbox board for the bookmarklet and extension | Idea | P2 | Later |  |  |
| 32 | Board to Outline grouped by connections | Idea | P2 | Later |  |  |
| 33 | Visible save status and last backup time | UX | P1 | Todo |  |  |
| 34 | Playwright tests for editing, stacking, share round trip, backup import, two-browser collaboration | Miss | P0 | Todo |  |  |
| 35 | Split the 283 KB single file into modules | Miss | P2 | Later |  |  |
| 36 | Phone and tablet layout, large boards (200+ cards), image and video cards, version history restore | Miss | P1 | Todo (not tested) |  |  |
| 37 | Ask AI (opt-in, notice that text is sent to a service) | Idea | P2 | Later |  |  |
| 38 | Speckle, Power BI tools, CLI/MCP, paste-text-to-draft, browser extension polish | Idea | P2 | Later |  |  |
| 39 | Redesign the Add menu (design C confirmed, see decision 001) | UX | P1 | Todo |  |  |
| 40 | Usage plan: Sonnet for fixes, one small batch per chat, stop at about 94% after commit, push, HANDOFF.md | Miss | P0 | Todo |  |  |
| 41 | Add menu pins: always visible (smaller, lighter) on touch; hover-only on desktop | UX | P2 | Todo |  |  |
| 42 | Doc housekeeping: remove the accidental empty table in the Claude Doc; one master tracker | Miss | P2 | Todo |  |  |
| 43 | Collaborate, local: live sessions through a relay on this computer | Idea | P0 | Done | 2.9.2 | d171e64 |
| 44 | Relay-not-running message shows once, in the dialog, says where to run it | Bug | P1 | Done | 2.9.2 | bc9d131 |
| 45 | Card editing: one click selects, double-click / double-tap / Enter types; touched card to front; right-click card menu | UX | P0 | Done | 2.9.2 | b12c975 |
| 46 | Live indicator: coral glow around the window and a Live chip, only on a shared space; flash on join; steady under reduced motion | UX | P1 | Done | 2.9.2 (sw step2-26) | 6163d8f |
| 47 | Connector toolbar at the line midpoint: colour, style, thickness, arrows, curve/straight/elbow, delete, label, presets, “+” to insert a card (old Batch 4, item 13) | UX | P1 | Todo (approved, paused for the bug list) |  |  |
| 48 | Smart alignment guides and snapping while dragging (old Batch 4, item 14) | UX | P1 | Todo |  |  |
| 49 | Polish: soft shadows, spacing, hover and press states (old Batch 4, item 15) | UX | P2 | Todo |  |  |
| 50 | Resizable minimap (old Batch 5, item 16) | UX | P2 | Todo |  |  |
| 51 | Minimap look and behaviour, plus a setting to hide it (old Batch 5, item 17) | UX | P2 | Todo |  |  |
| 52 | Zoom shortcuts Z then E/S/R/1, zoom menu, ~300 ms glide; zoom and pan never synced in a live session (old Batch 5, item 18) | UX | P2 | Todo |  |  |
| 53 | The relay running on the owner's computer is an old copy: restart it to get the 60-second host grace and the new messages | Miss | P1 | Todo (owner's action) |  |  |
| 54 | Orange offset outlines seen on cards: not reproduced, needs a screenshot | Bug | P2 | Waiting for screenshot |  |  |

## Notes per row

- **#1:** every batch is pushed to `feature/editing-collab`, and `feature/core-model` is moved up to the same commit (fast-forward, nothing lost). Tag `before-tracker` = state before the tracker was added.
- **#2–#8, #14–#16:** each has its own browser test in tools/test (placement, map-radial, typing, links, empties, tools-shell, slide-title, map-centre). Results are listed in docs/CHANGELOG.md.
- **#6:** “fails silently” fixed by a clear message with Try again. Previews still need the internet; with previews off, ↻ Preview says so.
- **#7:** only *just-added* empty notes are removed; an old empty note is never removed. Maps, outlines, pages and decks with no title and no content are removed when you leave them (for good: nothing in them to bring back).
- **#17 (done, decision 002, tag `before-tabbar`):** the header is a 3-column grid (left 1fr, tabs auto, right 1fr). On Map/Outline/Page/Slides, Undo, Redo, Share and Present are hidden, so the right side gets narrower and the tabs move (x = 307 px on Board vs 484 px elsewhere at 1300 px wide; 98 vs 284 at 900 px). Planned fix: give the left and right sides fixed matching widths, or keep those buttons in place (greyed out or working inside the tools), so the tabs never move. That second part also answers “editors lose Undo/Share/Present”.
- **#18:** the Live glow and chip came in #46. Whether the chip covers the Collaborate dialog or the top of the canvas has not been checked yet.
- **#22:** the collab browser test (32/32) covers viewer cannot edit, 6-box PIN, reconnect and own-only undo with two browser pages. Still marked Todo because you asked for a test video.
- **#40:** this session runs on Opus, not Sonnet. Batches are small, and each one is committed and pushed.
