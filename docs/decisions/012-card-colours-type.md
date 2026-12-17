# 012: Card colours and type (#88)

## Problem (plain English)

Notes had 6 colours and board cards 6 more, from two different sets. Some board colours were bright blues and greens
that don't sit with the warm paper look, and the colour dots had no names. Text sizes on cards had drifted away
from the four type sizes.

## Options considered

Colours:

- **A. One set of 8 warm tints (#55's --tint-1 … --tint-8) for notes and board cards, each with a name.** *Chosen.*
  - Notes keep their stored colour names: white, yellow, pink, purple, blue and green now show as Paper, Honey,
    Rose, Lilac, Mist and Sage.
  - Two new names are added: apricot and olive.
  - So old notes move to the new tints, with no data change, and exports, slides and maps that read the colour keep
    working.
  - A board card whose colour isn't one of the 8 keeps it, and its menu shows a "Custom" dot for it.
- **B. Rewrite every card's stored colour to the nearest tint.** It changes your data for a look; it would be
  undone by an older copy syncing back. *Not chosen.*
- **C. Keep two sets and only add names.** It doesn't fix the mismatch. *Not chosen.*

Type:

- **D. Titles in Instrument Serif at --fs-l (cards) and --fs-xl (screen titles); body in Inter at --fs-m; numbers in
  counts and the zoom label in tabular figures; notes at line-height 1.45.** *Chosen (the spec).*

## Contrast

Card text is ink #14110F on every tint in both themes (cards stay paper-coloured in dark mode). The lowest pair is
ink on Mist #D8E4EE. A unit test checks all 8 are at least 4.5:1.

## How to go back

- Tag `before-premium`.
- Files touched:
  - app/js/core.js (CARD_TINTS, NOTE_COLORS values; new boards get a tint);
  - app/js/board.js (the colour dots);
  - app/css/skin.css (type rules);
  - tests/unit/tints.test.mjs, tools/test/card-colours.js.
- The old values were NOTE_COLORS = {white:'#F7F1E5', yellow:'#F7E7B4', green:'#DDEAD2', blue:'#D6E6E8',
  pink:'#F5DCD3', purple:'#E6DDEE'}, and TILE_COLORS (10 colours, the first 6 in the menu).

## Screenshots

tools/test/skin-shots.js, run after the change (every screen, light and dark).
