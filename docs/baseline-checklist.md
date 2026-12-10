# Baseline checklist

Run after every slice. ✅ = checked automatically (`cd tools && npm test` with the app served on port 8765,
plus `python desktop\Ideaspace.py --selftest`); the rest is checked by hand.

## Boards and spaces
- ✅ Make, rename, nest and open boards; go back with the crumbs
- ✅ Spaces as tabs; ✅ Unsorted inbox
- Move cards between boards; trash and restore; empty trash
- Templates and My templates

## Cards
- ✅ Notes (6 colours, Markdown, heading, sub-heading); ✅ links with a preview; ✅ to-do lists; ✅ images (drop, paste, file)
- Shapes, text tool, pen, frames (slides) and groups
- Lock, duplicate, resize, layers, opacity, font, size, align, text colour
- ✅ ＋ menu: heading, sub-heading, paste, note, link, image, video, to-do, board

## Lines and mind maps
- ✅ Connect, label, bend, style; Tab / ＋ handle adds a child idea; ✅ auto-arrange

## Moving around
- ✅ Pan, zoom, fit; minimap; Space-drag; box select; group move; drop onto a board; drag grip

## Views
- ✅ Make a Page from this board (the Page view was removed after step 2); ✅ slides panel and Present (transitions); ✅ tags filter; ✅ search and Find (Ctrl+F); command palette (Ctrl+K)

## History and data
- ✅ Undo / redo; ✅ hourly history with restore
- ✅ Full backup export and import; ✅ share link make and receive
- ✅ Word, web page, Markdown, text; PNG and SVG pictures (check the styles are there)
- ✅ Board files, file-backed boards, start screen, backup reminder (`save-location.js`)

## App
- ✅ Works offline (service worker; `check-sw.mjs`)
- Dark mode and canvas themes; Save to Ideaspace popup (`?save`) and the browser extension
- ✅ Windows app: page, scripts and styles served, boards saved (self-test); app window and tray icon by hand
- Update check, support link, tip window
