# 014 — One inspector pattern (#114)

## Problem (plain English)

There were three different ways to change a selected thing. On the board: a floating bar plus a Style popover. In
Map: a full right-hand panel (text, note, colour, shape, lines, Send to Slides, Delete). In Slides: a right-hand panel
with only Text size, Bring to front and Remove. Each looked and was ordered differently, so what you learned in one
tool did not help in the next.

## Options considered

- **A. One shared right-side inspector, same everywhere (chosen).** One helper (`inspector()` in tools.js) builds a
  280px panel with a header naming what is selected ("Selected card", "Selected idea", "Selected item"), a ✕ (and
  Esc) to close it, and sections in one fixed order: Content, Look, Arrange, Links, Danger. The slim floating bars
  from #91/#93/#94/#95 stay as the quick path.
- **B. Floating bars only, no panel anywhere.** Rejected: Map's text, note and line labels need real text boxes, and
  slide items need their source (Update / Detach / Open) — too much for a bar.
- **C. Keep each tool's own panel but restyle them alike.** Rejected: they would drift apart again; one helper keeps
  width, header, order and row heights the same by construction.
- **D. Inspector open by default on the board too.** Rejected: the board is a canvas; a fixed 280px panel would cover
  cards. On the board it starts closed and opens from the Style popover's eye button ("Details").

## Chosen option and why

A. Same pattern in Board, Map and Slides:

- Map keeps all its fields, moved into the order: Content (Text, Note), Look (Colour, Shape), Links (lines from this
  idea, Join to…, Send to Slides, the "In N decks" chip), Danger (Delete).
- Slides: Content (the source and its Update / Detach / Open buttons), Look (Text size and the rail's extras),
  Arrange (Bring to front), Danger (Remove from slide). With no item selected, "This slide": Content (title, speaker
  notes), Arrange (Earlier, Later), Danger (Delete slide).
- Board: Content (a preview of the card's words), Look (Text style…, Opacity), Arrange (Back, Front, Duplicate,
  Lock), Links (Copy link, In N decks), Danger (Delete).
- Closed, Map and Slides show a small "Details" button where the panel was. The board's inspector floats on the
  right under the top bar (a bottom sheet under 720px wide).
- The old panel classes (`.mpside`, `.dkside`) stay on the inspector so existing code and tests still find it; the
  small line under the header (`.mhead`, e.g. "Central idea", "Made here") is kept.
- Map's picked-object and pen panels (`mpPickSide`, `mpPenSide`) and the Slides rail panels are tool panels, not
  "selected thing" panels, and are unchanged.

## How to go back

- Tag `before-one-system` (or the commit before the #114 merge): `git checkout before-one-system -- app/js/map.js app/js/slides.js app/js/extras.js app/js/tools.js`
  and remove the `/* #114 */` block at the end of `app/css/skin.css`.
- Files touched: app/js/tools.js (inspector, inspectorTab, INSP_ORDER, INSP_CLOSED), app/js/map.js (mpSide),
  app/js/slides.js (sidePanel), app/js/extras.js (renderInsp, openInspector, the Style popover's eye button),
  app/css/skin.css (#114 block), tools/test/inspector.js.

## Screenshots

None committed for this row; `npm run audit` shows the Map and Slides states with the inspector.
