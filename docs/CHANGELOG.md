# Ideaspace changelog (tracker view)

Newest first, plain English, with tracker row numbers (see docs/TRACKER.md). The detailed, user-facing list stays in the root CHANGELOG.md.

## 16 Dec 2026
- **Share links are checked before they open (#9).** Too long (over 200,000 characters) or too big when unpacked (over 5 MB) is refused with the usual “broken or incomplete” message, and the app keeps working; the link must be version 1, with a proper board id, at most 5,000 cards and 10,000 lines. Cards were already cleaned (javascript: addresses, unknown types, `__proto__`). App and file reader share one unpacker, app/js/io/sharecode.js. Go back with tag `before-share-caps`. Checked: unit test sharecode 4/4 (+ migration, 18/18 together; a 50 MB link refused in 0.4 s), browser test share-import 4/4, send 9/9, service-worker list check; and live in the browser pane (50 MB link refused in 0.35 s).
- **Top bar stays the same on every screen (#17).** The tabs no longer move between Board, Map, Outline, Page and Slides. Undo/Redo work in the tools, Present plays the open deck, Share says it is for boards. Decision 002; go back with tag `before-tabbar`. Checked: browser test topbar 7/7 (positions identical at 1300, 1000, 800 and 390 px wide), tools-shell 11/11, controls 19/19, baseline 20/20, slides 17/17, outline 23/23; and by eye in the browser pane. Commit fecdb1c.

## 11 Dec 2026
- **Tracker brought up to date.** Commits filled in for #15 and #16. Rows 43–54 added for earlier work (local collaborate, relay message, card editing, Live indicator) and the paused Batch 4/5 items. Notes added per row, including the cause found for #17.
- **Map centre idea grows (#16)** so its text is never cut; all ideas are sized by real letter widths and wrap at spaces. Checked: browser test map-centre 5/5 (the old code failed 3 of them), map 20/20, map-radial 3/3, slides 17/17.
- **A heading on a slide names the slide (#15)** in the strip as you type, in presenter notes and in Send to Slides; your own slide title still wins. Checked: browser test slide-title 5/5, slides 17/17.
- **Tracker, this changelog and the decision log added (#1, #39, #40).** Decision 001: the Add menu will use design C (not built yet). Tag to go back to: `before-tracker`.
- **Empty hubs explain themselves (#8).** Map, Outline, Page and Slides no longer say an editor “arrives in a later step”; each empty hub has a ＋ New button. Checked: browser test tools-shell 11/11, pagetools 21/21, slides 17/17. Commit 18a1aa5.
- **New Page / New Outline (#14) and empty items (#7).** Enter in a new page's title goes to the body; a new outline opens with the title focused; an empty map, outline, page or deck you leave is removed, and so is a just-added note you leave empty. Checked: browser test empties 9/9, plus page, outline, map, slides, editing, operations suites. Commit 95080a2.
- **Add-link box (#5) and link cards (#6).** The box is empty each time, takes only http/https addresses and says what's wrong; a link without a preview shows its domain and a readable title; ↻ Preview and Rename work. Checked: browser test links 11/11 (internet blocked), note-headings 33/33. Commit 387ee31.
- **Typing never fires tool shortcuts (#4).** A click on a card's text types there, caret where you clicked; no first characters lost. Checked: browser test typing 9/9, editing 14/14. Commit 11679e1.
- **Map Radial (#3).** Ideas are arranged around the centre idea, also after dragging. Checked: browser test map-radial 3/3, map 20/20. Commit 3aa84ea.
- **New cards land in free space (#2).** Never on top of another card; right-click Add places where you clicked. Checked: browser test placement 6/6. Commit a7e78d0.
