# Ideaspace vision

Master plan v1.1, 17 Dec 2026. Shiva owns this document. Every Claude Code run reads it first.

## 0. Domain (read this first)

- The name stays Ideaspace. The official domain is getideaspace.com, bought 17 Dec 2026, auto-renew on, paid until 17 Dec 2029.
- Today the website is still at souldraft.github.io/ideaspace and the app at souldraft.github.io/ideaspace/app. After the switch, the website is at https://getideaspace.com and the app at https://getideaspace.com/app. GitHub sends the old addresses to the new ones by itself.
- The switch takes four steps:
  1. DNS (Shiva, at the registrar's DNS page): delete any old "parking" A or CNAME records for @ and www. Add four A records with host @: 185.199.108.153, 185.199.109.153, 185.199.110.153 and 185.199.111.153. Add a CNAME record for www pointing to souldraft.github.io (no repo name).
  2. Custom domain (Shiva, in GitHub): repo Settings, then Pages, then Custom domain: enter getideaspace.com and Save. GitHub then adds a CNAME file to the repo.
  3. Wait for DNS to spread, up to 24 hours.
  4. HTTPS (Shiva, in GitHub): tick Enforce HTTPS on the same Pages screen once it's offered, which can take up to 24 hours.
- Task for Claude Code, once the repo has a CNAME file that says getideaspace.com: make every internal link and asset path on the website and in the app work at the domain root (https://getideaspace.com/ and https://getideaspace.com/app/), not only under /ideaspace/. Use relative paths, and leave no hard-coded /ideaspace/ path or souldraft.github.io link except links to the GitHub repo itself. Update README and the website's share-image (OG) links. Keep the CNAME file and never delete it. Add a test that fails on any internal /ideaspace/ path, and check the site and app load with the repo served at the root. The 📌 bookmarklet's href stays exactly as it is: if it still points at the old address, write that under "Questions for Shiva" in HANDOFF.md instead of changing it.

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

## 5. Order of work

Now (before the first real users):
1. Compact editing tools: slim card bar, small Style box (Batch 10).
2. The first two minutes: calm welcome, short tour, no see-through screen change, clear start buttons (Batch 15).
3. Slides you can really use: text formatting, arrange tools, layouts and themes (Batch 11).
4. Board power tools: align, distribute, tidy, snap lines, Picture tool (Batch 16).
5. Foundations and consistency: screenshot checks, one type scale, colour roles, spacing, icons, buttons (Batches 12, 13).
6. One way to edit everywhere, tidy menus, shortcut sheet (Batch 17).
7. Phone and tablet, CSS clean-up (Batch 14).
8. The website as a scroll story (Batch 18).
9. Feedback and delight, premium features, final quality gate (old Batches 7, 8, 9).

Next (after first users): live collaboration hardened and hosted, share links, feedback from real users.

Later ideas are kept in Shiva's private notes, not in the repo.

## 5a. Login and payments

GitHub Pages only serves static files: no server, no database. So login and payments need outside services. Phases 2 and 3 are Later: Claude Code does not build them in the current batches.

1. Now: no login. Boards are saved on the user's own device (this already works).
2. Later, when users ask for sync or sharing: add login and cloud saving with Supabase (Google or email sign-in plus a Postgres database; its free tier is enough for early users).
3. Later, when people say they'd pay: a Pro plan. In India, Razorpay (UPI and cards; needs KYC and a business or freelancer setup to receive money). Worldwide, Lemon Squeezy or Paddle (they handle foreign tax and take a bigger cut).

## 6. Design rules

- Look: warm dark walnut board, cream cards, serif headings, sans-serif body. Light theme stays available.
- One accent colour (ember orange) for one job: the main action on a screen. Not for selected states, not for disabled buttons.
- Text sizes: 12, 13, 15, 18, 24 and 32 px only.
- Spacing: 4, 8, 12, 16, 24, 32 and 48 px only.
- Control heights: 28 px compact, 32 px standard, 44 px for touch.
- One line-icon set (lic()). No emoji as interface icons.
- Buttons: primary, secondary, quiet, danger. At most one primary per screen or dialog.
- Contrast: body text 4.5:1, large text and controls 3:1 (WCAG 2.2).
- Tools appear only when needed. Toolbars are slim and never cover other cards. Details go in one side panel that looks the same in every tool.
- Only tokens from app/css/skin.css. No raw colours, sizes or shadows.

## 7. Motion rules

- The app is calm and quick, like Figma, Miro and Heptabase. Most movement is 150 to 250 ms. No parallax, no big scenes, nothing that slows work.
- Timings: 80 ms press, 140 ms hover and small exits, 200 ms menus and new cards, 280 ms panels and screen changes, 420 ms camera glides.
- Curves: arrivals ease out (cubic-bezier(.2,.8,.2,1)), exits ease in (cubic-bezier(.4,0,1,1)), moves ease in and out; a gentle spring for small pop-ins.
- Things grow from what opened them. Screens never show the screen behind them.
- Only transform and opacity animate. Any input cancels a glide.
- The Motion setting and prefers-reduced-motion always win: short fades, no movement.
- Big motion (pinned scenes, parallax, zoom-in demos) is for the website only.

## 8. The website

An Apple-style scroll story at getideaspace.com (moving from souldraft.github.io/ideaspace, see section 0), in the same warm dark look as the app:
hero (the real board tilts flat as you scroll), Collect, Edit, Connect, Present, Private by design, Get it, Donate, Questions.
Every picture and clip is captured from the real app by a committed script. Phones get a simple, calm version. Less motion turns every scene still.

## 9. What "ready for first users" means

- A new person can make a board, connect two cards and present it in under 5 minutes, with no help.
- No open P0 or P1 bugs in docs/TRACKER.md.
- All test suites pass, including the screenshot audit and design check (npm run audit) and npm run perf.
- The website shows the app as it is today and scores 90 or more for mobile performance.
- Works in Chrome, Edge, Firefox and Safari, on a phone and on a laptop.

## 10. What Ideaspace does not do

- No framework and no build step in the app.
- No account needed. Boards stay on the user's own device unless they choose to share.
- No tracking, no ads, no third-party icon or font services.
- Never changes or loses a user's board without undo.
