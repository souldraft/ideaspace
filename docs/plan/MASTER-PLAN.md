# Ideaspace master plan

Master plan v1.1, 17 Dec 2026. The rows and their tests, batch by batch. The order is in docs/VISION.md section 5 and in the master prompt: 10, 15, 11, 16, 12, 13, 17, 14, 18, then 7, 8, 9.

Notes on overlaps:
- #88 (Batch 8) now covers card colours only; typography is done in #98.
- #84 (Batch 8, shortcut sheet) builds on #116 (Batch 17): if #116 is Done, #84 only adds search, the one shortcut table in code, and the help panel fix.
- #113 (Picture tool) and #82 (drop zone) share the code that turns a file into a picture card; reuse it.
- Where a batch says "Before you start", "Tag" or "stop at about 94%", the master prompt's Steps 1 to 3 already cover it; follow the batch's own tag name and decision document.

## Batch 10 — Editing chrome (rows #91, #92, #93)

Ideaspace Batch 10, compact editing chrome: rows #91, #92, #93. Branch: feature/editing-collab.

Before you start: read HANDOFF.md, docs/TRACKER.md, docs/architecture.md ("no framework and no build step"), docs/decisions/003-design-tokens.md and 004 (motion). Add rows #91–#104 to docs/TRACKER.md from the list at the end of this prompt if they are not there (Status Todo). Tag the current commit `before-editing-chrome`. Work one row at a time: change, add a test, run it, commit with the row number, update docs/TRACKER.md (Status, Version, Commit), docs/CHANGELOG.md (name the test) and HANDOFF.md. Push to feature/editing-collab and fast-forward feature/core-model after each row. If weekly usage reaches about 94%, finish the row, commit, push, update HANDOFF.md and stop. Write docs/decisions/005-compact-editing-chrome.md (problem, options, chosen, going back). Do not add any npm package or framework.

The owner's words: clicking a card shows a toolbar and a Style panel that take too much board space. The card's own empty box and its placeholders are FINE: do not change the note body, heading, sub-heading or their placeholders.

#91 Slim contextual card toolbar
Today: toolbar(c) in app/js/board.js (~line 746) appends up to 15 items: 6 colour dots, Style, "Move to…" select, Lock, delete, Aa size cycle (tb-text), Align, link ↻ Preview / Rename, "🌳 Arrange…" select, "💾 Template", Send to Slides, backlink chip. skin.css lines ~388–398: buttons 32px with padding 0 10px, dots 20px (below the 24px target), `.ctb button.on` and `.ctb .tbstyle.on` are solid ember.
Change to one row, about 36px tall, grouped with .tsep dividers:
  [colour ▾] | [Aa ▾] [B] [I] [align ▾] | [··· More]
- Buttons 28px tall, 28px min width, padding 0 6px, gap 4px, icons 16px (lic()).
- Colour: one 20px dot showing the current colour inside a 28px button; click opens a small popover with all colours (24px dots, 28px hit area, 4px gap, one or two rows). Keep the per-type colour lists (NOTE_COLORS, INK, FILLS, TILE_COLORS, GROUP_COLORS).
- B and I only where the card type supports them (shape has bold today; add italic only if the card model already stores it, otherwise leave I out and note it in HANDOFF).
- Align: one button showing the current align icon; click opens three align icons.
- ··· More opens a menu (same menu style as elsewhere) with, where they apply: Move to…, Arrange…, Save as template, Send to Slides, Preview again, Rename, Duplicate, Copy link, Lock/Unlock, Layers (Bring to front, Forward, Backward, Send to back), Opacity (a slider row), then a divider and Delete in danger colour last.
- Frame and group bars keep their own main actions (Present, slide number arrows, frame sizes, Ungroup) but the rest goes into ···.
- On state: background var(--sel-bg) with ring var(--sel-ring), never ember.
- Keep the .card.typing behaviour: while typing, only the text controls show.
- Keep every action reachable; keep all title and aria-label texts; every icon button has an aria-label.
Tests (tools/test/chrome.js, new): (1) select a note: the bar has at most 6 top-level controls and its height is 40px or less; (2) every button and colour dot has a clickable box at least 24×24px; (3) ··· menu contains Delete as its last item and Lock, Duplicate, Move to; (4) no element in .ctb has the ember background when on. Existing suites polish, topbar, cards must still pass.

