# Ideaspace vision

Master plan v1.2, 18 Dec 2026. Shiva owns this document. Every Claude Code run reads it first.

What changed from v1.1: a safe domain move that protects existing boards (section 0), one rule for orange (6, 6a), a toolbar for each tool (4a, 6b), a canvas background picker (6c), top-bar buttons and a live-collaboration design (5b), a storage policy (5c), a plan for the first users (5d), phased login and payments (5a), a motion and smoothness pass (7), extra "ready for first users" checks (9), and a list of open decisions (11). New or changed text is marked "(v1.2)".

## 0. Domain (read this first)

- The name stays Ideaspace. The official domain is getideaspace.com, bought 17 Dec 2026, auto-renew on, paid until 17 Dec 2029.
- Today the website is still at souldraft.github.io/ideaspace and the app at souldraft.github.io/ideaspace/app. After the switch, the website is at https://getideaspace.com and the app at https://getideaspace.com/app. GitHub sends the old addresses to the new ones by itself.

### 0a. Protect existing boards before switching (v1.2)

Boards are stored in the browser (IndexedDB), and browser storage belongs to one web address. At getideaspace.com the app starts empty, even though the old boards are still in the browser under souldraft.github.io. Once the custom domain is set, GitHub redirects the old address, so nobody can reach the old storage any more. So the backup must happen BEFORE step 2 below.

Claude Code task, shipped and live at the old address before Shiva does step 2:
1. A banner in the app: "We are moving to getideaspace.com. Download a backup of all your boards first." with a Download backup button that exports all boards, including their pictures, as one .ideaspace.json file.
2. At the new address, an Import backup button on the empty start screen, with the text "Moving from the old address? Import your backup here."
3. A test that exports a board with a picture, clears storage, imports the file, and checks the board and picture are identical.
4. The service worker: bump its cache version for the move, and make sure it never keeps serving old /ideaspace/ files after the move.
5. Shiva downloads his own backup first, and checks it opens at the new address, before telling anyone.

### 0b. The switch (four steps)

