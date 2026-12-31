# 024 — Updates that arrive by themselves (#173)

## Problem (plain English)

Shiva’s Updates window said “Couldn’t reach GitHub” although the internet worked. GitHub answers only 60 such questions an hour per
internet connection, and after that it refuses. The website and the Windows app also got new versions separately, and the Windows app
had to be downloaded and installed by hand each time. Shiva asked for an Update button next to Slides, and for one push to update both.

## Options considered

- **A. Keep asking GitHub, less often.** Rejected: the limit is shared by everybody behind the same connection, so it would still fail.
- **B. A small file on our own website says what is newest (chosen).** `app/version.json`; no limit, no other service involved.
- **C. The Windows app shows the website instead of its own files.** Rejected: it would not work offline, and a fault on the website
  would reach everybody’s PC at once without a check.
- **D. A separate updater program or service on the PC.** Rejected: more to install, more that Windows warns about.

## Chosen: how it behaves

- **Website:** looks every 15 minutes. A new version loads by itself when the tab is hidden, or untouched for 10 minutes. Never while
  something is unsaved, a window is open, you present, or you work live with others.
- **Windows app:** looks every 3 hours, downloads the new Ideaspace.exe from its GitHub release and uses it only if its size and
  SHA-256 are exactly those in `version.json`, and it passes its own self-test on this PC. Then it restarts itself under the same
  conditions as above. The old program stays until the new one answers; if it doesn’t, the old one is put back.
- **Update button:** next to Slides, with a dot when something is ready. The window says what’s new and has “Update now”, and one
  switch to turn automatic updates off.
- Only the installed Windows app replaces itself. One that is run straight from a download offers the file, as before.
- 2.11.1 and older can’t do this: 2.12.0 has to be installed by hand once.

## For every release

1. Raise `APP_BUILD` in core.js and the number in sw.js together (a unit test compares them); write the notes in `version.json`.
2. With a Windows release: new version number in core.js, sw.js and desktop/Ideaspace.py, build, publish the GitHub release, then
   `python tools/make-version.py --windows` and push. The release has to be there before `version.json` names it.
3. Without one: `python tools/make-version.py`. The `windows` part stays as it is.

## How to go back

`git checkout before-updates -- app desktop index.html privacy.html README.md`. To stop a bad Windows version from spreading, put the
previous numbers back into the `windows` part of `version.json` and push: apps never go to an older or equal version.