#92 Compact Style popover, only on demand
Today: renderStyle() in app/js/extras.js (~lines 214–245) fills #stylePanel: absolute, left 88px, width 248 then 224, about 700px tall, box-in-box sections, .pbtn.capd min-height 46, uppercase 11px brass labels, header "Style " + card text, Align as ⟸ ≡ ⟹, Font as pencil / A / </> / A (two look-alike A buttons), Opacity orange slider, Layers ⤓ ↓ ↑ ⤒, Actions Duplicate / Copy link / Lock, Delete.
Change it into a popover that opens from the Aa button of #91, anchored to that button (flip below if no room), about 200px wide, closes on Escape, outside click or when the selection changes:
- Header "Text style" (never the card's text), 13px/500, close button 24px.
- Rows with 12px between them, no boxes around rows, labels sentence case 12px muted (Font, Size, Colour, Align).
- Font: segmented control of four 28px buttons, each showing "Aa" in its own font (hand, sans, serif) and "</>" for code; aria-label with the font name.
- Size: one-row segmented control S M L XL.
- Colour: the 9 TEXT_COLORS as 24px dots in one row (28px hit area).
- Align: three real align line icons (left, centre, right) as a segmented control.
- Opacity, Layers, Duplicate, Copy link, Lock and Delete are removed from here (they live in ··· from #91).
- Motion: fade and rise 4px over var(--dur-2) with var(--ease-out); instant when motion is off.
- Under 720px it is a bottom sheet only as tall as its content, with safe-area padding at the bottom.
- Keep a "More options" link at the bottom that opens the old full panel for anything not covered, so nothing is lost; mark it in HANDOFF as a candidate to remove later.
Tests: (1) popover height 220px or less and width 220px or less at 1300px wide; (2) opening it does not move or resize the board (canvas bounding box unchanged); (3) the four font buttons have four different aria-labels and render in different font-family values; (4) Escape and outside click close it; (5) with reduced motion on, it appears with no transform transition.

#93 Same pattern for the other selection bars
Today: the connector bar (`.ctb free`, board.js ~line 401), the multi-select bar, and the item bars in Map, Page and Slides each have their own buttons and sizes.
Use the same slim toolbar: 28px buttons, grouped, one colour button with popover, ··· for the rest, Delete last in danger colour, no ember on-state.
Tests: for connector, multi-select and one Map node: bar height 40px or less, at most 6 top-level controls, targets at least 24px, Delete is inside ··· and last.

Rows to add to docs/TRACKER.md if missing (Type, Priority):
#91 Slim contextual card toolbar (UI, P1)
#92 Compact Style popover on demand (UI, P1)
#93 Same compact bar for connector, multi-select, Map, Page, Slides items (UI, P2)
#94 Slides text toolbar (Feature, P1)
#95 Slides arrange tools: multi-select, align, distribute, guides, group, lock (Feature, P1)
#96 Slides empty deck start, layouts and themes (UI, P2)
#97 Screenshot audit set and design lint (Testing, P1)
#98 Type scale: six text sizes (UI, P1)
#99 Colour roles, contrast fixes and four shadow levels (UI, P1)
#100 Spacing scale and control heights (UI, P2)
#101 One icon set (UI, P2)
#102 Button hierarchy (UI, P2)
#103 Phone and tablet pass (UI, P2)
#104 CSS clean-up: layers, fewer overrides (Engineering, P3)

## Batch 15 — The first two minutes (rows #105–#110)

Found in the live review on 17 Dec 2026 (screenshots of souldraft.github.io/ideaspace and /app at 1366 and 500 wide). Run it straight after Batch 10.

Ideaspace Batch 15, the first two minutes: rows #105, #106, #107, #108, #109, #110. Branch: feature/editing-collab.

Before you start: read HANDOFF.md, docs/TRACKER.md, docs/architecture.md, docs/decisions/004 (motion) and 005 (compact editing chrome). Add rows #105–#118 to docs/TRACKER.md from the list at the end of this prompt if they are not there (Status Todo). Tag the current commit `before-first-minutes`. Work one row at a time: change, add a test, run it, commit with the row number, update docs/TRACKER.md (Status, Version, Commit), docs/CHANGELOG.md (name the test) and HANDOFF.md. Push to feature/editing-collab and fast-forward feature/core-model after each row. If weekly usage reaches about 94%, finish the row, commit, push, update HANDOFF.md and stop. Use only the tokens in app/css/skin.css. Respect the Motion setting and prefers-reduced-motion. Do not add any npm package or framework.

#105 Screen change without see-through (motion bug)
Seen live: right after clicking Map, Outline or Slides, the board's cards show through the new screen at about 25% for a moment (a double exposure).
Cause: toolhost.js screenChange() calls motion.js screenIn() on the whole #toolView, which fades from opacity 0 to 1 over --dur-4 (280ms). #toolView (skin.css ~line 466, z-index 21, background var(--bg)) is see-through while it fades, so the live board under it shows.
Fix: #toolView is fully opaque from the first frame. Animate only its content: wrap the hub or editor root in one inner element and run screenIn on that (opacity 0→1 and translateX 8px→0, --dur-3 200ms, --ease-out). Going back to Board: the canvas content fades in the same way, and #toolView is hidden before the first frame. Reduced motion: no movement, a 120ms fade at most.
Tests (tools/test/motion.js): (1) click Outline, take screenshots at 40ms and 140ms: #toolView computed opacity is 1 both times, and the pixel where a board card was equals the --bg colour within 3 levels per channel; (2) same for Slides and Map; (3) with reduced motion, no transform is applied.

#106 Empty hubs: one start button, and "make it from this board" first
Seen live: Map, Outline, Page and Slides hubs with nothing in them show "New …" twice (header and empty state). The more useful action, "Make a Map/Outline/Page from this board" (extras.js ~line 324, index.html #makeMapBtn etc.), is hidden in the ··· menu.
Change (toolhost.js, TOOL_EMPTY and the hub renderer): when the list is empty, hide the header "New …" button. The empty state shows the drawing, one sentence, then a primary button "Make a map from this board" (calls mapFromBoard(); outlineFromBoard(); pageFromBoard(); for Slides: open Send to Slides for the current board's cards) when the current board has at least one card, and a secondary button "Start an empty map". With no cards on the board, only "Start an empty …" shows, as primary. When the list has items, the header button returns. Keep the ··· menu entries.
Tests: (1) empty Maps hub with the welcome board: exactly one element whose text contains "New map" or "Start an empty map", and one "Make a map from this board" button; (2) clicking it opens a map whose ideas include the welcome note's first line; (3) with one map saved, the header "New map" button shows and the empty state does not.

#107 A calm first run
Seen live: the first dialog (files.js, TAGLINE "One board, two moods.") opens with a storage warning box before anything else, and the top bar says "Browser only". The welcome note is a long paragraph, and the two key gestures (drag the ⊕ handle to connect, frames become slides) are not shown anywhere you can see them happen.
Change: (a) The first dialog leads with what to do: "New board" (primary), "Open a file", "Take the 1-minute tour". The storage note becomes one quiet line at the bottom ("Saved in this browser. Download a backup any time in Settings."), with no warning colour. The strong warning only appears after the user has 20 cards or more and no backup, as the existing backup nag. (b) Rename the "Browser only" chip to "Saved here" with a tooltip that explains. (c) Add a 3-step tour as small coach marks (a popover with an arrow pointing at the real control, 240px wide, Next / Skip, step dots): 1 "Add a note" pointing at the Note tool, 2 "Drag this ⊕ to connect two cards" pointing at the handle of the welcome note, 3 "Turn this board into slides" pointing at Slides. Shown once; "How to use" in ··· starts it again. Motion: each coach mark grows from its arrow (growFrom, --dur-3, --ease-out); the highlighted control gets a soft 2px ring that fades in, no pulsing loop. (d) Shorten the welcome note to three lines.
Tests: (1) fresh storage: the first dialog's first focusable button is "New board", and no element with the warning colour token is inside the dialog; (2) the tour shows 3 steps in order, each pointing at an element that exists and is visible, and Skip closes it and sets a flag so it does not show on reload; (3) "How to use" starts it again.

#108 Disabled buttons look disabled
Seen live: in hubs and empty decks, Present is disabled but still orange-brown, and Share is disabled but looks almost the same as enabled.
Change: one disabled style for every button: text and icon at the muted text token, background transparent or the plain surface, border the subtle border, no accent colour, cursor not-allowed, and a tooltip that says why ("Add a slide to present"). Never apply the accent to a disabled button.
Tests: every button[disabled] in the top bar, hubs and slide editor has no accent colour in background, border or text (compare computed colours with the --c-ember family), and has a title.

#109 To-do text cut off at the card edge
Seen live at 1366 and 500 wide: the "Getting started" to-do card cuts its lines at the right edge ("Drag the 📌 Ideaspace button to r…").
Change: to-do item text wraps onto the next line inside the card (overflow-wrap: anywhere; the textbox grows in height); the card grows to fit, like a note does. Keep the checkbox aligned with the first line.
Tests: in the welcome board, every to-do item's scrollWidth is no more than its clientWidth + 1, and the card's content is not clipped (card scrollHeight no more than clientHeight + 1).

#110 The card bar never covers other cards
Seen live: the selected card's toolbar sits on top of the card above it (the link card's bar covers the last line of the welcome note; a new note's bar covers the to-do card).
Change: place the bar above the card if there is room with no other card under it; else below; else above anyway but with a 4px gap and a solid surface. When the bar would cover another card's text, prefer the side with less overlap. The bar never covers the selected card itself. While the board pans or zooms, the bar moves with the card in the same frame (no lag).
Tests: with two notes 40px apart vertically, select the lower one: the bar's rectangle does not intersect the upper note's text area; select the upper one: the bar does not intersect the lower note; pan by 200px: bar and card move by the same amount within 1px.

Rows to add to docs/TRACKER.md if missing (Type, Priority):
#105 Screen change without see-through (Motion, P1)
#106 Empty hubs: one start button, "make it from this board" first (UX, P1)
#107 Calm first run: welcome, storage note, 3-step tour (UX, P1)
#108 Disabled buttons look disabled (UI, P2)
#109 To-do text cut off at the card edge (Bug, P2)
#110 Card bar never covers other cards (UI, P1)
#111 Board arrange: align, distribute, tidy for selected cards (Feature, P1)
#112 Snap and smart guides when moving cards (Feature, P1)
#113 Picture tool on the board rail (Feature, P2)
#114 One inspector pattern for Board, Map, Page and Slides (UI, P2)
#115 Menu clean-up: one icon style, even hover, aligned labels (UI, P2)
#116 Shortcut sheet instead of long hint lines (UI, P3)
#117 Opening a document grows from its tile (Motion, P3)
#118 Website as a scroll story: real app pictures and clips, pinned scenes, calm fallback (Website, P2)

## Batch 11 — Slides tools (rows #94, #95, #96)

Ideaspace Batch 11, Slides tools: rows #94, #95, #96. Branch: feature/editing-collab.

Before you start: read HANDOFF.md, docs/TRACKER.md, docs/architecture.md and docs/decisions/005-compact-editing-chrome.md. Tag the current commit `before-slides-tools`. Work one row at a time: change, add a test, run it, commit with the row number, update docs/TRACKER.md (Status, Version, Commit), docs/CHANGELOG.md (name the test) and HANDOFF.md. Push to feature/editing-collab and fast-forward feature/core-model after each row. If weekly usage reaches about 94%, finish the row, commit, push, update HANDOFF.md and stop. Keep the slide data backward compatible: old decks must open unchanged; new fields are optional with defaults. Do not add any npm package or framework.

#94 Slide text toolbar
Today: app/js/slides.js sidePanel (~lines 224–266) gives a selected text or heading only a number input "Text size", "Bring to front" and "Remove from slide".
Add a slim toolbar above the selected text item (same look as #91): font (same four as the board), size presets (14, 18, 24, 32, 44, 60) plus the number box, Bold, Italic, Underline, colour (popover), align left/centre/right, bullets, numbering, line spacing (1.0, 1.2, 1.5, 2.0), and ··· for the rest. Store as optional fields on the item. Apply in the editor, in Present and in Export the same way.
Tests: (1) select text, press Bold, Italic, set colour and centre: the item's saved fields and its rendered style match in the editor and in Present; (2) an old deck without these fields opens and looks the same as before (compare computed styles of one item); (3) Ctrl+B and Ctrl+I work while editing text.

#95 Arrange tools
Add: shift-click and drag-box multi-select; an Arrange menu in ···: align left, centre, right, top, middle, bottom; distribute horizontally and vertically (3 or more items); bring forward, send backward, bring to front, send to back; group and ungroup; lock and unlock; duplicate (Ctrl+D, offset 16px); nudge with arrow keys (1px, Shift 10px); smart guides: thin lines in a guide colour token when an edge or centre lines up with another item or the slide centre, snapping within 6px (hold Alt to turn snapping off).
Tests: (1) three items, Distribute horizontally: equal gaps within 1px; (2) align left: same x; (3) drag near the slide centre: item snaps to centre and a guide shows; (4) locked item does not move with drag or arrows; (5) Ctrl+Z undoes each arrange action.

#96 Empty deck start, layouts and themes
Today: deckrail.js deckRail (~lines 55–79) shows every tool disabled with a toast "Add a slide first".
With no slide: hide the tool rail and show an empty state in the middle: a small drawing, one sentence ("A deck is a set of slides. Start with a layout."), and layout thumbnails as buttons: Title, Title and text, Two columns, Picture and text, Blank. Choosing one makes the first slide. Add 3 starter themes (Paper, Walnut, Plain) built only from tokens; the theme is a deck setting.
Tests: (1) new deck: tool rail hidden, five layout buttons visible; (2) click "Title and text": one slide with a heading and a text item, rail visible; (3) switching theme changes slide background and text colours and passes 4.5:1 contrast for body text.

## Batch 16 — Board power tools (rows #111, #112, #113)

Run after Batch 11, because #112 reuses the guide code from #95.

Ideaspace Batch 16, board power tools: rows #111, #112, #113. Branch: feature/editing-collab.

Before you start: read HANDOFF.md, docs/TRACKER.md, docs/architecture.md and the code #95 added for slide guides. Tag the current commit `before-board-power`. Work one row at a time: change, add a test, run it, commit with the row number, update docs/TRACKER.md (Status, Version, Commit), docs/CHANGELOG.md (name the test) and HANDOFF.md. Push to feature/editing-collab and fast-forward feature/core-model after each row. If weekly usage reaches about 94%, finish the row, commit, push, update HANDOFF.md and stop. Every action is one undo step. Do not add any npm package or framework.

#111 Arrange selected cards
Today: the multi-select bar (board.js applyMsel, ~line 857) has Group, Lock, Move to, Send to Slides, Delete, Clear. There is no align or distribute.
Add an Arrange button (icon, in the slim bar from #93) that opens: Align left, centre, right, top, middle, bottom; Distribute horizontally and vertically (3 or more cards); Tidy into a grid (rows of up to 4, 24px gaps, keeps reading order by y then x); Same width. Cards glide to their new places with flip() (--dur-4, --ease-in-out); more than 40 cards jump.
Tests: three cards, Distribute horizontally: equal gaps within 1px; Align top: same y; Tidy: no two cards overlap and gaps are 24px; one Ctrl+Z puts all back.

#112 Snap and smart guides
When dragging a card (or a group) on the board, show thin guide lines (1px, a guide colour token, not the accent) when its left, centre or right edge, or top, middle or bottom edge, lines up with another visible card within 6px (screen pixels, so it works at any zoom), and snap to it. Show the gap number when the gap matches a neighbouring gap. Hold Alt to drag freely. Guides fade out over --dur-2 on drop. Only cards on screen are checked, so 500 cards stay smooth (keep npm run perf passing).
Tests: drag a card to 4px from another's left edge: it snaps (same x) and one vertical guide is visible; with Alt held it does not snap; perf suite still passes.

#113 Picture tool on the board rail
Today the board rail has Canvas, Select, Note, Link, To-do, Draw, Templates, Trash; pictures come in only by paste or drop.
Add Picture (I) after Link: click opens the file picker (images only); the picture lands at the centre of the view, inside the visible area at any zoom, and is selected. Also accept a pasted picture link (an image URL) in the same tool via a small popover with a text box.
Tests: choose a PNG file: a picture card appears inside the visible area and is selected; Undo removes it; the rail button has aria-label "Picture (I)" and the I key picks it.

## Batch 12 — Foundations (rows #97, #98, #99)

Ideaspace Batch 12, screenshots, type and colour: rows #97, #98, #99. Branch: feature/editing-collab.

Before you start: read HANDOFF.md, docs/TRACKER.md, docs/architecture.md and docs/decisions/003-design-tokens.md. Tag the current commit `before-design-foundations`. Work one row at a time: change, add a test, run it, commit with the row number, update docs/TRACKER.md (Status, Version, Commit), docs/CHANGELOG.md (name the test) and HANDOFF.md. Push to feature/editing-collab and fast-forward feature/core-model after each row. If weekly usage reaches about 94%, finish the row, commit, push, update HANDOFF.md and stop. Do not add any npm package or framework to the app (puppeteer-core in tools/ is fine, it is already used).

#97 Screenshot audit set and design lint (do this row first)
Add tools/test/audit-shots.js. It opens the app and saves PNGs to docs/screens/audit/ for every screen and state: board empty and full, a selected note with its toolbar, the Style popover, the ··· menu, connector selected, multi-select, Map, Outline, Page, Slides empty and with a selected text item, Present, command palette, Settings, Share, Collaborate, each empty state, link card loading skeleton. Widths 1300, 1000, 768 and 390; light and dark. Write docs/screens/audit/index.html showing them in a grid with labels.
Add a design lint in the same run (tools/test/design-lint.js) that fails with a list of offenders when:
- text contrast is below 4.5:1 (3:1 for 18px+ or 14px bold) or a focus ring / icon / control border is below 3:1 against what is behind it;
- a clickable element is smaller than 24×24px (44×44 at 390 wide);
- a computed font-size is not in the type scale (after #98);
- the page scrolls sideways at 390 wide.
At first only report (do not fail the build); switch to failing after #98 and #99 land. Add `npm run audit` to package.json scripts.
Tests: the script runs, writes at least 30 PNGs and index.html, and the lint prints a report.

#98 Type scale
Today: 23 different font-size px values in app.css and skin.css (12, 13, 12.5, 13.5, 14, 15, 18, 20, 17, 16, 26, 11, 22, 14.5, 34, 32, 24, 11.5, 8, 42, 38, 28, 10) plus about 20 more inside font shorthands; tokens --fs-s 12, --fs-m 14, --fs-l 18, --fs-xl 32.
Set six tokens with line heights: --fs-xs 12/16, --fs-s 13/18, --fs-m 15/22, --fs-l 18/24, --fs-xl 24/30, --fs-2xl 32/38. Keep old token names as aliases. Replace every interface font size with the nearest token (card text sizes chosen by the user and slide text sizes are user content and stay as they are). Weights: 400 body, 500 buttons and labels, 600 titles. Section labels become sentence case, no letter-spacing.
Tests: design lint finds no interface font size outside the scale; screenshots before/after saved for toolbar, Style popover, Settings.

#99 Colour roles, contrast fixes and four shadow levels
Today: 202 raw hex colours; brass labels #8E6E33 on #FBF7EF = 4.44:1 (fails); ember focus ring on paper = 2.87:1 (fails 3:1); white on ember = 3.37:1; 84 different box-shadow values.
Add colour role tokens in light and dark: --c-bg, --c-surface, --c-text, --c-muted, --c-label (#7F6030 light), --c-accent (#B93A0E light, for focus ring, links and the one main button), --c-accent-text-on (dark ink, never white on ember), --c-danger, --c-sel-bg, --c-sel-ring, --c-guide. Replace raw colours with roles, except the card tints and colour palettes users pick from. Ember (old orange) is used only for: the primary button, focus ring, Present. Replace every box-shadow with --elev-0…3 (0 at rest on the board, 1 selected card and toolbars, 2 popovers and menus, 3 dialogs and sheets).
Tests: design lint has no contrast failures in light or dark; count of raw hex colours in skin.css and app.css outside token definitions and palettes is under 20; count of distinct box-shadow values outside tokens is 0.

## Batch 13 — Consistency (rows #100, #101, #102)

Ideaspace Batch 13, spacing, icons and buttons: rows #100, #101, #102. Branch: feature/editing-collab.

Before you start: read HANDOFF.md, docs/TRACKER.md and docs/decisions/. Tag the current commit `before-consistency`. Work one row at a time: change, add a test, run it, commit with the row number, update docs/TRACKER.md (Status, Version, Commit), docs/CHANGELOG.md (name the test) and HANDOFF.md. Push to feature/editing-collab and fast-forward feature/core-model after each row. If weekly usage reaches about 94%, finish the row, commit, push, update HANDOFF.md and stop. Run `npm run audit` at the end of each row and commit the new screenshots. Do not add any npm package or framework.

#100 Spacing scale and control heights
Today: 118 distinct padding values and 15 gap values (1–20px, including 3, 5, 7, 9).
Tokens --sp-1 4, --sp-2 8, --sp-3 12, --sp-4 16, --sp-5 24, --sp-6 32, --sp-7 48. Control heights --h-compact 28, --h-std 32, --h-touch 44. Replace paddings, gaps and margins in interface CSS with tokens. Menu items 32px tall, 8px side padding, 12px between groups with a hairline divider. Dialog inside padding 24px; dialog widths 400 / 560 / 720.
Tests: a script counts distinct padding and gap values in interface CSS outside tokens: under 15; menu item heights all 32px (44 on touch).

#101 One icon set
Today: emoji (🧠 📄 ☰ ▦ 🌳 💾 👁), text glyphs (↻ ↑ ↓ ⤓ ⤒ ⟸ ⟹ ≡ ◀ ▶ ↗) and lic() line icons are mixed in toolbars, menus, rail and panels.
Use lic() line icons everywhere in the interface: 16px in toolbars and menus, 20px in the rail, 1.5px stroke, currentColor. Add any missing icons to the same set (align left/centre/right, layers, refresh, open-external, arrange, template, eye). Emoji stay only in user content (card icons users pick, text they type).
Tests: scan built DOM of the audit screens: no emoji or arrow glyph characters inside button, menu item or label text (allow-list user content containers); every icon-only button has an aria-label.

#102 Button hierarchy
Today: the primary (.pri) style is used many times per dialog (collab.js 8, panels.js 6, files.js 5).
Four styles: primary (filled accent, at most one per dialog, panel or bar), secondary (light fill or outline), tertiary (text only), danger (red text; filled red only in the final confirm). Go through every dialog and panel and pick one primary.
Tests: for each dialog in the audit set, count visible .pri buttons: 1 or 0; danger buttons are last in their group.

## Batch 17 — One system (rows #114, #115, #116, #117)

Run after Batch 13, because #115 uses the icon set from #101.

Ideaspace Batch 17, one system: rows #114, #115, #116, #117. Branch: feature/editing-collab.

Before you start: read HANDOFF.md, docs/TRACKER.md and docs/decisions/ 003, 004, 005. Tag the current commit `before-one-system`. Work one row at a time: change, add a test, run it, commit with the row number, update docs/TRACKER.md (Status, Version, Commit), docs/CHANGELOG.md (name the test) and HANDOFF.md. Push to feature/editing-collab and fast-forward feature/core-model after each row. If weekly usage reaches about 94%, finish the row, commit, push, update HANDOFF.md and stop. Write docs/decisions/006-one-inspector.md. Do not add any npm package or framework.

#114 One inspector pattern
Today there are three ways to edit a selected thing: on the board a floating bar plus a Style popover; in Map a full right panel (Central idea: Text, Note, Colour, Shape, lines, Send to Slides, Delete); in Slides a right panel with only Text size, Bring to front and Remove.
Make it one pattern in all four tools: (1) the slim floating bar for quick actions (from #91/#93/#94); (2) one right-side inspector, 280px wide, same header ("Selected idea", "Selected item", "Selected card"), same section order (Content, Look, Arrange, Links, Danger), same row heights and label style; closable, and on the board closed by default. Map keeps its fields, moved into that order.
Tests: open the inspector in Board, Map and Slides: same width within 2px, same header font size, sections in the same order, Delete last.

#115 Menu clean-up
Seen live in the ··· menu: emoji (🧠 ☰ 📄 #️⃣ 🗺 📈 ⬇) mixed with line icons, labels starting at different x positions, the GitHub row turning pure black on hover, and "Make an Outline from this board" wrapping to two lines.
Change: every menu item uses a 16px lic() icon in a 20px icon column, label starts at the same x, one hover style (the surface-hover token), menu min-width so no label wraps, group labels in sentence case.
Tests: in every menu, all labels share the same left x within 1px; no item contains an emoji character; hovered item background equals the hover token for every item.

#116 Shortcut sheet instead of long hint lines
Seen live: the Map editor shows a long line of small hints under the title ("1 idea · Tab new idea · Enter next to it · F2 …").
Change: keep the count ("1 idea") and one short hint for the next step only ("Tab adds an idea"). Add a "Keyboard shortcuts" sheet (press ? or from ···) listing every shortcut by tool, in a two-column table.
Tests: the Map header hint is under 40 characters; pressing ? opens the sheet and Escape closes it.

#117 Opening a document grows from its tile
When a map, outline, page or deck is opened from its hub, the tile grows into the editor (a container transform: the tile's rectangle animates to the editor area, --dur-4, --ease-in-out, content fades in during the last 60%); back ("← All maps") shrinks it back to its tile. Reduced motion: a 120ms fade. Clicks during the animation are not lost (do not use a view transition, see decision 004).
Tests: open a map from its tile: the animated element starts within 2px of the tile's rectangle; a click 100ms after opening reaches the editor; with reduced motion no transform is used.

## Batch 14 — Devices and clean-up (rows #103, #104)

Ideaspace Batch 14, phone, tablet and CSS clean-up: rows #103, #104. Branch: feature/editing-collab.

Before you start: read HANDOFF.md, docs/TRACKER.md and docs/decisions/. Tag the current commit `before-devices`. Work one row at a time: change, add a test, run it, commit with the row number, update docs/TRACKER.md (Status, Version, Commit), docs/CHANGELOG.md (name the test) and HANDOFF.md. Push to feature/editing-collab and fast-forward feature/core-model after each row. If weekly usage reaches about 94%, finish the row, commit, push, update HANDOFF.md and stop. Do not add any npm package or framework.

#103 Phone and tablet pass
Today: breakpoints 720, 800, 1100/1099 and hover:none. The Style panel becomes a 45% bottom sheet under 720px.
At 390 and 768 wide: all touch targets 44px (dots get a 44px hit area with 24px visible dot); toolbars stay one row and scroll sideways inside themselves if needed, never off screen; Style and ··· open as bottom sheets only as tall as their content (max 60%), with env(safe-area-inset-bottom) padding; no sideways page scroll; long-press opens ··· on a card.
Tests: design lint at 390 and 768 has no target-size or overflow failures; bottom sheet height equals its content (within 8px) up to 60% of the screen.

#104 CSS clean-up
Today: 88 `!important` and 380 `html:root body` overrides, because skin.css was layered on top of app.css.
Put the CSS into @layer order (reset, tokens, base, components, skin, utilities) so overrides no longer need extra specificity. Remove `html:root body` and `!important` where the layer order now does the job. Do not change how anything looks: compare the full audit screenshot set before and after; any pixel difference over 0.5% on a screen must be explained or fixed.
Tests: screenshot comparison passes; count of `!important` under 20 and `html:root body` under 40; all existing suites pass.

## Batch 18 — Website as a scroll story (row #118)

Shiva chose this on 17 Dec 2026: the website becomes an Apple-style scroll story. Big motion (pinned scenes, parallax, zoom-in demos) is for the **website only**. The app stays calm and quick (150 to 250 ms), like Figma, Miro and Heptabase.

When to run: it needs the screenshot tool from #97 (Batch 12), and it looks best once Batches 10 and 15 have tidied the toolbars, because the site shows the real app. Run it after Batch 12 if you want the new site for your first users sooner. Otherwise run it last in the order. It is a bigger build, so give it a fresh Claude Code chat.

Ideaspace Batch 18, the website as a scroll story: row #118. Branch: feature/editing-collab.

Before you start: read HANDOFF.md, docs/TRACKER.md, docs/architecture.md, docs/decisions/004 (motion), the website file index.html at the repo root (its inline <style> and <script>), privacy.html, and the screenshot tool from #97. Tag the current commit `before-website-story`. Work in small commits that all carry #118: after each part, run the tests, commit, update docs/TRACKER.md (Status, Version, Commit), docs/CHANGELOG.md (name the test) and HANDOFF.md. Push to feature/editing-collab and fast-forward feature/core-model after each commit. If weekly usage reaches about 94%, finish the part you are on, commit, push, update HANDOFF.md and stop. Write docs/decisions/007-website-scroll-story.md (problem, options, chosen, going back): the website gets big scroll motion; the app keeps its calm motion (150 to 250 ms) and gets none of this.

Hard rules:
- No framework, no npm package, no build step for the site. Plain HTML, CSS and a small script (under 8 KB, not minified by a tool). puppeteer-core in tools/ is fine for capturing pictures and tests, as it is already used.
- Do not change the donate section's wording, amounts, checkbox or how it works. You may move it as one block and give it the new colours.
- Keep the 📌 Ideaspace bookmarklet link's href exactly as it is now (it is dragged to bookmarks bars; changing it breaks it).
- Keep every existing link target: app/, privacy.html, the blog post, GitHub, releases, the extension zip, the Windows zip and .exe, "All releases & SHA-256".
- Real pictures only: every picture and clip on the site is captured from the running app by a committed script. No mock-ups, no drawn fake screens.
- Demo content is generic (for example "Trip to Goa", "Study plan", "Product launch"). No real client, company or project names, and nothing from anyone's own boards.
- Only transform and opacity animate. No scroll event handler that reads layout on every frame.

Part 1. Capture real pictures and clips: tools/site-shots.js
- Start the app from app/ (as the #97 tool does) with a fixed demo board loaded from tools/site-demo/board.json (commit this file; generic content only). Both themes where useful; the dark walnut theme is the main one.
- Capture at 2x pixel ratio: the board (hero), a card selected with the slim toolbar and Style popover open, a web page being saved into a board, the same board as a Map, a deck in Slides with a styled text item, and Present full screen.
- Clips: for "save a page", "make a map from this board" and "send cards to Slides", record 4 to 8 second clips. If ffmpeg is on the machine, record frames with puppeteer screenshots at 30 fps and join them into MP4 (H.264) and WebM, muted, no audio track, each under 1.5 MB, 1280 wide (and a 720 wide copy for phones). If ffmpeg is not there, save 4 to 6 still frames per demo instead, use crossfades in Part 3, and write in HANDOFF.md how to make the clips later.
- Save pictures as WebP (and AVIF if the encoder is available) with a JPEG or PNG fallback, into site/media/. Write site/media/manifest.json with each file's width, height and what it shows (used for alt text).
- npm script: `npm run site:shots`.

Part 2. Shared look: brand/site.css
- Copy the app's design tokens (fonts, colours, radius, shadows, motion timings and curves) from the :root block of app/css/skin.css into brand/tokens.css. Add a test that reads both files and fails if any shared token value differs, so they never drift.
- Move the website's inline <style> into brand/site.css built on those tokens. Dark warm walnut page with cream cards and serif headings, as in the app. Body text passes 4.5:1 contrast, large text 3:1.
- Feature icons become the app's line icons (inline SVG, the same lic() shapes), no emoji in headings or the feature list.

Part 3. The scroll story (index.html + brand/site.js)
Sections, top to bottom:
1. Hero, "Collect. Connect. Present." with one sentence, a primary button "Open Ideaspace — it's free" (to app/) and a quieter "Download for Windows". The real board picture sits below, tilted back (rotateX about 14deg, scale .92). As you scroll the first screen, it tilts flat and grows to full size, then pins briefly. The hero picture is the page's main image: preload it, give it width and height, and never animate its opacity from 0 (it must show at once).
2. Collect: pinned scene. The "save a page" clip (or stills) plays while the text beside it changes in three short steps: "Click 📌 on any website", "Pick a board", "It lands as a card with its picture".
3. Edit, calm and small: the camera zooms into one card (scale 1 to about 1.6, centred on the card) and the slim toolbar appears. Text: "Tools appear only when you need them."
4. Connect: the board picture cross-fades into the same board as a Map (the "make a map" clip). Text: "One board. Make it a mind map in one click."
5. Present: cards fly into a slide (the "send to Slides" clip), then zoom out to Present full screen. Text: "Your board becomes slides."
6. Private by design: three short facts in a row, no motion: "No account", "Stays on your device", "Free and open source".
7. Get it: Open in the browser (primary), the 📌 bookmarklet with its drag tip, the extension and Windows as two cards whose step lists are inside <details> sections (closed by default).
8. Donate (unchanged content), Questions (unchanged), footer (unchanged links).

How the motion works:
- Pinned scenes: a tall section (about 220vh on desktop) with a position: sticky stage of 100vh inside. Progress through the section drives the scene.
- Where the browser supports CSS scroll-driven animations (@supports (animation-timeline: view())), use animation-timeline: view() or a named scroll timeline with animation-range, linear easing for scrubbed parts.
- Elsewhere (Safari and older browsers), brand/site.js uses one IntersectionObserver per section with a few thresholds, plus one requestAnimationFrame loop that runs only while a pinned section is on screen. It reads that section's getBoundingClientRect() once per frame and writes one CSS custom property, --p (0 to 1), on it. CSS turns --p into transforms. Nothing else listens to scroll.
- Parallax: at most one background layer per section, moving at most 40px over the whole section. Never parallax text.
- Clips: muted, playsinline, loop, preload="none", with a poster (the first frame). Play when at least half is on screen, pause when it leaves. Do not scrub video time with scroll (it stutters on phones).
- Reveal for normal blocks: fade in and rise 16px over 500ms with the app's arrival curve (cubic-bezier(.2,.8,.2,1)), once.
- Phones (under 720px wide) and touch screens: no pinning and no zoom scenes. Each scene becomes a normal block: text, then the picture or clip, with the simple reveal. Pictures load the 720-wide copies.
- Less motion: when prefers-reduced-motion is set, or when the page's own "Less motion" switch in the footer is on (saved in localStorage under the same key the app uses for its Motion setting, if there is one; check motion.js), every scene is static: pictures in their final position, no parallax, no reveals, clips show their poster with a play button and never autoplay.

Part 4. Performance and accessibility
- Lazy-load every picture and clip below the first screen (loading="lazy", preload="none").
- Total first load on a phone under 1.2 MB; whole page under 6 MB with all clips.
- No layout shift: every picture and video has width and height (or aspect-ratio). Cumulative layout shift under 0.05 while scrolling the whole page.
- Keep 60 frames per second while scrolling on a mid-range phone: only transform and opacity animate, will-change only on the element moving now.
- One h1, headings in order, alt text from manifest.json, all buttons and links reachable by keyboard with a visible focus ring (the app's focus token), skip link to main content.
- Update the <meta> description and Open Graph image (a new 1200×630 picture captured from the app).

Tests (tools/test/site.js, run with the other suites; name each in CHANGELOG):
1. No <img>, <source> or poster on index.html points to the old docs/screenshot-*.png files.
2. The bookmarklet link's href is byte-for-byte the same as at the `before-website-story` tag.
3. The donate section's text and its checkbox are unchanged (compare innerText and the checkbox's label with the tag).
4. Every link target from the old page still exists on the new page.
5. At 1366 wide with motion on: scrolling through section 3 changes the zoomed card's computed transform, and the sticky stage stays at top 0 while pinned.
6. With prefers-reduced-motion: reduce emulated: after scrolling to the bottom, no element has a running animation, no clip is playing, and every scene element's transform is none.
7. At 390 wide: no sideways scroll (document scrollWidth equals clientWidth), no element with position sticky inside the scenes, and the 720-wide pictures are the ones loaded.
8. Every video is muted, has playsinline and a poster, and is paused when scrolled off screen.
9. Layout shift under 0.05 while scrolling top to bottom (PerformanceObserver for layout-shift).
10. brand/tokens.css values match app/css/skin.css (the drift test from Part 2).
11. If Lighthouse is available, mobile performance 90 or more and accessibility 95 or more; if not, say so in HANDOFF.md and record the numbers you measured instead.
12. tools/site-shots.js runs from a clean checkout and writes manifest.json with every file listed.
The app's own suites (polish, topbar, cards, chrome, motion, perf) must still pass, because nothing in app/ changes.

Keep docs/screenshot-*.png files: README.md still uses them. Update README.md's pictures to the new ones only if that is a one-line change each; otherwise note it in HANDOFF.md.

Row to set in docs/TRACKER.md: #118 Website as a scroll story: real app pictures and clips, pinned scenes, calm fallback (Website, P2).

## Batch 7 — Feedback and delight (rows #78–#82)

Ideaspace Batch 7, feedback and delight: rows #78, #79, #80, #81, #82. Branch: feature/editing-collab.

Same rules as before (read HANDOFF.md and docs/TRACKER.md; tag `before-delight`; one row at a time with a browser test; commit with the row number; update TRACKER, CHANGELOG, HANDOFF; push and fast-forward feature/core-model; stop at about 94% after committing and pushing). Use motion.js.

#78 Save status dot (ties #33 and #13)
The dot in the #57 status pill shows: saving = soft pulse (opacity only, stops after 2 seconds even if saving continues; steady under reduced motion); saved = green-grey dot, and the tooltip says "Saved · 12:41"; not saved = red dot, matching #13's banner. The last backup time shows in the save popover.

#79 Collaborate polish (app/js/collab.js, .co-cursor around line 428)
- Remote cursors move smoothly: interpolate between received positions over about 80ms instead of jumping.
- A cursor's name tag fades out after 3 seconds without movement and comes back when it moves.
- Avatars of people in the session stack in the top bar next to Collaborate (max 3 plus "+2"), each ringed in its person's colour.
- Join and leave show a short toast ("Asha joined as Viewer").
- PIN boxes (#22): typing a digit moves to the next box, Backspace moves back, pasting a whole 6-digit PIN fills all boxes; a correct PIN shows a tick before the board opens; a wrong one shakes (existing coShake; outline only under reduced motion).

#80 Button success states and undo
- Copy link, Export and Save to file: the button's label changes to "Copied ✓" / "Exported ✓" / "Saved ✓" for 1.5 seconds with a crossfade, then back.
- Deleting cards shows a toast "3 cards deleted · Undo" for 6 seconds; Undo restores them (with #68's entrance).

#81 Theme switch reveal
Switching Light ↔ Dark (Settings and the Canvas panel's App theme row) uses viewChange(): the new theme spreads as a circle from the button that was clicked (clip-path circle on ::view-transition-new(root)) in --dur-5. Reduced motion: a plain crossfade in --dur-3.

#82 Drop zone for things dragged in
Dragging files, images, links or text from outside the app over the board shows a full-board drop zone: a dashed ember border inset 12px and "Drop to add" in the middle, fading in --dur-2. Dropping creates the right cards at the drop point (images as image cards, URLs as link cards with #64's skeleton, text as notes), each with #68's entrance. Leaving the window hides the zone.

When done, run npm run test:browser and list results in HANDOFF.md. Next 3 rows: #83, #84, #85.

### Tests for Batch 7

- **#78:** make storage throw (as in #13's test): the dot turns red; let it work again: the dot is the saved colour and the tooltip has a time.
- **#79:** in the two-page collab test, a remote cursor moved 300px arrives through in-between positions (sample 3 frames); pasting "123456" into the first PIN box fills all six.
- **#80:** after Copy link, the button reads "Copied ✓" and is back to its label after 2 seconds; deleting 3 cards then pressing Undo in the toast brings all 3 back.
- **#82:** a simulated drop of a PNG file and a URL creates one image card and one link card at the drop point.

## Batch 8 — Premium features (rows #83–#88)

Ideaspace Batch 8, premium features: rows #83, #84, #85, #86, #87, #88. Branch: feature/editing-collab.

Same rules as before (read HANDOFF.md and docs/TRACKER.md; tag `before-premium`; one row at a time with a browser test; commit with the row number; update TRACKER, CHANGELOG, HANDOFF; push and fast-forward feature/core-model; stop at about 94% after committing and pushing). These are new features: write a short decision note for each in docs/decisions/ before building it. Keep #4's rule: no single-key shortcut fires while typing in a field.

#83 Command palette upgrade (openPalette in app/js/extras.js, Ctrl+K)
Fuzzy search over commands, boards, maps, outlines, pages, decks and card text in one list, grouped (Commands, Go to, Cards). Recent picks at the top when the box is empty. Each command shows its shortcut on the right. Arrow keys, Enter, Esc. Opens with #69's motion, results update without flicker (keep the list element, change its rows).

#84 Shortcut sheet and help fix
"?" (when not typing) opens a sheet of every shortcut grouped by screen (Board, Map, Outline, Page, Slides, Present), searchable. Build it from one shortcut table in code so it can't go out of date. Fix the help panel text in app/js/panels.js line 114 that says Share is Ctrl+K: Ctrl+K opens the command palette (line 391).

#85 Focus mode
Ctrl+. (and a ··· menu item) hides the top bar, rail, spaces bar, minimap and zoom pill with a fade (--dur-4); only the work area and a small "Exit focus" pill at the top centre remain (it fades to 30% after 2 seconds, back on hover). Esc or Ctrl+. exits. Works on all five tools.

#86 Side peek
Shift+click a card or board card (or "Open in side peek" in its right-click menu) opens it in a panel on the right (40% wide, resizable 320–720px) without leaving the current board: notes and links editable, boards shown as a small scrollable canvas with an "Open" button. It slides in from the right (--dur-4) and pushes the work area narrower instead of covering it. Esc closes it.

#87 Recent and pinned boards on Home
The hub/home lists "Recent" (last 8 opened boards, maps, outlines, pages, decks, with #62-style previews and "opened 2h ago") and "Pinned" (pin from the right-click menu or the palette). Stored locally with the other settings.

#88 Card colours and typography pass
- The card colour menu uses the 8 warm tints from #55 (checked for 4.5:1 text contrast in light and dark) instead of today's set; old cards keep their colour and show it as "Custom".
- Titles everywhere use Instrument Serif at --fs-l or --fs-xl; body text Inter --fs-m; counts and the zoom label tabular numbers; line-height 1.45 for notes. Check every screen with skin-shots.js.

When done, run npm run test:browser and list results in HANDOFF.md. Next row: #89.

### Tests for Batch 8

- **#83:** typing "brd ins" finds the board named "Inspiration"; with the box empty, the last 3 picks are listed first.
- **#84:** "?" opens the sheet; typing "?" inside a note does not; the help panel no longer says Share is Ctrl+K.
- **#85:** Ctrl+. hides the top bar and rail (not visible) and Esc brings them back; card editing still works in focus mode.
- **#86:** Shift+click a note opens the side peek; editing the note there changes the card on the board; the board area's width shrinks rather than being covered.
- **#87:** after opening 3 boards, Home lists them most recent first; pinning one keeps it after a reload.

## Batch 9 — Quality gate (row #89)

Ideaspace Batch 9, quality gate before launch: row #89. Branch: feature/editing-collab.

Same rules as before (read HANDOFF.md and docs/TRACKER.md; tag `before-quality-gate`; commit with the row number; update TRACKER, CHANGELOG, HANDOFF; push and fast-forward feature/core-model; stop at about 94% after committing and pushing). Change no design here: only measure, fix bugs found, and report.

#89 Quality gate
1. tools/test/motion.js: with reduced motion emulated (page.emulateMediaFeatures prefers-reduced-motion: reduce), walk every screen and open every menu, panel, dialog, toast, Present and the board zoom-in; assert no running animation changes transform or position, and fades are 140ms or less. Repeat with Settings → Motion → Full.
2. Speed: npm run perf on a 200- and a 500-card board: first render, re-render, drag 2 seconds, Fit glide, open a board card. Record numbers in docs/CHANGELOG.md; flag any frame over 50ms and any result more than 10% slower than before Batch 1 (tag `before-foundation`).
3. Screenshots: skin-shots.js for all five screens, light and dark, at 1300 and 390 px, saved to docs/screens/after/; the same from tag `before-foundation` to docs/screens/before/. List them side by side in docs/screens/README.md.
4. Run npm test (unit, service worker list, all browser suites). Fix failures one at a time, each with its own commit.
5. HANDOFF.md: a short "Ready for launch?" list: what passed, what failed, what was skipped.

### Tests for Batch 9

- motion.js passes in both Motion modes.
- perf numbers are written in docs/CHANGELOG.md and none is more than 10% slower than `before-foundation`, or the slow one is named in HANDOFF.md.
- npm test passes in full.

## All rows in this plan (Type, Priority)
#91 Slim contextual card toolbar (UI, P1)
#92 Compact Style popover on demand (UI, P1)
#93 Same compact bar for connector, multi-select, Map, Page, Slides items (UI, P2)
#94 Slides text toolbar (Feature, P1)
#95 Slides arrange tools: multi-select, align, distribute, guides, group, lock (Feature, P1)
#96 Slides empty deck start, layouts and themes (UI, P2)
#97 Screenshot audit set and design lint (Testing, P1)
#98 Type scale: six text sizes (UI, P1)
#99 Colour roles, contrast fixes and four shadow levels (UI, P1)
#100 Spacing scale and control heights (UI, P2)
#101 One icon set (UI, P2)
#102 Button hierarchy (UI, P2)
#103 Phone and tablet pass (UI, P2)
#104 CSS clean-up: layers, fewer overrides (Engineering, P3)
#105 Screen change without see-through (Motion, P1)
#106 Empty hubs: one start button, "make it from this board" first (UX, P1)
#107 Calm first run: welcome, storage note, 3-step tour (UX, P1)
#108 Disabled buttons look disabled (UI, P2)
#109 To-do text cut off at the card edge (Bug, P2)
#110 Card bar never covers other cards (UI, P1)
#111 Board arrange: align, distribute, tidy for selected cards (Feature, P1)
#112 Snap and smart guides when moving cards (Feature, P1)
#113 Picture tool on the board rail (Feature, P2)
#114 One inspector pattern for Board, Map, Page and Slides (UI, P2)
#115 Menu clean-up: one icon style, even hover, aligned labels (UI, P2)
#116 Shortcut sheet instead of long hint lines (UI, P3)
#117 Opening a document grows from its tile (Motion, P3)
#118 Website as a scroll story: real app pictures and clips, pinned scenes, calm fallback (Website, P2)
Rows #78 to #89 are already in docs/TRACKER.md.
