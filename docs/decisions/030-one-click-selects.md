# 030: One click selects, a double click types (#183), and alignment per part of a note (#181)

## Problem
A click on a card's text put the cursor in it. Delete then deleted letters instead of the card, and a note with headings switched to its raw text. Align moved the whole note, so a heading could not be in the middle on its own.

## Options for the click
- A. One click types (until 2.12.4). Rejected by Shiva on 31 Dec ("single click is only selection, double click is for text").
- B. One click selects, a second click on the selected card types. Rejected: two slow clicks would still end up in the text by accident.
- **C. One click only selects; a double click, a double tap or Enter types (chosen).** "+ Add a task" types on a click once its list is selected, like a button.

Letters typed with a card selected go into that card. Otherwise a click followed by typing would add cards and switch tools (N, T, K …). Z, V, / and ? keep their use. To use the other keys, click empty space first.

## Options for the alignment
- A. Marks in the text. Rejected: they would show while typing and in exports.
- B. A new rich-text editor. Rejected for now: a very large change.
- **C. Keep the text plain and remember the alignment beside it (chosen):** `c.align` for the whole note, `c.la` for what differs (`title`, `sub`, or a line number). It follows its line when text is added above. While you type, all lines of the text have one alignment; the differences show as soon as typing ends, so choosing an alignment for one line ends typing.

## Go back
`git checkout before-2.12.5 -- app` (the version before, 2.12.4). Files: app/js/board.js, extras.js, chrome.js, panels.js, safety.js, app/css/app.css.
