# 007 — Command palette upgrade (#83)

## Problem (plain English)

Ctrl+K opens a list of commands and boards, but it only finds things when every word you type appears exactly
(typing "brd ins" finds nothing). It can't reach maps, outlines, pages, decks or what you wrote on cards. It
forgets what you picked last time, shows few shortcuts, and redraws the whole list on every key and mouse move,
which can flicker.

## Options considered

- **A. One list, scored with a small fuzzy match, in three groups (Commands, Go to, Cards); recent picks on top
  when the box is empty.** Each word you type must match one word of an item: the start of it scores highest,
  inside it next, letters in order (b‑r‑d in "board") lowest. Groups keep their order so the list doesn't jump
  between kinds; inside a group the best match comes first. *Chosen.*
- **B. A full fuzzy library (Fuse.js or similar).** Better ranking on long texts, but a new dependency (the
  rules say ask first) and more than a few hundred items never need. *Not chosen.*
- **C. One flat list ranked purely by score, no groups.** The best hit is always first, but commands, boards and
  card text mix and the list changes shape on every key. *Not chosen; the spec asks for groups.*
- **D. Separate tabs (Commands / Go to / Cards).** Clear, but an extra key press for the common case. *Not chosen.*

## Chosen option and why

A. It needs no new files or libraries. "brd ins" finds the board "Inspiration", because "brd" matches the
letters of "board" and "ins" the start of "Inspiration". Recent picks (the last 5, kept on this device only)
sit at the top when the box is empty. The list element stays put and its rows are reused, with only the
highlight moving, so typing and moving the mouse don't flicker. Maps, outlines, pages and decks come from the
same reader the top search box uses (toolsearch.js), and nothing leaves the device.

## How to go back

- Tag `before-premium` is the state before Batch 8: `git checkout before-premium -- app/js/extras.js app/css/skin.css`.
- Files touched: app/js/extras.js (openPalette and its helpers), app/css/skin.css (.palette group headers),
  tools/test/palette.js.

## Screenshots

None saved; the browser test checks the behaviour.
