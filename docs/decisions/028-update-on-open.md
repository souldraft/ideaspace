# 028 — A new version is installed right after opening (#178)

## Problem (plain English)

Shiva opened Ideaspace after 2.12.2 came out, saw the red dot, and asked why it did not update automatically. It only did so when the
window was hidden or untouched for 10 minutes, and the Windows app looked for a new version only every 3 hours.

## Options considered

- **A. Update right after opening, as long as nothing was clicked, typed or scrolled (chosen).** Moving the mouse doesn’t count. This
  holds for 3 minutes; the download usually takes a few seconds. After that the old rules of decision 024 apply.
- **B. Hold the window back until the update is done.** Rejected: with slow or no internet nobody could get to their boards.
- **C. Update at once, also while somebody is working.** Rejected: it interrupts work and can disturb a live session.
- **D. Only look more often.** Rejected alone: the restart would still wait. Looking every 30 minutes is part of A.

## Safety

- Everything of decision 024 stays: size and SHA-256, self-test, the old program back if the new one doesn’t answer.
- Never while a window or menu is open, in a live session, while presenting, or with the switch off.
- A window opened with a link to a shared board or live session waits: the link is used up at the start, so a reload would lose it.

## How to go back

`git checkout before-update-on-open -- app desktop` (then raise the build number; see decision 024)
