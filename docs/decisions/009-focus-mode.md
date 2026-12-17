# 009 — Focus mode (#85)

## Problem (plain English)

Sometimes you just want to write or think on the board without the bars and buttons around it. Ideaspace had no
way to hide them.

## Options considered

- **A. Fade the bars out where they are (opacity over --dur-4, then out of reach), leaving the work area exactly
  where it was. Only a small "Exit focus" pill stays at the top centre.** Nothing moves or reflows, so your place
  on the board stays put, and coming back is just as calm. *Chosen.*
- **B. Hide the bars and let the work area grow into the space they leave.** You get a little more room, but the
  board jumps sideways and up by the bars' size on the way in and out, which feels like the opposite of calm.
  *Not chosen.*
- **C. Use the browser's full screen (Fullscreen API).** Hides the browser's own bars too, but the browser
  shows its own banner, Esc then leaves full screen rather than our mode, and it doesn't work inside the
  Windows app's window the same way. *Not chosen;* F11 still does this for anyone who wants it.

## Chosen option and why

A. Ctrl+. (or ··· → Focus mode, or the command palette) fades out the top bar, the tool rails, the spaces bar,
the minimap, the zoom pill and the bottom bar on every screen (Board, Map, Outline, Page, Slides). Hidden bars
can't be clicked or reached with Tab. The "Exit focus" pill fades to 30% after 2 seconds and comes back on hover
or keyboard focus. Esc (when you're not typing and no menu is open) or Ctrl+. brings everything back. With
reduced motion it's a short fade. Shortcuts keep working, and Ctrl+K still opens the palette.

## How to go back

- Tag `before-premium`. Files touched: app/js/focus.js (new), app/index.html, app/sw.js, app/js/extras.js,
  app/js/shortcuts.js, app/css/skin.css, tools/test/focus-mode.js. Remove app/js/focus.js and its lines in
  index.html and sw.js, then `git checkout before-premium -- app/js/extras.js app/css/skin.css`.

## Screenshots

None saved; the browser test checks the behaviour.
