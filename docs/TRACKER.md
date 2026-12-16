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
| 11 | Markdown link href: confirm quotes are escaped | Security | P1 | Done | 2.9.2 (sw step2-39) | 97cdaac |
| 12 | Hosted wss:// relay + TURN; PIN is only an admission code, key travels in the link fragment | Security | P0 | Todo |  |  |
| 13 | "Not saved" warning if browser storage fails; prominent backup | Miss | P0 | Done | 2.9.2 (sw step2-37) | 5aa332b |
| 14 | New Page: Enter in title should go to body; New Outline: focus the title | Bug | P1 | Done | 2.9.2 (sw step2-31) | 95080a2 |
| 15 | Slide heading does not set the slide title | Bug | P1 | Done | 2.9.2 (sw step2-33) | 088cff8 |
| 16 | Map centre node clips its text | Bug | P1 | Done | 2.9.2 (sw step2-34) | c32ce3c |
| 17 | Top tab bar changes position between Board and other screens; hub and editors lose Undo/Share/Present | UX | P1 | Done | 2.9.2 (sw step2-35) | fecdb1c |
| 18 | Live banner draws on top of the Collaborate dialog; banner covers top of canvas | Bug | P1 | Done | 2.9.2 (sw step2-40) | 2b28b3e |
| 19 | Remove the "Test version, relay runs on this computer" note once the relay is hosted | UX | P1 | Todo |  |  |
| 20 | Collaborate icon: add a visible "Live" label | UX | P2 | In progress | 2.9.2 (sw step2-40) | 2b28b3e (with #18) |
| 21 | Live collaboration: role dropdown (Viewer/Editor), colours per person, host approval, lock, guest copy, share scope | Idea | P0 | Done (seen working in video) | 2.9.2 | 683cf8c |
| 22 | Verify a Viewer truly cannot edit, PIN entry as 6 boxes, reconnect, own-only undo | Miss | P0 | Todo (needs test video) |  |  |
| 23 | Marquee select and canvas pan; text selection on drag | Bug | P1 | Done | 2.9.2 (sw step2-41) | 60a22a3 |
| 24 | Fit centres content; Draw flyout contrast; Add-menu scrollbar; link text clipping | UX | P2 | Todo |  |  |
| 25 | Present with no frames: friendly screen | UX | P2 | Done | 2.9.2 (sw step2-53) | 53265b2 |
| 26 | Page: "/" menu in lists; "[ ] " on a to-do line leaves literal text | Bug | P1 | Done | 2.9.2 (sw step2-42) | b7c6911 |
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
| 55 | Design tokens: motion, elevation, corners, colour roles, type | UX | P1 | Done | 2.9.2 (sw step2-43) | ea28918 |
| 56 | Motion helper, reduced-motion rework, Motion setting, ?slowmo | UX | P1 | Done | 2.9.2 (sw step2-44) | c931b03 |
| 57 | Quieter top bar: one status pill; Help, GitHub, Chat into the ··· menu | UX | P1 | Done | 2.9.2 (sw step2-45) | 4f0337a |
| 58 | One accent job: orange for Present, active tab, keyboard focus | UX | P1 | Done | 2.9.2 (sw step2-46) | 91f4a46 |
| 59 | Shadow and corner scale applied everywhere; app.css/skin.css duplicates merged | UX | P1 | Done | 2.9.2 (sw step2-47) | 9386b79 |
| 60 | Hover, press and focus states on every control | UX | P1 | Done | 2.9.2 (sw step2-48) | 4589bb6 |
| 61 | Real placeholders, thin warm scrollbars, one floating-island style | UX | P2 | Done | 2.9.2 (sw step2-49) | 6e79c40 |
| 62 | Board cards preview their contents; empty board shows a dashed outline | UX | P1 | Done | 2.9.2 (sw step2-50) | c1dac61 |
| 63 | Rail panels open beside their button and never cover work | UX | P1 | Done | 2.9.2 (sw step2-51) | 39643f2 |
| 64 | Link and image cards: loading shimmer, fade-in, favicon row | UX | P2 | Done | 2.9.2 (sw step2-52) | 7a523d8 |
| 65 | Empty states with a small drawing and one action | UX | P2 | Done | 2.9.2 (sw step2-53) | 53265b2 |
| 66 | Sliding tab highlight and rail tool highlight | UX | P1 | Done | 2.9.2 (sw step2-54) | 6107c8d |
| 67 | Smooth screen change between Board, Map, Outline, Page, Slides | UX | P1 | Done | 2.9.2 (sw step2-55) | 0cbeb5a |
| 68 | Cards enter and leave with motion; undo plays back | UX | P1 | Done | 2.9.2 (sw step2-56) | 380b672 |
| 69 | Menus, popovers, dialogs and toasts grow from their trigger | UX | P1 | Done | 2.9.2 (sw step2-57) | 2093061 |
| 70 | Camera glide for Fit, zoom buttons, search jump, minimap click | UX | P2 | In progress | 2.9.2 (sw step2-59) | 223cf37 |
| 71 | Drag lift and settle; drop target highlight | UX | P2 | Done | 2.9.2 (sw step2-60) | b0d9932 |
| 72 | Connectors draw in; hover target highlight | UX | P2 | Done | 2.9.2 (sw step2-61) | c6c7704 |
| 73 | Opening a board card zooms into it; Back zooms out | UX | P2 | Done | 2.9.2 (sw step2-62) | fc020f4 |
| 74 | Map nodes glide on layout, add, collapse | UX | P2 | Done | 2.9.2 (sw step2-63) | b18c93d |
| 75 | Outline expand, collapse and reorder motion | UX | P2 | Done | 2.9.2 (sw step2-64) | 264b6e1 |
| 76 | Page block insert, "/" menu and drag reorder motion | UX | P2 | Done | 2.9.2 (sw step2-65) | 5ce24db |
| 77 | Present glides between frames; transition picker with preview | UX | P2 | Done | 2.9.2 (sw step2-66) | 155d887 |
| 78 | Save status dot: saving, saved, not saved | UX | P1 | Todo |  |  |
| 79 | Collaborate polish: smooth cursors, avatar stack, join toasts, PIN paste | UX | P2 | Todo |  |  |
| 80 | Button success states and undo toast after delete | UX | P2 | Todo |  |  |
| 81 | Theme switch reveal | Idea | P2 | Todo |  |  |
| 82 | Drop zone for files and links dragged in | Idea | P2 | Todo |  |  |
| 83 | Command palette upgrade | Idea | P2 | Todo |  |  |
| 84 | Shortcut sheet on "?"; fix help text that says Share is Ctrl+K | UX | P2 | Todo |  |  |
| 85 | Focus mode | Idea | P2 | Todo |  |  |
| 86 | Side peek panel | Idea | P2 | Todo |  |  |
| 87 | Recent and pinned boards on Home | Idea | P2 | Todo |  |  |
| 88 | Card colour palette and typography pass | UX | P2 | Todo |  |  |
| 89 | Quality gate: reduced motion, big-board speed, before/after screenshots | Miss | P0 | Todo |  |  |
| 90 | At high zoom with a full middle, a new note from the rail can land out of sight (nearest free spot is off screen) | Bug | P2 | Todo |  |  |

## Notes per row

- **#77:** Board Present (tools.js present()) already glided frame to frame with the 'Move' transition (CSS transition on the canvas, --dur-5, the #70 curve) and had a thin progress bar and the #65 empty screen. Added: the progress bar is a progressbar with aria-valuetext 'Frame n of N'; with reduced motion Move and Push become Dissolve (a fade), and the transition select's title says so. Deck Present (slides.js presentDeck): with reduced motion a slide's Fade, Slide or Zoom plays as a fade instead of a cut. Deck transition picker (deckrail.js openFxMenu): a 112×63 preview where the next slide (ember) arrives over this one, looping every 1.8 s, following the option you point at or focus (fxPreview); with reduced motion the preview fades and a line says every transition plays as a fade. skin.css: .dkfxprev, .dkfxnote. Note: --paper is a gradient, so the preview mixes with --bg.

- **#76:** page.js drawPage() rebuilds the page on each change. pgSeen() reads each block's top before (same page, up to 300 blocks); pgFlip() runs a frame after the redraw and plays moved blocks from their old place (translateY → none, --dur-3, --ease-in-out). A block that was not there before only fades in (opacity, --dur-3), so typing in it never jumps. The '/' block menu already grows from its block through popover() (#69). Not built: the drag-by-handle drop line, because the Page has no block dragging (blocks move with Alt+Shift+↑↓ and the block menu); see decision 004. Reduced motion: no movement or fade.

- **#75:** outline.js drawOutline() rebuilds the list on each change. olSeen() reads each row's top and its text's left before (same outline, up to 300 lines); olFlip() runs a frame after the redraw (once the text fields have grown) and plays moved rows from their old place (translate → none, --dur-3, --ease-in-out; sideways only, as for an indent, in --dur-2). Rows that appear (unfolding, a new line) open from their top edge with clip-path inset and fade in, never moving. Folding with the ▾ button now puts focus back on that line's toggle (the redraw used to drop it). Not built from the spec: the grid-template-rows height animation (the outline is one flat list, so there is no section box to animate) and the drag gap (the Outline has no row dragging); see decision 004.

- **#74:** map.js drawMap() rebuilds the map each time. Before it does, mpSeenBoxes() reads where each idea is on screen now (style left/top plus any running transform, so a redraw during a glide starts from where it is), for the same map only and up to 60 ideas. After the redraw mpGlide() plays each moved idea from its old place (translate → none, --dur-4, --ease-in-out); an idea that was not there before (added, or shown again by unfolding) starts at its parent's centre, scale .6, transparent. While the glide runs, the lines are drawn again each frame from where the ideas are (mpLinesSvg with the same options), and once more at the end. Above 60 ideas, or with reduced motion: no glide. .mpnode had no CSS transition left to move. Test change: map.js waits for the ideas to be still before grabbing one to drag.

- **#73:** board.js route(): when the new board is inside the one you leave (down) or holds it (up), the board card between the two is found from path(). Down: the card's on-screen rectangle is taken before render(), then boardZoom('in') plays #wrap from that rectangle (translate + scale, transform-origin 0 0) to none in --dur-5 (--ease-in-out), fading in over the first 35 %. Up: boardZoom('out') plays the board card on the parent from the work area's size down to its place (translate divided by zoom, since the card sits in the zoomed canvas) while #canvas fades from .35. Reduced motion or a card off screen: #wrap crossfades in --dur-3. No view transition (it sends clicks to the page root while it runs; see decision 004). BOARD_VIEWS keeps each board's scroll when you go into a board inside it, so going up returns to it. renderCrumbs(): when the path grew, the new last crumb and its separator slide in 14 px from the right (--dur-3). A running camera glide is dropped on a board change. Esc as Back was built, then removed (double Esc to clear would leave the board; the editing tests caught it); Back is the breadcrumb or the browser Back (Alt+Left), which runs through route() and plays the same zoom-out.

- **#72:** board.js: addConn() records the new line in NEW_CONNS (id → time made). drawConns() calls drawIn() for it: a <mask> (userSpaceOnUse) holds a copy of the line's path, stroked white 14 px, whose stroke-dashoffset runs from getTotalLength() to 0 in --dur-3 (--ease-out); the arrow heads fade in over the last 40 %. A mask instead of animating the line's own dashes, because default lines are the skin's dotted brass style (stroke-dasharray 1.5 5): animating their dashes would draw them solid and then snap to dots. drawConns() rebuilds all lines often, so the start time is kept and a redraw restarts the animation at the same point (currentTime). At the end the mask is removed. Lines added by undo, templates, imports or a collaborator don't use addConn and appear at once. A selected line gets a .halo path under it (stroke --c-ember, 25 %, 10 px). tools.js startConnect() sets body.connecting; skin.css then gives the card under the pointer (.drop) the --sel-ring outline and shows its four .cnh as small 10 px dots on its sides (not buttons, no pointer events). Reduced motion: no draw-in.

- **#71:** skin.css: .card.dragging and .card.lifted (every selected card moving with it) get transform scale(1.02), the --elev-3 shadow and cursor grabbing; the old 1.2° tilt is replaced by the lift. Frames, shapes and drawings don't scale (2 % of a big frame is a visible jump). Reduced motion: no transform. board.js: on drop, settleCards() plays scale(1.02) → none with --ease-spring (--dur-3); positions stay left/top. frameUnder(c) finds the smallest frame holding the card's centre (the same rule frameMembers uses), markFrame() gives it .fdrop; a board card under the pointer keeps .drop. Both show a 2 px --sel-ring outline and a soft --sel-bg tint (the board tile's old ring and 1.1 scale are off, so there is one ring). pulseDrop() scales the target 1.02 → 1 on drop. Lifted members get pointer-events: none so they are never their own drop target.

- **#70:** board.js glideView(change): runs change() once with queueSync muted to learn the end view (zoom, scroll), puts the old view back, then plays one WAAPI transform on #canvas (translate + scale, --dur-5, --ease-in-out, will-change: transform while it plays) from the old view to the new one; at the end sets the real zoom and scroll once and runs the normal sync. A first version set the real view first and animated back: it stalled 250-470 ms before the glide on a 500-card board (the redraw at the new size), so the spec's order (glide first, change at the end) was used. Wheel, pointerdown or a key stops it where it is (DOMMatrix of the running transform becomes the real zoom and scroll); a press on the zoom controls does not, and glideZoomBy() builds on the target of a running glide, so quick repeated clicks add up. setZoom() drops a running glide (a direct zoom wins). Uses: zoom buttons and the % label, Fit (zoomFit; zoomFitNow is the jump), showRect (search hits, card links, Arrange, new slides, templates and imports), goToCard's 'show this card', the minimap click (its drag stays instant). Reduced motion: jump. Local only (#52). NOT DONE: the spec's 500-card check (no frame over 50 ms during the glide) passed 6 of 9 runs here; each failure was one frame of 83-100 ms (headless Chrome draws without a GPU on this machine). The browser pane can't measure it: any Web Animation, even on a 10 px box, shows ~0.9 s rAF gaps there. Per the batch rule (fails twice: commit what works), this row needs a stronger model or a GPU machine to confirm or trim the cost (idea: hide the dot-grid background during the glide).

- **#58 follow-up (9bd811f):** the overview map's visible-area box was still drawn in #f15a24 on its canvas; now ink (--ink). Accent test checks it in both themes.

- **#69:** motion.js gets growFrom(el, rect) (scale from .96, transform-origin at the trigger, --dur-3 --ease-out) and shrinkOut(el) (--dur-2 --ease-in). popover() (button menus, and right-click menus, whose anchor is a 1px box at the pointer) and the deck popovers grow from their trigger; fadeOnClose() makes pop.remove() fade first, with .closing (no pointer events) while it fades. The three places that ask whether a popover is open now ignore one that is closing. The ··· menu and the Draw panel open with growFrom after they are placed and close with shrinkOut; a click while one fades reopens it at once. Dialogs: a MutationObserver on <body> fades every .modal-bg in (--dur-3) and raises its box 8px (--dur-4). toast(): #toast stays the newest message; a message still showing moves into a .toastcopy stacked 8px above (flip() glides the stack), keeps its working button and leaves when its own time is up (fade and drop 8px); at most three show. Found by the tests: old hint messages stacked over the work area blocked the Map pen, so copies let clicks through except on their button. Tests: toolbars and controls now count a fading popover as closed.

- **#68:** makeCard(), duplicateCards() and group templates call popIn(ids): the ids wait in JUST_ADDED until the next frame, when the cards are drawn; then up to 12 scale from .96 and fade in from their centre (--dur-3, --ease-spring), 13 to 40 only fade, more than 40 (a big paste, a load) do not animate. Deleting (trashCard, trashMany, the Delete key) keeps the old element on the board as a ghost (no data-id, pointer-events none) that shrinks to .96 and fades in --dur-2 with --ease-in, then is removed; lines to those cards fade with them. Undo/redo (history_) note which cards were on screen before and play the entrance for those that came back and the exit for those that went; the toast's Undo plays the entrance too. Reduced motion: fades only (motion.js). Note: the board's first load in a fresh headless browser now sometimes takes longer than 1.5 s; the new tests wait for the data instead of a fixed time.

- **#67:** setTool() now changes tool at once and then calls screenIn() (new in motion.js): the work area (#toolView, or #wrap for the board) fades in from 8px on the side of the tab you moved to, in --dur-4 with --ease-out; opening a document from a hub card does the same. The header and rail are outside that element, so they never move. Changed from the plan: no view transition. Chrome sends every click made during a view transition to the page root, so a click in the first ~0.3 s after switching was lost (the Map, Outline and Page suites caught it). Option A is kept in decision 004 with how to rebuild it. The old screen is replaced at once rather than fading out.

- **#66:** One span.hlpill.tabpill inside #viewSwitch (ember, the active tab's job from #58) and one span.hlpill.railpill inside #tools (--sel-bg with a --sel-ring). A MutationObserver on each container follows the active class (.ttab.on; #tools .tool.active for the pen, else #selectTool.on), plus a ResizeObserver, window resize and fonts.ready; the active tab or tool goes transparent while the pill shows. CSS transition on transform, width and height in --dur-4 --ease-spring (the width exception is recorded in decision 004); the first placement never slides; under reduced motion it jumps. Tests updated: accent allows span.hlpill.tabpill; controls' rail-order check skips the pill.

- **#25:** done with #65: Present on a board with no frames opens a friendly screen (drawing, one sentence, Make a deck / Add a frame, and “Present the whole board instead”).

- **#65:** The tool hubs, an empty board, Present with no frames (#25) and search with no results each show a 120px line drawing (1.5px --muted strokes, one ember accent) that fades and rises 6px (still under reduced motion), one sentence and one action: New map / outline / page / deck; Add your first card; Make a deck (with the Slides tool; Add a frame on boards that still use frames) plus a quiet “Present the whole board instead”; recent boards for search (search already covers every board, so no separate “Search all boards”). The orange .linkbtn is now ink (#58). Tests updated for the new wording and the Present screen: baseline, export, tools-shell. Seen in passing, not changed: the minimap's view rectangle is still orange (#58 follow-up).

- **#64:** While a link preview loads, the card shows a skeleton the size of a typical preview (picture block 1.91 : 1, a title bar if there is no title yet, two description lines) with the app.css shim; still under reduced motion. Link pictures now always take the 1.91 : 1 shape (was natural height up to 240px), so the card keeps its height when the picture arrives. Pictures on link and image cards fade in over --dur-3 once loaded (no movement). The top row is the favicon (16px) and the site name in --fs-s; a failed favicon becomes the site's first letter in a --r-xs square (it used to leave a blank gap). Height check: with a one-line title and a two-line description the card moves by at most 4px; a longer description still grows the card.

- **#63:** Any popover opened from a rail button (today the Canvas panel) sits 8px right of a left rail, lined up with its button and pointing at it, or 8px above a bottom rail (narrow windows), always inside the window (flips up; content scrolls inside if needed). It scales from .96 and fades in from the pointer (--dur-3, --ease-out) and fades out (--dur-2, --ease-in) on Esc (focus back to the button), a click outside or the same button. Re-drawing the panel after a click is instant (no flicker). Canvas panel: 300px wide, 40px tiles, one texture row with a Dark/Light switch (it only changes which row is shown). No scrim for panels; real dialogs' scrim is now ink at 6% (was a dark 55% with blur). controls.js updated to switch rows like a person would.

- **#62:** A board card shows a 2×2 grid of its first four cards (top-to-bottom, then left-to-right) on a soft tint of the board colour, with the emoji as a small badge; an empty board shows a dashed outline and “Empty board”. On purpose different from the prompt: link minis show the site's first letter, not the favicon, and only pictures kept inside Ideaspace are drawn, so previews fetch nothing (the owner's no-new-network rule). Speed: built only for cards in view, cached by board id plus content signature; worst case (96 board cards on screen) cached render +2–7 %, first render about +50 ms. Decision 006 with screenshots.

- **#61:** Placeholders everywhere are italic and use --placeholder, which is now the text's own colour at 60% (about 5:1 on paper and on the dark board), so they read on cards, painted pages and stickies alike; the search box keeps its hidden-until-focused hint. Scrollbars are thin and warm: ink at 20%, 35% while the pointer is over the area, transparent track, light and dark (zero-specificity rules, so the spaces bar still hides its own). The rail, zoom pill, spaces bar and minimap share --raised, --elev-1, a 1px --line border and --r-l corners (pills for zoom and spaces, 40px tall). Also fixed here: the tokens unit test now ignores border-radius:inherit (#59's card layer copies the card's token corner; the unit tests were not run at #59, so this showed up now), and pagetools turns off the optional update check, which is a real request and broke its “nothing fetched” check now and then.

- **#60:** Chrome buttons (top bar, rail, zoom pill, spaces bar, menus, dialogs, panel buttons, tabs) hover to --sel-bg in --dur-2, press to scale(.97) in --dur-1 and spring back on --ease-spring; --hover now equals --sel-bg, so older hover rules match. Keyboard focus shows --focus-ring (box-shadow, :focus-visible only). Cards lift 2px with --elev-2 on mouse hover; never while a card is dragged, typed in or selected (a selected card's bar would drift by 2px). Coloured buttons keep their own hover (Present, primary, trash, the dark card toolbar). Touch screens get no hover lift.

- **#59:** Resting surfaces (cards, rail, zoom pill, spaces bar, minimap, deck thumbnails, map nodes) use --elev-1; menus, popovers, toasts and panels --elev-2; dialogs, the command palette, the side viewer and a card being dragged --elev-3. Menus and popovers have --r-m corners, dialogs --r-l. Cards fade in --elev-2 on hover (mouse only) and when selected through a ::before layer; ::after was already the card's type label (“Note”), so the plan's ::after became ::before. app.css has no raw drop shadows left; the current search hit lost its orange glow (#58 follow-through).

- **#58:** Orange only on Present, the active tab, the keyboard focus ring and the caret (and the logo mark, the brand). Active tools, menu choices and swatches use the quiet tint and ring; selected cards an ink ring with a gap; dialog primary buttons are ink; link titles ink. Live red and danger red kept. Decision 005. controls.js and zoom.js now expect the new look. zoom.js failed once at 300 % (bar gap) and passed 4 times after, with and without the change: a timing flake.

- **#57:** “Browser only” and the Unsorted count are one pill [● save place | inbox count], each part its own button. Nothing is cut at 1000 px (the logo's word hides at 1100 px and below; the mark stays). Below 800 px only the dot and the count show; the words are in the tooltips. How to use, GitHub and Support are only in the ··· menu, on every screen. There was no “?” shortcut to keep (the How to use button only claimed one); #84 adds it. Collaborate has no orange outline unless live. Go back: tag `before-calm-chrome`.

- **#56:** app/js/motion.js (decision 004): motionOK, dur, enter, exit, flip, viewChange, glide (any wheel, press or key stops it). Reduced motion is body[data-motion="reduce"]: movement jumps, loops stop, fades stay at 140 ms or less (before, everything was cut to 0 s). Settings → Motion: Match my device / Reduced / Full. ?slowmo multiplies every duration by 5. Go back: tag `before-motion`.

- **#55:** tokens live at the top of app/css/skin.css (decision 003). Every transition and animation uses a --dur token (long effects have named ones: --dur-flash, --dur-loop-*, --dur-join); corners use --r-xs/s/m/l/pill only; old names (--t, --ease, --shadow, --shadow-hi, --r-card, --r-ctl) still work. Some corners moved 1–4 px; no screen changed by more than 0.03 % of its pixels. Go back: tag `before-foundation`.

- **#26:** “/” in a list or to-do item opens the block menu; the picked block takes the item's place and the list splits around it (numbered lists stay numbered). “[ ] ” or “[x] ” at the start of a to-do line is removed (“[x]” ticks it); in a bulleted or numbered list it turns that item into a to-do. Enter twice already left a list. Go back: tag `before-pagelists`.

- **#23:** box select already existed (blue window left to right = cards wholly inside; green crossing right to left = cards it touches, AutoCAD style, in README) and no page text gets selected; kept as is rather than switching to “touch selects” in both directions. The real gap: Space + drag and middle-drag could not move a small board, because the board ended 400 px past its last card. It now always has a full screen of room past the last card. Go back: tag `before-boxselect`.

- **#18:** the Live chip moved from floating over the board (layer 405, above dialogs at 100) into the top bar right after the logo, reading “Live · 2” (the full sentence is in its tooltip and label). The glow and the status pill now sit below dialogs. When the bar has no room (about 1000 px wide and less), the chip hides and the Collaborate button, already green with a count, carries the words. While live, the “Browser only” pill shrinks to its dot. Go back: tag `before-livechip`.
- **#20:** mostly covered by #18 (a visible “Live · n” in the bar on wide screens). Left: decide whether narrow screens need a word on the button too.
- **#90 (found 16 Dec):** tools/test/polish.js “At 143 %…” fails since #2 (a7e78d0): the nearest free spot can be below the visible area. Choice for the owner: scroll gently to show the new note, or allow it to overlap in the middle. The polish checks were brought up to #2's rule (free space, fully in view); 17/18 pass, this one is the known failure.

- **#55–#89 (added 16 Dec 2026):** the premium look and motion plan, file `ui-motion-prompts-2026-12-16.md`, 9 batches. Start after #18, #23, #26. Batch order: 1 Foundation (#55–56), 2 Calm chrome (#57–61), 3 Cards and panels (#62–65), 4 Core motion (#66–69), 5 Canvas feel (#70–73), 6 Tools motion (#74–77), 7 Feedback (#78–82), 8 Premium features (#83–88), 9 Quality gate (#89). #70 also covers the glide part of #52.

- **#1:** every batch is pushed to `feature/editing-collab`, and `feature/core-model` is moved up to the same commit (fast-forward, nothing lost). Tag `before-tracker` = state before the tracker was added.
- **#2–#8, #14–#16:** each has its own browser test in tools/test (placement, map-radial, typing, links, empties, tools-shell, slide-title, map-centre). Results are listed in docs/CHANGELOG.md.
- **#6:** “fails silently” fixed by a clear message with Try again. Previews still need the internet; with previews off, ↻ Preview says so.
- **#7:** only *just-added* empty notes are removed; an old empty note is never removed. Maps, outlines, pages and decks with no title and no content are removed when you leave them (for good: nothing in them to bring back).
- **#17 (done, decision 002, tag `before-tabbar`):** the header is a 3-column grid (left 1fr, tabs auto, right 1fr). On Map/Outline/Page/Slides, Undo, Redo, Share and Present are hidden, so the right side gets narrower and the tabs move (x = 307 px on Board vs 484 px elsewhere at 1300 px wide; 98 vs 284 at 900 px). Planned fix: give the left and right sides fixed matching widths, or keep those buttons in place (greyed out or working inside the tools), so the tabs never move. That second part also answers “editors lose Undo/Share/Present”.
- **#18:** the Live glow and chip came in #46. Whether the chip covers the Collaborate dialog or the top of the canvas has not been checked yet.
- **#22:** the collab browser test (32/32) covers viewer cannot edit, 6-box PIN, reconnect and own-only undo with two browser pages. Still marked Todo because you asked for a test video.
- **#40:** this session runs on Opus, not Sonnet. Batches are small, and each one is committed and pushed.
