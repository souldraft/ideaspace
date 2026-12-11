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
| 9 | Share import is not validated (fields, javascript: URLs, size cap, decompression cap) | Security | P0 | Todo |  |  |
| 10 | Open and View buttons skip the safeUrl check | Security | P0 | Todo |  |  |
| 11 | Markdown link href: confirm quotes are escaped | Security | P1 | Todo |  |  |
| 12 | Hosted wss:// relay + TURN; PIN is only an admission code, key travels in the link fragment | Security | P0 | Todo |  |  |
| 13 | "Not saved" warning if browser storage fails; prominent backup | Miss | P0 | Todo |  |  |
| 14 | New Page: Enter in title should go to body; New Outline: focus the title | Bug | P1 | Done | 2.9.2 (sw step2-31) | 95080a2 |
| 15 | Slide heading does not set the slide title | Bug | P1 | Done | 2.9.2 (sw step2-33) | 088cff8 |
| 16 | Map centre node clips its text | Bug | P1 | Done | 2.9.2 (sw step2-34) | see changelog |
| 17 | Top tab bar changes position between Board and other screens; hub and editors lose Undo/Share/Present | UX | P1 | Todo |  |  |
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