1. DNS (Shiva, at the registrar's DNS page): delete any old "parking" A or CNAME records for @ and www. Add four A records with host @: 185.199.108.153, 185.199.109.153, 185.199.110.153 and 185.199.111.153. Add a CNAME record for www pointing to souldraft.github.io (no repo name).
2. Custom domain (Shiva, in GitHub): repo Settings, then Pages, then Custom domain: enter getideaspace.com and Save. GitHub then adds a CNAME file to the repo. Only do this after 0a is live. (v1.2) Also verify the domain in GitHub account settings under Pages, "Verified domains", so nobody else can claim it.
3. Wait for DNS to spread, up to 24 hours.
4. HTTPS (Shiva, in GitHub): tick Enforce HTTPS on the same Pages screen once it's offered, which can take up to 24 hours.

### 0c. Task for Claude Code after the switch

Once the repo has a CNAME file that says getideaspace.com: make every internal link and asset path on the website and in the app work at the domain root (https://getideaspace.com/ and https://getideaspace.com/app/), not only under /ideaspace/. Use relative paths, and leave no hard-coded /ideaspace/ path or souldraft.github.io link except links to the GitHub repo itself. Update README and the website's share-image (OG) links. Keep the CNAME file and never delete it. Add a test that fails on any internal /ideaspace/ path, and check the site and app load with the repo served at the root. The bookmarklet's href stays exactly as it is: if it still points at the old address, write that under "Questions for Shiva" in HANDOFF.md instead of changing it.

## 1. What Ideaspace is

A free, calm place to collect what you find, connect it into ideas, and present it, all in one app in the browser.

Tagline in the app: "One board, two moods." Website headline: "Collect. Connect. Present."

## 2. Who it is for first

- Students and self-learners who research a topic, often with a friend on another laptop. This includes engineering, AEC and BIM learners.
- People who today jump between Miro, Notion, XMind, Excalidraw and Milanote for one piece of work.
- Later, a wider group: bloggers, writers, curious learners, daily notes and to-dos.

## 3. The one main job

Take a topic from "I found some things" to "I can explain it", without switching apps:

1. Collect: save web pages, notes, pictures and to-dos onto a board.
2. Connect: link cards, or turn the board into a mind map.
3. Shape: write it up as an outline or a page.
4. Present: turn it into slides and present.

If a feature doesn't help one of these four steps, it waits.

## 4. The five tools and how they connect

- Board: collect cards (links, notes, to-dos, pictures, drawings), group them, connect them.
- Map: mind maps and flows.
- Outline: drafts, schedules, to-dos and notes as indented lines.
- Page: one-column documents (portfolio, notes, SOPs, web pages).
- Slides: decks built from cards, maps, outlines and pages.

Each tool keeps its own documents. They are connected one to one: "Make a Map from this board", "Send to Slides", and links that update. A tool is never an empty dead end: when it has nothing yet, it offers to make something from the current board.

(v1.2) How the connections behave:
- Slides items are references with a stored snapshot. Statuses: Up to date, Source changed, Source missing (the last copy is kept). Buttons: Update from source (manual only, never automatic), Detach, Freeze deck.
- Each tool has a read-only "render as static" function, used by Slides, export and previews.
- Page is built in two steps: block-based first, free-form layout later.
- Slides export to PDF and HTML first; .pptx later.
- A SOP is a Page template with version, owner and review-date fields.

### 4a. Toolbars for each tool (v1.2)

Every tool has its own tools. All use the same left rail: 56 px wide, rounded, walnut surface, the active tool on --surface-raised (see section 6a), a divider before Trash, and the keyboard shortcut in every tooltip. Disabled tools stay visible and explain why.

- Board: Canvas background (above Select, see 6c), Select, Note, Link, To-do, Draw, Templates, divider, Trash.
- Map: Select, Node (rectangle, rounded, diamond for decisions, circle, start/end), Connector (straight, curved, elbow), Branch (add a child to the selected node), Group box, Label, Pen, Layout (auto-arrange), Flow / Mind-map switch, Canvas background, Trash.
- Outline: no canvas rail. A top toolbar: heading levels, bullet, numbered, to-do checkbox, date, tag, indent and outdent, move up and down, collapse all, filter (done, open, tag), Trash. Tab indents, Shift+Tab outdents, Ctrl+Enter toggles done.
- Page: left rail: Select, Text, Heading, Picture, Table, Shape, Line, Divider, Embed (Speckle, link), Pen, Sticky, Columns, Page background, Trash. A text bar appears when text is selected (font, size, bold, italic, underline, colour, align, list, link). A right panel holds page size, margins, guides and the SOP fields. In step 1 (block-based), Shape, Pen and free placement stay disabled with the tooltip "Coming in layout mode".
- Slides: left rail: Select, Heading, Text, Picture, Shape (rectangle, circle, line, arrow), Pen, Highlighter, Eraser, Sticky, Sources panel, Slide background, divider, Trash. Top strip: New slide, Duplicate, Layout, Transition, Freeze deck, Export, Present.

Shared rules for all toolbars: Trash is always last. Every drawn object is a real object (selectable, movable, resizable, deletable), never a flat image. Undo and redo go through the operation log. Keyboard shortcuts: V select, T text, P pen, H highlighter, R rectangle, O circle, L line, E eraser.

## 5. Order of work

First, finish what is already running, in this order: colour roles and shadows (#99), then spacing (#100) and CSS clean-up (#104), the inspector and menu clean-up (#114, #115), documents growing out of their tile (#117), the phone and tablet pass (#103), then the final check (#89). Nothing merges to main while a test suite is red. (v1.2)

Now (before the first real users):
1. Domain move with board backup (section 0). (v1.2)
2. Compact editing tools: slim card bar, small Style box (Batch 10).
3. The first two minutes: calm welcome, short tour, no see-through screen change, clear start buttons (Batch 15).
4. Foundations and consistency before more features: screenshot checks, one type scale, colour roles, spacing, icons, buttons (Batches 12, 13). (v1.2: moved earlier, so new features are not restyled afterwards.)
5. A toolbar for every tool (section 4a). (v1.2)
6. Slides you can really use: text formatting, arrange tools, layouts and themes (Batch 11).
7. Board power tools: align, distribute, tidy, snap lines, Picture tool (Batch 16).
8. One way to edit everywhere, tidy menus, shortcut sheet (Batch 17).
9. Motion and smoothness pass (section 7). (v1.2)
10. The website as a scroll story (Batch 18).
11. Feedback and delight, premium features, final quality gate (old Batches 7, 8, 9).

Next (after first users, see 5d): login and cloud saving, then share links and live collaboration (5a, 5b).

Later ideas are kept in Shiva's private notes, not in the repo.

## 5a. Login and payments (phased) (v1.2)

GitHub Pages only serves static files: no server, no database. So login and payments need outside services. Phases 2 to 4 are Later: Claude Code does not build them in the current batches. Each phase starts only when the one before it has shown people want it.

- Phase 0, now: finish the batches in section 5.
- Phase 1, first 20 users, no login: share with real people (5d). Add a donation link (UPI or Buy Me a Coffee), which needs no code. Move on when at least 5 users come back a second time without being asked.
- Phase 2, login and cloud saving, with Supabase: Google or email sign-in, and boards in Postgres tables.
  - Login is optional. "No account needed" keeps working, and local boards stay local.
  - A "Move my local boards to my account" button.
  - Row Level Security on every table, with a test that proves user A cannot read user B's data.
  - The public "anon" key may be in the app. The secret "service" key is never in the app, the repo, a backup or a log.
  - Sign-up asks for an email address and nothing else. Reset and verification emails use our own SMTP sender, because the built-in sender is rate-limited on the free plan (check the current limit).
  - Supabase's free plan was reported at 50,000 monthly active users for sign-in (check the current pricing page before Phase 2). Storage and database size limits are per project, not per user, and run out much sooner.
- Phase 3, sharing and live collaboration (5b).
- Phase 4, Pro plan and payments:
  - Pro sells what costs money to run: cloud storage, more collaborators, version history. The free local version stays complete.
  - In India, Razorpay (UPI and cards; needs KYC and a business or freelancer setup). Worldwide, Lemon Squeezy or Paddle (they handle foreign tax and take a bigger cut). Check current fees first.
  - The provider's hosted checkout takes the payment. A Supabase Edge Function receives the webhook, verifies its signature, and sets the user's plan. The browser never decides who is Pro.
  - Before charging anyone: a privacy page, terms, and a refund rule.
- Spend limits: set a monthly spend cap and a deadline for each phase before starting it. Shiva's time is the scarcest resource: one fixed weekly slot for Ideaspace.

## 5b. Live collaboration design (Phase 3) (v1.2)

Free, up to 5 people, no accounts needed.

- Host: Collaborate button in the top bar, then "Start session for this board". The app shows an 8-character code (alphabet ABCDEFGHJKMNPQRSTUVWXYZ23456789, shown as XXXX-XXXX) and a 4-digit PIN, each with a copy button.
- The host sees "<name> wants to join: Allow / Deny". Nobody joins without approval. Sessions end when the host ends them, or after 4 hours. Only the shared board is visible.
- Joiner: Collaborate, Join, enter code and PIN and a display name. After the session ends, "Save a copy" keeps the board.
- Live cursors with names; edits merge with Yjs on top of the operation log and undo.
- Technology: WebRTC peer to peer (Yjs over WebRTC). The PIN derives an encryption key (PBKDF2, then AES-GCM), so the signalling server never sees board content. The PIN is never sent to a server.
- Signalling: a tiny Cloudflare Worker (free tier) in tools/signaling/, or Supabase Realtime if Phase 2 is already live. It relays handshakes only, stores and logs nothing, allows 10 join attempts a minute per code, and blocks a code after 5 wrong PINs.
- Some networks block direct connections (roughly 1 in 10). A relay (TURN) is configured by an environment variable. If it is not set, the app says "Connection blocked by network. Try another network." and does not hide this.
- The code is generated with crypto.getRandomValues, never Math.random. The app works fully offline without collaboration.
- Before coding: a short design note with the threat model, what the server can and cannot see, and the free-tier limits. Wait for Shiva's "go".

## 5c. Storage policy (v1.2)

- Local first. Boards, pictures and everything else are stored on the user's own device by default. This costs nothing and is private.
- Pictures: shrink on import (maximum width about 1600 px, WebP or JPEG, about 1 MB). Videos are never stored: use a link, as the Add menu does. A local video file, if ever allowed, stays on the device with a size warning.
- Cloud (Phase 2) is opt-in and small. It holds the text and structure of boards. Pictures sync only up to a per-user cap (for example 50 MB free), with a visible "12 MB of 50 MB used". More space is a Pro feature.
- Missing files: if a picture is not on this device, the card shows "Picture is on your other device" instead of a blank box.
- Backups: the backup file bundles pictures. The app shows a gentle "Download a backup?" reminder every few weeks. The status chip shows "Browser only" until the user saves to a file, then shows the file name.

## 5d. The first 20 users (v1.2)

- Who: classmates, BIM and AEC learners, friends who research together. People Shiva can talk to directly.
- How: show the 5-minute board, connect two cards, present. Share the link in the communities Shiva already belongs to.
- Learn: ask each person "what stopped you?" and write the answers in docs/TRACKER.md. No analytics or tracking is added to find out.
- Success: at least 5 of 20 return a second time on their own.

## 6. Design rules

- Look: warm dark walnut board, cream cards, serif headings, sans-serif body. Light theme stays available.
- One accent colour (ember orange) for one job: the main action on a screen. Not for selected states, not for disabled buttons. (v1.2: this includes the active tool and the active tab; see 6a. The live app and older design screens used orange for these, and they must be changed to match.)
- Text sizes: 12, 13, 15, 18, 24 and 32 px only. (Nothing smaller than 12.)
- Spacing: 4, 8, 12, 16, 24, 32 and 48 px only.
- Control heights: 28 px compact, 32 px standard, 44 px for touch.
- One line-icon set (lic()). No emoji as interface icons.
- Buttons: primary, secondary, quiet, danger. At most one primary per screen or dialog.
- Contrast: body text 4.5:1, large text and controls 3:1 (WCAG 2.2).
- Tools appear only when needed. Toolbars are slim and never cover other cards. Details go in one side panel that looks the same in every tool.
- Only tokens from app/css/skin.css. No raw colours, sizes or shadows.
- (v1.2) Floating controls (card bar, handles, "+", style popover) keep a constant pixel size but follow their card exactly on every zoom, pan and drag frame. Below 40% zoom they hide. Menus and popovers open inside the screen (flip, scroll inside) and never get clipped.
- (v1.2) The Style panel never opens by itself. It opens from the palette button as a small popover next to the card. While typing in a note, only a minimal text bar shows.
- (v1.2) Top bar: How to use, GitHub (square dark button, icon only), Support and Collaborate are separate buttons outside the three-dots menu. On narrow screens the first three move into the menu; Collaborate stays visible.
- (v1.2) "Save to a file" never dead-ends. It asks what to save: this board, a space (with its boards ticked), or everything, then opens the file picker.
- (v1.2) Browser spellcheck underlines are off for cards by default, with a Settings toggle.

## 6a. The Walnut theme (coffee and black)

This is the look of the app today, and it is the default theme. Its name is Walnut. The values below were read from a screenshot of the live board on 17 Dec 2026, so they are close but may be a step off because of anti-aliasing. Where app/css/skin.css already holds a value within a few steps of these, keep the skin.css value.

Colour roles (one token per role, in app/css/skin.css):
- --canvas: #1A1715, near-black coffee. The board's base.
- --canvas-glow: #2D1D17, a soft warm radial glow in the middle of the board, fading to --canvas at the edges.
- --surface: #2A231C, dark walnut. Top bar, left tool rail, zoom bar, minimap, menus and the side panel.
- --surface-sunken: #211B16. Pills and inputs that sit inside a surface (Saved here, search box).
- --surface-raised: #484239. The active tool, hover and pressed states on dark.
- --hairline: #433C34. Dividers and 1 px borders on dark.
- --card: #FAF7F0 at the top to #F2EDE2 at the bottom, a very slight cream gradient.
- --card-label: #8E6E33, warm brown. Small capitals like NOTE. (v1.2: against the cream card this is only about 4.4:1 by a rough calculation, just under the 4.5:1 needed for small text. The audit must measure it. If it is under 4.5:1, use a darker brown.)
- --ink-on-dark: #F3ECDF, cream. Text and icons on dark surfaces.
- --ink-on-card: near-black coffee, the same family as --canvas. Text on cards.
- --accent: #F15A24, ember orange. The one main action on a screen (Present).
- --ok: #7E9C86, sage green. The saved dot and other good states.

Rules for Walnut:
- Orange is for the one main action only. A selected tab (Board, Map, Outline, Page, Slides) or selected tool uses --surface-raised with cream text, never orange.
- No pure black (#000) and no pure white (#FFF) anywhere. Black is always coffee-black, white is always cream.
- Shadows are warm (brown-black at low opacity), never grey.
- The light theme keeps the same roles and the same orange, with cream surfaces and coffee-black text.
- Every colour in the app comes from these tokens. A new tool, dialog or card type adds no new colour.

## 6b. Brand and logo (v1.2)

Logo: the "spark card", an ember rounded square with a coffee-black dot and stem. Titles use Instrument Serif and the interface uses Inter, both self-hosted. No third-party font or icon services.

## 6c. Canvas background picker (v1.2)

A button above Select in the Board rail opens a "Canvas" popover:
1. Colour: ten round swatches and a Custom hex input. Dark set: Ink #14110F, Walnut #2A231C, Midnight #10151C, Forest #0F1A16, Plum #1A1220. Light set: Paper #F7F1E5, Cream #EFE6D4, Sand #E6DAC3, Sage #E3E8DC, Sky #E1E8EE. The set follows the board's theme. The selected swatch gets an orange ring (this is a selection marker on a swatch, the one permitted use).
2. Texture: Dots, Grid, Lines, Plain, Paper, Grain, each previewed in the chosen colour.
3. Buttons: Use for all boards, Reset board. App theme: Dark or Light.
Rules: texture marks are derived from the background colour (a darker tint on light, a lighter tint on dark), never hard-coded greys. The pair {colour, texture} is saved per board; "Use for all boards" sets the workspace default. A custom colour that is too light or dark for the theme shows a small "low contrast" hint but is still allowed. Pure CSS, no image files. Map, Page and Slides use the same picker for their own backgrounds.

## 7. Motion rules

- The app is calm and quick, like Figma, Miro and Heptabase. Most movement is 150 to 250 ms. No parallax, no big scenes, nothing that slows work.
- Timings: 80 ms press, 140 ms hover and small exits, 200 ms menus and new cards, 280 ms panels and screen changes, 420 ms camera glides.
- Curves: arrivals ease out (cubic-bezier(.2,.8,.2,1)), exits ease in (cubic-bezier(.4,0,1,1)), moves ease in and out; a gentle spring for small pop-ins.
- Things grow from what opened them. Screens never show the screen behind them.
- Only transform and opacity animate. Any input cancels a glide.
- The Motion setting and prefers-reduced-motion always win: short fades, no movement.
- Big motion (pinned scenes, parallax, zoom-in demos) is for the website only.

### 7a. Smoothness pass (v1.2)

Run in three loops: measure first (frames per second while zooming a 100-card board, dragging, switching tools, opening menus), then fix, then measure again.
- Wheel zoom eases around the cursor (about 140 ms) instead of stepping. Fit-to-view glides 420 ms.
- Level of detail: below 40% zoom, cards draw as simple blocks, with no shadows or blur.
- Popovers and menus scale from 0.96 and fade in over 200 ms from their trigger; exits take 140 ms.
- New cards fade and scale in over 200 ms. Picking a card up lifts it in 80 ms; dropping it settles.
- Selection outline and handles fade in over 140 ms. Every control has hover, pressed and keyboard focus states.
- Tool and tab switches cross-fade 280 ms with the top bar fixed.
- The delete toast slides up and shows an 8-second Undo countdown.
- Text looks identical while editing and when not editing (no capitals-then-normal change).
- Target 60 frames a second; anything under 55 on the 100-card board is listed with its cause. A test fails if any animation uses a property other than transform or opacity.

## 8. The website

An Apple-style scroll story at getideaspace.com (moving from souldraft.github.io/ideaspace, see section 0), in the same warm dark look as the app:
hero (the real board tilts flat as you scroll), Collect, Edit, Connect, Present, Private by design, Get it, Donate, Questions.
Every picture and clip is captured from the real app by a committed script. Phones get a simple, calm version. Less motion turns every scene still.
(v1.2) A short privacy page says what is stored and where, in plain words, and links to it from the footer.

## 9. What "ready for first users" means

- A new person can make a board, connect two cards and present it in under 5 minutes, with no help.
- No open P0 or P1 bugs in docs/TRACKER.md.
- All test suites pass, including the screenshot audit and design check (npm run audit) and npm run perf. (v1.2: this includes the export, zoom and savefile suites.)
- The website shows the app as it is today and scores 90 or more for mobile performance.
- Works in Chrome, Edge, Firefox and Safari, on a phone and on a laptop. Where a browser lacks a feature (for example saving to a file in Safari and Firefox), the app offers Download instead and says why.
- (v1.2) The backup and import round trip works, including pictures, and the domain move (section 0a) has been tested with Shiva's own boards.
- (v1.2) The privacy page is live.

## 10. What Ideaspace does not do

- No framework and no build step in the app.
- No account needed. Boards stay on the user's own device unless they choose to share.
- No tracking, no ads, no third-party icon or font services.
- Never changes or loses a user's board without undo.
- (v1.2) Never puts an API key, a Supabase service key or a payment secret in the app, the repo, a backup, a share link or a log.
- (v1.2) Never stores video files, and never uploads pictures to the cloud without the user's opt-in.

## 11. Open decisions for Shiva (v1.2)

1. Orange rule: this document says selected tabs and tools are not orange. The live app and older design screens use orange for them. Confirm, then Claude Code and the design screens follow.
2. Name check: "Ideaspace" is a common phrase. Search other products and trademarks before spending on branding. This has not been checked.
3. Signalling server: Cloudflare Worker (free, you manage it) or Supabase Realtime (one service, only once Phase 2 exists).
4. Spend cap per month, and the weekly slot for Ideaspace.
5. Which communities to share with for the first 20 users.
6. Current numbers to verify on the vendors' own pricing pages before Phases 2 and 4: Supabase free limits (users, database size, file storage, email), Razorpay, Lemon Squeezy and Paddle fees.
