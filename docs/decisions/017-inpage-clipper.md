# 017 — A panel on the page instead of a popup window (#136, #137)

## Problem (plain English)

The extension opened a separate window to save a page. It was slow, covered other work, could hold one clip only, and
looked like a second program. Clipping should feel like part of the page you are reading: small, quick and gone again.

## Options considered

- **A. A small panel on the page itself (chosen).**
- **B. Keep the separate window, only restyle it.** Rejected: it stays slow and holds one clip.
- **C. Chrome's side panel.** Rejected: it squeezes the page, is wider than needed and stays open.
- **D. Always the button's own popup.** Rejected as the main way: it closes on any click, so clips can't be gathered. It is
  used where Chrome lets no extension in: its own pages, the Web Store and PDFs.

How the extension reaches your boards, which live in Ideaspace's own storage:

- **1. A hidden page that holds Ideaspace itself (chosen).** Ideaspace's own code lists the boards and saves the cards. It
  works with the website as it is today and with the released Windows app 2.9.2. It needs leave for those two addresses.
- **2. A copy of the board list in the extension.** Rejected: a second copy goes out of date, and saving still needs the app.
- **3. A new door in the app for any extension.** Rejected: other extensions could use it too. Now only this one gets answers.

## Chosen option and why

A with 1. The panel lives in a closed Shadow DOM, so the page's styles and scripts can't touch it. All text from a page is
written as text, never as HTML. Files: extension/panel.js (panel), background.js (tray and messages), offscreen.js with
app/link.js and app/boards.js (Ideaspace), read.js (reads the page), pill.js.

Decisions inside it:

- **Closing.** A single clip you didn't touch is dropped with Esc, × or the button. A clip with a note, or several clips, wait.
  A click outside always keeps them, because that click is often the next link you want to read.
- **The pill needs leave to be on every page.** A pill that appears by itself can't obey "only when you ask". So it works on
  pages where you opened the panel, and on every page only after you tick that in the options and Chrome asks you.
- **Ink text on the orange button,** as in the app: white on this orange is too faint (3.4:1; the rule is 4.5:1).
- **Icon.** The board tiles and sparkle of the store pictures, from the first logo (commit f408afc). The app keeps its own.
- **Live sessions.** The Ideaspace tab in a session answers the hidden page over a BroadcastChannel (same browser, same
  website). A guest's clip travels through the session's own sealed connection as a new message, `suggest`; the owner accepts or
  rejects it. No new sync path. Suggestions wait only while the session is live.

What it can't do:

- **Shared boards in the Windows app.** It runs in its own browser profile, so the extension can't hear its session. It would
  need a small door in the app's local server that passes the question and the clip on, and a new Windows release.
- **Updating.** The new version asks for leave to use the two Ideaspace addresses, so Chrome switches an already installed
  store version off until the person agrees once.

## How to go back

`git checkout before-inpage-clipper -- app extension`

## Pictures

img/017-wikipedia.png, img/017-states.png (list, tray, quote, dark, error, shared boards), img/017-popup.png, img/017-suggested.png
