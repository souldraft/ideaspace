# 016 — A security rule for the app page (#135)

## Problem (plain English)

Boards hold text, links and files that come from other people: opened files, share links, live sessions. Ideaspace checks
all of it, but if one check ever had a hole, code hidden in a board could run and read your boards. A second lock helps:
the browser itself refuses anything the app doesn't need. (Technical name: Content-Security-Policy.)

## Options considered

- **A. A strict rule in app/index.html, with a short list of addresses (chosen).** Works on GitHub Pages, in the Windows
  app and offline, with nothing to install.
- **B. A rule sent by the web server.** Rejected: GitHub Pages can't send one. It would also stop other websites from showing
  Ideaspace inside a frame; the rule in the page can't do that.
- **C. Scripts only, any address may be contacted.** Rejected: a hole would then be able to send boards anywhere at once.
- **D. Also refuse styles written in the page.** Rejected for now: cards, themes and exports set their look that way.

## Chosen option and why

A. What is allowed:

- **Code:** only Ideaspace's own files. (Until 24 Dec 2026 the tip QR library came from jsDelivr, checked by its
  fingerprint; now an unchanged copy is in app/vendor/qrcode/.) Code written into the page, in a link or in a button never runs.
- **Contact:** api.github.com (updates), api.microlink.io (link previews), the live-session relay, and this computer.
- **Pictures and web page previews:** any website, because cards show them.
- **Refused:** plug-ins, forms, a changed base address.

To keep the contact list short, pictures copied into an export or a page preview are loaded as pictures, not with fetch.
A moving GIF in an export was already a still picture; an SVG picture is now copied as PNG.

What it can't do: a picture address can still carry a little data out, a direct live-session connection isn't covered,
and it is no replacement for checking what comes in.

**Adding a new outside address** means adding it to the rule in app/index.html, the privacy page and README;
tests/unit/csp.test.mjs fails until the rule and the code agree.

## How to go back

`git checkout before-csp -- app`
